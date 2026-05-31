import {
  type Conversation,
  ConversationStatus,
  type Deal,
  type User,
  type Workspace,
  type WorkspaceMember,
  WorkspaceRole,
} from "@linyo/database";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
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

  /**
   * PATCH /v1/conversations/:id/read
   *
   * Resets the unread count of a conversation to 0.
   * Workspace is resolved from the active session context header.
   */
  @Patch(":id/read")
  async markAsRead(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<Conversation> {
    return this.conversationsService.markAsRead(id, workspace.id, user.id, req.membership.role);
  }

  /**
   * PATCH /v1/conversations/:id/assign
   *
   * Assigns the conversation to a team member or removes attribution.
   * Workspace is resolved from the active session context header.
   */
  @Patch(":id/assign")
  async assignConversation(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: { assigneeId?: string | null },
  ): Promise<Conversation> {
    const assigneeId = body?.assigneeId === undefined ? undefined : body.assigneeId;

    if (assigneeId === undefined) {
      throw new BadRequestException("assigneeId é obrigatório");
    }

    return this.conversationsService.assignConversation(
      id,
      workspace.id,
      user.id,
      req.membership.role,
      assigneeId,
    );
  }

  /**
   * PATCH /v1/conversations/:id/status
   *
   * Updates the conversation operational status (OPEN, ARCHIVED, RESOLVED).
   * Workspace is resolved from the active session context header.
   */
  @Patch(":id/status")
  async updateStatus(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Body() body: { status?: string },
  ): Promise<Conversation> {
    const status = body?.status;

    if (!status) {
      throw new BadRequestException("status é obrigatório");
    }

    return this.conversationsService.updateStatus(
      id,
      workspace.id,
      user.id,
      req.membership.role,
      status as ConversationStatus,
    );
  }

  /**
   * POST /v1/conversations/:id/qualify
   *
   * Qualifies an inbox conversation into a commercial opportunity (Deal).
   * Generates LeadEvent and Deal.
   */
  @Post(":id/qualify")
  async qualifyConversation(
    @Param("id") id: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<{ deal: Deal; alreadyQualified: boolean }> {
    return this.conversationsService.qualifyConversation(
      id,
      workspace.id,
      user.id,
      req.membership.role,
    );
  }

  private parsePositiveInt(value?: string): number | undefined {
    if (!value || !/^\d+$/.test(value)) return undefined;
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed < 1) return undefined;
    return parsed;
  }
}
