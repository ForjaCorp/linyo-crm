import { WorkspaceRole } from "@linyo/database";
import type { User, Workspace, WorkspaceMember } from "@linyo/database";
import { Controller, Get, Param, Query, Req, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ConversationsService } from "../conversations/conversations.service";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { type MessageListResult, MessagesService } from "./messages.service";

interface MessageListQuery {
  page?: string;
  pageSize?: string;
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

  private parsePositiveInt(value?: string): number | undefined {
    if (!value || !/^\d+$/.test(value)) return undefined;
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed < 1) return undefined;
    return parsed;
  }
}
