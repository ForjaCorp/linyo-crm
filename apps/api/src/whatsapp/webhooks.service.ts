import { Prisma, prisma } from "@linyo/database";
import { Injectable, Logger } from "@nestjs/common";
import { ContactsService } from "../contacts/contacts.service";
import type { ParsedInboundMessage } from "./dto/evolution-webhook.dto";

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(private readonly contactsService: ContactsService) {}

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

        // 5. Upsert seguro da Conversation para lidar com concorrência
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
        await tx.message.create({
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
