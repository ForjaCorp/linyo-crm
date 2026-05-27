import { Prisma, prisma } from "@linyo/database";
import { Injectable, Logger } from "@nestjs/common";
import { ContactsService } from "../contacts/contacts.service";
import { DealsService } from "../deals/deals.service";
import { LeadEventsService } from "../lead-events/lead-events.service";
import { TimelineService } from "../timeline/timeline.service";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";
import type { ParsedInboundMessage } from "./dto/evolution-webhook.dto";

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly contactsService: ContactsService,
    private readonly leadEventsService: LeadEventsService,
    private readonly dealsService: DealsService,
    private readonly timelineService: TimelineService,
    private readonly commercialWorkspaceInitializationService: CommercialWorkspaceInitializationService,
  ) {}

  async handleInboundMessage(parsed: ParsedInboundMessage): Promise<void> {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { evolutionInstanceId: parsed.instance, provider: "EVOLUTION" },
    });

    if (!account) {
      // 2. Se não encontrar account, retornar 202 ignorado de forma consciente. Explique a escolha.
      // Escolha: Retornamos sucesso logado (sem throw) para não travar a fila de webhooks da Evolution.
      // Se retornarmos erro (400/404/500), a Evolution tentará reenviar o mesmo payload repetidas vezes.
      this.logger.warn(`WhatsApp account not found for instance ${parsed.instance}`);
      return;
    }

    const workspaceId = account.workspaceId;

    try {
      await prisma.$transaction(async (tx) => {
        // 8. Idempotência
        const existingMessage = await tx.message.findFirst({
          where: {
            whatsappAccountId: account.id,
            providerMessageId: parsed.providerMessageId,
          },
        });

        if (existingMessage) {
          this.logger.log(`Message ${parsed.providerMessageId} already processed`);
          return;
        }

        // 4. Buscar/Criar contato
        const contact = await this.contactsService.createOrUpdateContact(
          {
            workspaceId,
            name: parsed.pushName || "Contato WhatsApp",
            phone: parsed.phone,
            lastInteractionChannel: "WHATSAPP",
            lastInteractionAt: parsed.occurredAt,
            originalSource: "WHATSAPP",
          },
          tx,
        );

        // 5. Verificar se é uma nova interação antes do upsert
        const existingConversation = await tx.conversation.findFirst({
          where: {
            whatsappAccountId: account.id,
            contactId: contact.id,
          },
        });

        // Consideramos que deve criar eventos comerciais apenas se a conversa não existia (nova interação).
        // Nota: a reentrada comercial real em conversas existentes será tratada em fase futura,
        // com base no status da conversa ou tempo sem interação, não em unreadCount.
        const shouldCreateCrmEvent = !existingConversation;

        // 6. Upsert seguro da Conversation para lidar com concorrência
        const conversation = await tx.conversation.upsert({
          where: {
            whatsappAccountId_contactId: {
              whatsappAccountId: account.id,
              contactId: contact.id,
            },
          },
          create: {
            workspaceId,
            whatsappAccountId: account.id,
            contactId: contact.id,
            providerChatId: parsed.remoteJid,
            status: "OPEN",
            unreadCount: 0,
          },
          update: {
            providerChatId: parsed.remoteJid,
          },
        });

        // 7. Salvar Message
        const message = await tx.message.create({
          data: {
            workspaceId,
            whatsappAccountId: account.id,
            conversationId: conversation.id,
            contactId: contact.id,
            providerMessageId: parsed.providerMessageId,
            direction: "INBOUND",
            messageType: parsed.messageType,
            content: parsed.content,
            status: "RECEIVED",
            rawPayload: parsed.rawPayload as Prisma.InputJsonObject,
            occurredAt: parsed.occurredAt,
          },
        });

        // 8. Efeitos Comerciais (CRM) APÓS message.create ser bem-sucedido
        if (shouldCreateCrmEvent) {
          // Garante funil e etapa 'new_lead'
          const pipeline = await this.commercialWorkspaceInitializationService.initializeWorkspace(
            workspaceId,
            tx,
          );

          const newLeadStage = await tx.pipelineStage.findFirst({
            where: {
              workspaceId,
              pipelineId: pipeline.id,
              key: "new_lead",
              deletedAt: null,
            },
          });

          if (newLeadStage) {
            // A. Criar LeadEvent
            const leadEvent = await this.leadEventsService.createEvent(
              {
                workspaceId,
                contactId: contact.id,
                ingestionMethod: "WHATSAPP_MESSAGE",
                eventType: "whatsapp_inbound",
                sourcePlatform: "WHATSAPP",
                sourceChannel: "WHATSAPP",
                occurredAt: parsed.occurredAt,
                rawPayload: parsed.rawPayload as Prisma.InputJsonObject,
              },
              tx,
            );

            // B. Criar ou tocar negócio (DealsService já reaproveita deal aberto e cria touchpoint)
            const dealResult = await this.dealsService.createOrTouchOpenDeal(
              {
                workspaceId,
                contactId: contact.id,
                pipelineId: pipeline.id,
                pipelineStageId: newLeadStage.id,
                leadEventId: leadEvent.id,
                sourcePlatform: "WHATSAPP",
                sourceChannel: "WHATSAPP",
                title: `Negócio via WhatsApp (${contact.name})`,
              },
              tx,
            );

            // C. TimelineEvent
            const isCreated = dealResult.touchpoint.touchpointType === "CREATED_FROM";
            await this.timelineService.createEvent(
              {
                workspaceId,
                contactId: contact.id,
                dealId: dealResult.deal.id,
                conversationId: conversation.id,
                actorType: "system",
                eventType: isCreated ? "deal.created" : "deal.reentry",
                title: isCreated ? "Novo negócio via WhatsApp" : "Lead retornou via WhatsApp",
                metadata: {
                  messageId: message.id,
                  whatsappAccountId: account.id,
                  providerMessageId: parsed.providerMessageId,
                  remoteJid: parsed.remoteJid,
                },
              },
              tx,
            );
          }
        }

        // 9. Atualizar Conversation
        await tx.conversation.update({
          where: { id: conversation.id },
          data: {
            unreadCount: { increment: 1 },
            lastMessageAt: parsed.occurredAt,
          },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = JSON.stringify(error.meta?.target || "");
        if (target.includes("providerMessageId") || target.includes("provider_message_id")) {
          this.logger.log(
            `Message ${parsed.providerMessageId} already processed (concurrent P2002)`,
          );
          return;
        }
      }
      throw error;
    }
  }
}
