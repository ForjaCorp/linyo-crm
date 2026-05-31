import {
  type Conversation,
  ConversationStatus,
  type Deal,
  Prisma,
  WorkspaceRole,
  prisma,
} from "@linyo/database";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DealsService } from "../deals/deals.service";
import { LeadEventsService } from "../lead-events/lead-events.service";
import { TimelineService } from "../timeline/timeline.service";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";

export interface UpsertConversationData {
  workspaceId: string;
  whatsappAccountId: string;
  contactId: string;
  providerChatId: string;
}

export interface UpsertConversationResult {
  conversation: Conversation;
  created: boolean;
}

export interface ConversationListParams {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  page?: number;
  pageSize?: number;
}

export interface ConversationListResult {
  items: Conversation[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class ConversationsService {
  constructor(
    private readonly dealsService: DealsService,
    private readonly leadEventsService: LeadEventsService,
    private readonly timelineService: TimelineService,
    private readonly commercialWorkspaceInitializationService: CommercialWorkspaceInitializationService,
  ) {}
  /**
   * Upserts a Conversation by (whatsappAccountId, contactId) using a safe find-or-create pattern.
   *
   * `created: true` is returned ONLY when the `create()` call actually succeeds, making
   * the flag reliable as a gate for CRM commercial effects.
   *
   * Unlike `findFirst + upsert`, this pattern avoids the race window where both
   * concurrent callers see `findFirst = null` and both proceed with `upsert`, causing
   * both to return `created: true`.
   *
   * Concurrency edge case (two simultaneous first messages from the same contact):
   * - One request's `create()` wins → returns `{created: true}`.
   * - The other's `create()` throws P2002 → the service resolves the winning row
   *   from the database and returns `{created: false}`.
   *
   * Note: this method is intentionally non-transactional. Recovering from P2002 after
   * a failed create must happen outside an interactive transaction, otherwise the
   * transaction can remain aborted. WebhooksService calls this method before opening
   * the transaction used for message persistence and CRM side effects.
   *
   * Note: unreadCount management is intentionally separate (updateUnreadCount).
   */
  async upsertConversation(data: UpsertConversationData): Promise<UpsertConversationResult> {
    if (!data.workspaceId) {
      throw new BadRequestException("workspace_id é obrigatório");
    }

    // Try to find an existing conversation first (common case: subsequent messages)
    const existing = await prisma.conversation.findFirst({
      where: {
        workspaceId: data.workspaceId,
        whatsappAccountId: data.whatsappAccountId,
        contactId: data.contactId,
      },
    });

    if (existing) {
      // Update providerChatId if it changed (e.g., device switch)
      if (existing.providerChatId !== data.providerChatId) {
        const updated = await prisma.conversation.update({
          where: { id: existing.id },
          data: { providerChatId: data.providerChatId },
        });
        return { conversation: updated, created: false };
      }
      return { conversation: existing, created: false };
    }

    // Conversation does not exist: create it.
    // `created: true` is only returned when this create() actually succeeds.
    // If a concurrent request creates the conversation first, P2002 is recovered by
    // re-reading the winning row outside any transaction.
    try {
      const conversation = await prisma.conversation.create({
        data: {
          workspaceId: data.workspaceId,
          whatsappAccountId: data.whatsappAccountId,
          contactId: data.contactId,
          providerChatId: data.providerChatId,
          status: "OPEN",
          unreadCount: 0,
        },
      });

      return { conversation, created: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const winner = await prisma.conversation.findFirst({
          where: {
            workspaceId: data.workspaceId,
            whatsappAccountId: data.whatsappAccountId,
            contactId: data.contactId,
          },
        });

        if (winner) {
          if (winner.providerChatId !== data.providerChatId) {
            const updated = await prisma.conversation.update({
              where: { id: winner.id },
              data: { providerChatId: data.providerChatId },
            });
            return { conversation: updated, created: false };
          }

          return { conversation: winner, created: false };
        }
      }

      throw error;
    }
  }

  /**
   * Increments unreadCount and updates lastMessageAt for a conversation.
   * Should only be called when a new message was actually created (not a duplicate).
   */
  async updateUnreadCount(
    conversationId: string,
    lastMessageAt: Date,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx || prisma;
    await client.conversation.update({
      where: { id: conversationId },
      data: {
        unreadCount: { increment: 1 },
        lastMessageAt,
      },
    });
  }

  /**
   * Updates only lastMessageAt without touching unreadCount.
   * Used for outbound WhatsApp messages that should remain visible in history
   * but must not affect the CRM unread state.
   */
  async updateLastMessageAt(
    conversationId: string,
    lastMessageAt: Date,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx || prisma;
    await client.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt },
    });
  }

  /**
   * Lists conversations in a workspace respecting role-based visibility:
   * - ADMIN/MANAGER: all conversations in the workspace.
   * - SELLER: conversations assigned to them (assigneeId === userId)
   *           OR unassigned (assigneeId === null) — treated as shared queue.
   *
   * Note (MVP): SELLER can see unassigned conversations as a shared lead queue.
   * Explicit claim/assignment is out of scope for this phase.
   * Once a conversation is assigned to another seller, this seller no longer sees it.
   */
  async listConversations(params: ConversationListParams): Promise<ConversationListResult> {
    if (!params.workspaceId) {
      throw new BadRequestException("workspace_id é obrigatório");
    }

    const page = this.normalizePage(params.page);
    const pageSize = this.normalizePageSize(params.pageSize);

    const where = this.buildWhereClause(params);

    const [items, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        orderBy: { lastMessageAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          contact: true,
        },
      }),
      prisma.conversation.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async getConversationById(
    conversationId: string,
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<Conversation> {
    const where = this.buildConversationAccessWhere(conversationId, workspaceId, userId, role);

    const conversation = await prisma.conversation.findFirst({ where });

    if (!conversation) {
      throw new NotFoundException("Conversa não encontrada");
    }

    return conversation;
  }

  async markAsRead(
    conversationId: string,
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<Conversation> {
    // 1. Validate that the conversation belongs to the workspace and the user has access
    await this.getConversationById(conversationId, workspaceId, userId, role);

    // 2. Reset unreadCount to 0
    return prisma.conversation.update({
      where: { id: conversationId },
      data: { unreadCount: 0 },
    });
  }

  async assignConversation(
    conversationId: string,
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    assigneeId: string | null,
  ): Promise<Conversation> {
    // 1. Get the conversation ensuring safety and access control
    const conversation = await this.getConversationById(conversationId, workspaceId, userId, role);

    // 2. Strict validation rules for attribution
    if (role === WorkspaceRole.SELLER) {
      // SELLER can only assign to themselves
      if (assigneeId !== userId) {
        throw new ForbiddenException("Vendedores só podem assumir conversas para si mesmos");
      }
      // SELLER can only assume unassigned conversations
      if (conversation.assigneeId !== null) {
        throw new ForbiddenException("Esta conversa já possui um responsável atribuído");
      }
    } else {
      // ADMIN/MANAGER
      if (assigneeId !== null) {
        // Validate if the assignee is an active member of this workspace
        const member = await prisma.workspaceMember.findUnique({
          where: {
            workspaceId_userId: {
              workspaceId,
              userId: assigneeId,
            },
          },
        });
        if (!member || member.status !== "active") {
          throw new BadRequestException(
            "O responsável indicado não é um membro ativo deste workspace",
          );
        }
      }
    }

    // 3. Update conversation assignee
    const updated = await prisma.conversation.update({
      where: { id: conversationId },
      data: { assigneeId },
    });

    // 4. Generate TimelineEvent conversation.assigned (desirable, non-blocking)
    try {
      await prisma.timelineEvent.create({
        data: {
          workspaceId,
          contactId: conversation.contactId,
          conversationId: conversation.id,
          actorType: "user",
          actorUserId: userId,
          eventType: "conversation.assigned",
          title: assigneeId ? "Conversa atribuída" : "Conversa desatribuída",
          description: assigneeId
            ? "Atendente responsável definido"
            : "Atendente responsável removido",
        },
      });
    } catch {
      // Timeline is best-effort and must not block conversation assignment.
    }

    return updated;
  }

  async updateStatus(
    conversationId: string,
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    status: ConversationStatus,
  ): Promise<Conversation> {
    // 1. Validate status type
    if (!["OPEN", "ARCHIVED", "RESOLVED"].includes(status)) {
      throw new BadRequestException("Status inválido");
    }

    // 2. Validate conversation access
    await this.getConversationById(conversationId, workspaceId, userId, role);

    // 3. Update status in db
    return prisma.conversation.update({
      where: { id: conversationId },
      data: { status },
    });
  }

  private buildWhereClause(params: ConversationListParams): Prisma.ConversationWhereInput {
    const base: Prisma.ConversationWhereInput = { workspaceId: params.workspaceId };

    if (params.role === WorkspaceRole.SELLER) {
      return {
        ...base,
        // Shared queue: sees own conversations + unassigned ones
        OR: [{ assigneeId: params.userId }, { assigneeId: null }],
      };
    }

    return base;
  }

  private buildConversationAccessWhere(
    conversationId: string,
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
  ): Prisma.ConversationWhereInput {
    const base: Prisma.ConversationWhereInput = { id: conversationId, workspaceId };

    if (role === WorkspaceRole.SELLER) {
      return {
        ...base,
        OR: [{ assigneeId: userId }, { assigneeId: null }],
      };
    }

    return base;
  }

  private normalizePage(page?: number): number {
    if (!page || Number.isNaN(page) || page < 1) return 1;
    return Math.floor(page);
  }

  private normalizePageSize(pageSize?: number): number {
    if (!pageSize || Number.isNaN(pageSize) || pageSize < 1) return 20;
    return Math.min(Math.floor(pageSize), 100);
  }

  async qualifyConversation(
    conversationId: string,
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<{ deal: Deal; alreadyQualified: boolean }> {
    const conversation = await this.getConversationById(conversationId, workspaceId, userId, role);

    const contact = await prisma.contact.findUnique({
      where: { id: conversation.contactId },
    });

    if (!contact) {
      throw new NotFoundException("Contato não encontrado");
    }

    return prisma.$transaction(async (tx) => {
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

      if (!newLeadStage) {
        throw new BadRequestException("Etapa de funil não encontrada.");
      }

      const existingOpenDeal = await tx.deal.findFirst({
        where: {
          workspaceId,
          contactId: contact.id,
          pipelineId: pipeline.id,
          status: "OPEN",
          deletedAt: null,
        },
      });

      if (existingOpenDeal) {
        return { deal: existingOpenDeal, alreadyQualified: true };
      }

      const leadEvent = await this.leadEventsService.createEvent(
        {
          workspaceId,
          contactId: contact.id,
          ingestionMethod: "WHATSAPP_MESSAGE",
          eventType: "whatsapp_inbox_qualified",
          sourcePlatform: "WHATSAPP",
          sourceChannel: "WHATSAPP",
          occurredAt: new Date(),
          rawPayload: { conversationId },
        },
        tx,
      );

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

      const isCreated = dealResult.touchpoint.touchpointType === "CREATED_FROM";
      await this.timelineService.createEvent(
        {
          workspaceId,
          contactId: contact.id,
          dealId: dealResult.deal.id,
          conversationId: conversation.id,
          actorType: "user",
          actorUserId: userId,
          eventType: isCreated ? "deal.created" : "deal.reentry",
          title: isCreated ? "Oportunidade qualificada" : "Conversa qualificada (Deal existente)",
          description: "Oportunidade gerada a partir da qualificação manual no Inbox",
        },
        tx,
      );

      return { deal: dealResult.deal, alreadyQualified: false };
    });
  }
}
