import { WorkspaceRole } from "@linyo/database";
import type { Message, User, Workspace, WorkspaceMember } from "@linyo/database";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ConversationsService } from "../conversations/conversations.service";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { type MessageListResult, MessagesService } from "./messages.service";
import { WhatsappOutboundQueueService } from "./whatsapp-outbound.queue";

interface MessageListQuery {
  page?: string;
  pageSize?: string;
}

interface CreateOutboundTextMessageDto {
  text?: string;
}

interface RequestWithMembership {
  membership: WorkspaceMember;
}

@Controller("v1/conversations")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly conversationsService: ConversationsService,
    private readonly whatsappOutboundQueueService: WhatsappOutboundQueueService,
  ) {}

  /**
   * GET /v1/conversations/:conversationId/messages
   *
   * Returns paginated messages for a conversation.
   * Validates that the conversation belongs to the workspace before returning.
   * SELLER cannot access messages of a conversation assigned to another seller.
   *
   * Workspace comes exclusively from @ActiveWorkspace() — no external workspaceId accepted.
   */
  @Get(":conversationId/messages")
  async listMessages(
    @Param("conversationId") conversationId: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Query() query: MessageListQuery,
  ): Promise<MessageListResult> {
    // Guard: ensure conversation exists in workspace and user has access
    await this.conversationsService.getConversationById(
      conversationId,
      workspace.id,
      user.id,
      req.membership.role,
    );

    return this.messagesService.listMessages({
      workspaceId: workspace.id,
      conversationId,
      page: this.parsePositiveInt(query.page),
      pageSize: this.parsePositiveInt(query.pageSize),
    });
  }

  /**
   * POST /v1/conversations/:conversationId/messages
   *
   * Creates an outbound text message in PENDING state and enqueues it for async send.
   * Workspace comes exclusively from @ActiveWorkspace().
   * Conversation access is validated through ConversationsService.getConversationById.
   */
  @Post(":conversationId/messages")
  async createOutboundMessage(
    @Param("conversationId") conversationId: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: CreateOutboundTextMessageDto,
  ): Promise<Message> {
    const text = body?.text?.trim();
    if (!text) {
      throw new BadRequestException("text é obrigatório");
    }

    const conversation = await this.conversationsService.getConversationById(
      conversationId,
      workspace.id,
      user.id,
      req.membership.role,
    );

    if (req.membership.role === WorkspaceRole.SELLER && conversation.assigneeId === null) {
      await this.conversationsService.assignConversation(
        conversation.id,
        workspace.id,
        user.id,
        req.membership.role,
        user.id,
      );
    }

    const message = await this.messagesService.createOutboundTextMessage({
      workspaceId: workspace.id,
      whatsappAccountId: conversation.whatsappAccountId,
      conversationId: conversation.id,
      contactId: conversation.contactId,
      senderUserId: user.id,
      content: text,
      occurredAt: new Date(),
    });

    try {
      await this.whatsappOutboundQueueService.enqueueMessage({
        messageId: message.id,
        workspaceId: workspace.id,
      });
    } catch (error) {
      await this.messagesService.markMessageFailed(
        workspace.id,
        message.id,
        "Não foi possível enfileirar a mensagem para envio no WhatsApp",
      );
      throw error;
    }

    return message;
  }

  private parsePositiveInt(value?: string): number | undefined {
    if (!value || !/^\d+$/.test(value)) return undefined;
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed < 1) return undefined;
    return parsed;
  }
}
