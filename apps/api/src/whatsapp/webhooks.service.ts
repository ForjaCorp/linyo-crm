import { Prisma, type WhatsAppAccount, prisma } from "@linyo/database";
import { Injectable, Logger, Optional } from "@nestjs/common";
import { AutomationsService } from "../automations/automations.service";
import { ContactsService } from "../contacts/contacts.service";
import { ConversationsService } from "../conversations/conversations.service";
import { MessagesService } from "../messages/messages.service";
import type { ParsedConnectionUpdate, ParsedInboundMessage } from "./dto/evolution-webhook.dto";

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly contactsService: ContactsService,
    private readonly conversationsService: ConversationsService,
    private readonly messagesService: MessagesService,
    @Optional() private readonly automations?: AutomationsService,
  ) {}

  private resolveContactName(parsed: ParsedInboundMessage): string {
    if (parsed.fromMe) {
      return parsed.phone || "Número oculto";
    }

    return parsed.pushName || parsed.phone || "Número oculto";
  }

  private mapConnectionStatus(state: string, statusReason?: number): WhatsAppAccount["status"] {
    switch (state) {
      case "open":
        return "CONNECTED";
      case "connecting":
        return "CONNECTING";
      case "close":
        return "DISCONNECTED";
      case "refused":
        return "ERROR";
      default:
        return typeof statusReason === "number" && statusReason >= 400 ? "ERROR" : "DISCONNECTED";
    }
  }

  private async syncAccountStatusFromInboundMessage(account: WhatsAppAccount): Promise<void> {
    if (account.status === "CONNECTED") {
      return;
    }

    try {
      await prisma.whatsAppAccount.update({
        where: { id: account.id },
        data: { status: "CONNECTED" },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to promote WhatsApp account ${account.id} to CONNECTED from inbound webhook`,
      );

      if (error instanceof Error) {
        this.logger.debug(error.message);
      }
    }
  }

  async handleConnectionUpdate(parsed: ParsedConnectionUpdate): Promise<void> {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { evolutionInstanceId: parsed.instance, provider: "EVOLUTION" },
    });

    if (!account) {
      this.logger.warn(`WhatsApp account not found for instance ${parsed.instance}`);
      return;
    }

    const nextStatus = this.mapConnectionStatus(parsed.state, parsed.statusReason);

    if (account.status === nextStatus) {
      return;
    }

    await prisma.whatsAppAccount.update({
      where: { id: account.id },
      data: { status: nextStatus },
    });
  }

  async handleInboundMessage(parsed: ParsedInboundMessage): Promise<void> {
    const account = await prisma.whatsAppAccount.findFirst({
      where: { evolutionInstanceId: parsed.instance, provider: "EVOLUTION" },
    });

    if (!account) {
      // Returning without error intentionally: Evolution retries on non-2xx.
      // Logging the miss is sufficient — no need to block the webhook queue.
      this.logger.warn(`WhatsApp account not found for instance ${parsed.instance}`);
      return;
    }

    const workspaceId = account.workspaceId;

    try {
      await this.syncAccountStatusFromInboundMessage(account);

      // 1. Idempotência por findFirst (pre-flight before creating anything)
      const existingMessage = await this.messagesService.findByProviderId(
        account.id,
        parsed.providerMessageId,
      );

      if (existingMessage) {
        this.logger.log(`Message ${parsed.providerMessageId} already processed`);
        return;
      }

      // 2. Criar/buscar contato fora da transaction para permitir que a conversa
      // seja recuperada mesmo quando houver race de conversation.create.
      let contactCreated = false;
      const contact = await this.contactsService.createOrUpdateContact(
        {
          workspaceId,
          name: this.resolveContactName(parsed),
          phone: parsed.phone,
          whatsappLid: parsed.whatsappLid,
          lastInteractionChannel: "WHATSAPP",
          lastInteractionAt: parsed.occurredAt,
          originalSource: "WHATSAPP",
        },
        undefined,
        {
          emitAutomation: false,
          onCreated: () => {
            contactCreated = true;
          },
        },
      );

      // 3. Find-or-create Conversation fora da transaction.
      // `created: true` só ocorre quando o create() realmente persistiu.
      // Se houver race condition (P2002), o serviço recupera a conversa vencedora
      // e devolve `created: false` sem descartar a mensagem válida.
      const conversationResult = await this.conversationsService.upsertConversation({
        workspaceId,
        whatsappAccountId: account.id,
        contactId: contact.id,
        providerChatId: parsed.remoteJid,
      });

      const receivedMessage = await prisma.$transaction(async (tx) => {
        // 4. Criar Message.
        // Em race condition (P2002 em message), a exceção propaga para o catch externo.
        // Não fazemos query dentro da transaction após P2002 para evitar estado abortado no PG.
        const messageResult = await this.messagesService.createInboundMessage(
          {
            workspaceId,
            whatsappAccountId: account.id,
            conversationId: conversationResult.conversation.id,
            contactId: contact.id,
            providerMessageId: parsed.providerMessageId,
            direction: parsed.fromMe ? "OUTBOUND" : "INBOUND",
            status: parsed.fromMe ? "SENT" : "RECEIVED",
            messageType: parsed.messageType,
            content: parsed.content,
            rawPayload: parsed.rawPayload as Prisma.InputJsonObject,
            occurredAt: parsed.occurredAt,
          },
          tx,
        );

        // 5. Se a mensagem for duplicata (created: false), não faz mais nada.
        // Evita incrementar unreadCount e acionar efeitos comerciais.
        if (!messageResult.created) {
          this.logger.log(
            `Message ${parsed.providerMessageId} was duplicate — skipping CRM effects and unreadCount`,
          );
          return null;
        }

        if (parsed.fromMe) {
          await this.conversationsService.updateLastMessageAt(
            conversationResult.conversation.id,
            parsed.occurredAt,
            tx,
          );
          return null;
        }

        // 6. Efeitos Comerciais:
        // A regra Inbox-first determina que inbound genérico de WhatsApp
        // NÃO cria Deal, LeadEvent ou Timeline comercial automaticamente.
        // A conversa ficará no Inbox para qualificação explícita pelo vendedor.

        // 7. Atualizar unreadCount e lastMessageAt — apenas para inbound real.
        // Mensagens fromMe já tiveram apenas lastMessageAt atualizado no passo anterior.
        await this.conversationsService.updateUnreadCount(
          conversationResult.conversation.id,
          parsed.occurredAt,
          tx,
        );
        return messageResult.message;
      });
      if (receivedMessage && this.automations) {
        await this.automations.emit({
          workspaceId,
          eventId: receivedMessage.id,
          eventType: "MESSAGE_RECEIVED",
          contactId: contact.id,
          conversationId: conversationResult.conversation.id,
          text: parsed.content,
        });
      }
      if (contactCreated && !parsed.fromMe && this.automations) {
        await this.automations.emit({
          workspaceId,
          eventId: `contact-${contact.id}`,
          eventType: "CONTACT_CREATED",
          contactId: contact.id,
          conversationId: conversationResult.conversation.id,
        });
      }
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = JSON.stringify(error.meta?.target || "");

        // Message duplicate (concurrent webhook delivery for the same providerMessageId).
        // The pre-flight guard handles the common case; this catches the narrow race window.
        if (target.includes("provider_message_id") || target.includes("providerMessageId")) {
          this.logger.log(
            `Message ${parsed.providerMessageId} already processed (concurrent P2002 at tx level)`,
          );
          return;
        }
      }

      throw error;
    }
  }
}
