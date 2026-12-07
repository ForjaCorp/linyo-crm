import { type Message, Prisma, prisma } from "@linyo/database";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";

export interface CreateInboundMessageData {
  workspaceId: string;
  whatsappAccountId: string;
  conversationId: string;
  contactId: string;
  providerMessageId: string;
  direction?: Message["direction"];
  status?: Message["status"];
  messageType: Message["messageType"];
  content: string;
  rawPayload: Prisma.InputJsonObject;
  occurredAt: Date;
}

export interface CreateOutboundTextMessageData {
  workspaceId: string;
  whatsappAccountId: string;
  conversationId: string;
  contactId: string;
  senderUserId: string;
  content: string;
  occurredAt: Date;
}

/**
 * Discriminated union for the result of createInboundMessage.
 *
 * `created: true`  → message was persisted now; `message` is the created record.
 * `created: false` → message already existed (idempotent); `message` is null because
 *                    we cannot safely query within the same transaction after a P2002 error.
 *
 * Callers MUST check `created` before:
 * - incrementing unreadCount / updating lastMessageAt;
 * - triggering CRM commercial effects (LeadEvent / Deal / Timeline).
 */
export type CreateInboundMessageResult =
  | { created: true; message: Message }
  | { created: false; message: Message | null };

export interface MessageListParams {
  workspaceId: string;
  conversationId: string;
  page?: number;
  pageSize?: number;
}

