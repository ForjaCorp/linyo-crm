import { WorkspaceRole } from "@linyo/database";
import type { User, Workspace, WorkspaceMember } from "@linyo/database";
import { Controller, Get, Param, Query, Req, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { type ConversationListResult, ConversationsService } from "./conversations.service";

interface ConversationListQuery {
  page?: string;
  pageSize?: string;
}

interface RequestWithMembership {
  membership: WorkspaceMember;
}

@Controller("v1/conversations")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  /**
   * GET /v1/conversations
   *
   * Visibility rules:
   * - ADMIN/MANAGER: all conversations in the workspace.
   * - SELLER: assigned to them OR unassigned (shared queue for claiming leads).
   *
   * Workspace comes exclusively from @ActiveWorkspace() decorator.
   * No workspaceId is accepted from query/body.
   */
  @Get()
  async listConversations(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Query() query: ConversationListQuery,
  ): Promise<ConversationListResult> {
    return this.conversationsService.listConversations({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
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