export interface MessageListResult {
  items: Message[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class MessagesService {
  /**
   * Creates a webhook-sourced Message.
   *
   * Returns `{ created: true, message }` when the record is newly persisted.
   *
   * If a P2002 on `provider_message_id` is raised (concurrent duplicate webhook),
   * the error is NOT caught here — it propagates to the caller. This is intentional:
   * catching and querying inside the same PostgreSQL interactive transaction after
   * a P2002 would abort the transaction, causing unpredictable behavior. The caller
   * (WebhooksService) handles the P2002 at the transaction boundary and treats it
   * as an idempotent duplicate.
   *
   * The `created: false` branch of the return type is reserved for future use (e.g.,
   * non-transactional callers that can safely recover the existing record).
   */
  async createInboundMessage(
    data: CreateInboundMessageData,
    tx?: Prisma.TransactionClient,
  ): Promise<CreateInboundMessageResult> {
    if (!data.workspaceId) {
      throw new BadRequestException("workspace_id é obrigatório");
    }

    const client = tx || prisma;

    try {
      const message = await client.message.create({
        data: {
          workspaceId: data.workspaceId,
          whatsappAccountId: data.whatsappAccountId,
          conversationId: data.conversationId,
          contactId: data.contactId,
          providerMessageId: data.providerMessageId,
          direction: data.direction ?? "INBOUND",
          messageType: data.messageType,
          content: data.content,
          status: data.status ?? "RECEIVED",
          rawPayload: data.rawPayload,
          occurredAt: data.occurredAt,
        },
      });

      await client.timelineEvent.create({
        data: {
          workspaceId: data.workspaceId,
          contactId: data.contactId,
          conversationId: data.conversationId,
          actorType: data.direction === "OUTBOUND" ? "user" : "contact",
          eventType: data.direction === "OUTBOUND" ? "message.sent" : "message.received",
          title: data.direction === "OUTBOUND" ? "Mensagem enviada" : "Mensagem recebida",
          description: data.content,
          metadata: { messageId: message.id },
        },
      });

      return { created: true, message };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = JSON.stringify(error.meta?.target || "");

        if (!target.includes("provider_message_id") && !target.includes("providerMessageId")) {
          throw error;
        }

        if (tx) {
          throw error;
        }

        const existing = await prisma.message.findFirst({
          where: {
            workspaceId: data.workspaceId,
            whatsappAccountId: data.whatsappAccountId,
            providerMessageId: data.providerMessageId,
          },
        });

        return { created: false, message: existing };
      }

      throw error;
    }
  }

  /**
   * Creates an outbound text Message in PENDING state.
   */
  async createOutboundTextMessage(
    data: CreateOutboundTextMessageData,
    tx?: Prisma.TransactionClient,
  ): Promise<Message> {
    if (!data.workspaceId) {
      throw new BadRequestException("workspace_id é obrigatório");
    }

    const client = tx || prisma;

    return client.message.create({
      data: {
        workspaceId: data.workspaceId,
        whatsappAccountId: data.whatsappAccountId,
        conversationId: data.conversationId,
        contactId: data.contactId,
        senderUserId: data.senderUserId,
        direction: "OUTBOUND",
        messageType: "TEXT",
        content: data.content,
        status: "PENDING",
        occurredAt: data.occurredAt,
      },
    });
  }

  /**
   * Marks an outbound message as SENT and stores provider metadata.
   */
  async markMessageSent(
    workspaceId: string,
    messageId: string,
    providerMessageId?: string,
    rawPayload?: Prisma.InputJsonValue | null,
    tx?: Prisma.TransactionClient,
  ): Promise<Message> {
    const client = tx || prisma;
    const message = await client.message.findFirst({
      where: { id: messageId, workspaceId },
    });

    if (!message) {
      throw new NotFoundException("Message não encontrada para este workspace");
    }

    const data = {
      status: "SENT" as const,
      providerMessageId: providerMessageId ?? message.providerMessageId,
      failureReason: null,
      ...(rawPayload !== undefined && rawPayload !== null ? { rawPayload } : {}),
      ...(rawPayload === undefined && message.rawPayload !== null
        ? { rawPayload: message.rawPayload }
        : {}),
    };

    const updated = await client.message.update({
      where: { id: message.id },
      data,
    });
    await client.timelineEvent.create({
      data: {
        workspaceId,
        contactId: message.contactId,
        conversationId: message.conversationId,
        actorType: "system",
        eventType: "message.sent",
        title: "Mensagem enviada",
        description: message.content,
        metadata: { messageId: message.id },
      },
    });
    return updated;
  }

  /**
   * Marks an outbound message as FAILED with a human-readable reason.
   */
  async markMessageFailed(
    workspaceId: string,
    messageId: string,
    failureReason: string,
    rawPayload?: Prisma.InputJsonValue | null,
    tx?: Prisma.TransactionClient,
  ): Promise<Message> {
    const client = tx || prisma;
    const message = await client.message.findFirst({
      where: { id: messageId, workspaceId },
    });

    if (!message) {
      throw new NotFoundException("Message não encontrada para este workspace");
    }

    const data = {
      status: "FAILED" as const,
      failureReason,
      ...(rawPayload !== undefined && rawPayload !== null ? { rawPayload } : {}),
      ...(rawPayload === undefined && message.rawPayload !== null
        ? { rawPayload: message.rawPayload }
        : {}),
    };

    const updated = await client.message.update({
      where: { id: message.id },
      data,
    });
    await client.timelineEvent.create({
      data: {
        workspaceId,
        contactId: message.contactId,
        conversationId: message.conversationId,
        actorType: "system",
        eventType: "message.failed",
        title: "Falha no envio da mensagem",
        description: failureReason,
        metadata: { messageId: message.id },
      },
    });
    return updated;
  }

  /**
   * Checks if a message already exists (pre-flight idempotency guard).
   * Used by WebhooksService before entering the transaction.
   */
  async findByProviderId(
    whatsappAccountId: string,
    providerMessageId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<Message | null> {
    const client = tx || prisma;
    return client.message.findFirst({
      where: { whatsappAccountId, providerMessageId },
    });
  }

  /**
   * Lists messages in a conversation.
   * Caller must verify workspace and conversation access before calling.
   * Results are scoped by workspaceId to prevent cross-workspace leakage.
   *
   * Pagination is newest-first at the database level so page 1 represents the
   * latest slice of the thread. The returned array is reversed back to ascending
   * order for UI rendering.
   */
  async listMessages(params: MessageListParams): Promise<MessageListResult> {
    if (!params.workspaceId) {
      throw new BadRequestException("workspace_id é obrigatório");
    }

    const page = this.normalizePage(params.page);
    const pageSize = this.normalizePageSize(params.pageSize);

    const where: Prisma.MessageWhereInput = {
      workspaceId: params.workspaceId,
      conversationId: params.conversationId,
      deletedAt: null,
    };

    const [items, total] = await Promise.all([
      prisma.message.findMany({
        where,
        orderBy: { occurredAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.message.count({ where }),
    ]);

    return { items: items.reverse(), total, page, pageSize };
  }

  /**
   * Verifies that a conversation belongs to the given workspace.
   * Throws NotFoundException if not found or belongs to a different workspace.
   *
   * Note: this method only validates workspace ownership, not role-based access
   * (SELLER/assigneeId visibility). For access control that includes role, use
   * ConversationsService.getConversationById instead.
   */
  async assertConversationBelongsToWorkspace(
    conversationId: string,
    workspaceId: string,
  ): Promise<void> {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException("Conversa não encontrada");
    }
  }

  private normalizePage(page?: number): number {
    if (!page || Number.isNaN(page) || page < 1) return 1;
    return Math.floor(page);
  }

  private normalizePageSize(pageSize?: number): number {
    if (!pageSize || Number.isNaN(pageSize) || pageSize < 1) return 50;
    return Math.min(Math.floor(pageSize), 200);
  }
}
