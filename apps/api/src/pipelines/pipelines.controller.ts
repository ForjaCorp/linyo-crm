import { User, Workspace, WorkspaceMember, WorkspaceRole } from "@linyo/database";
import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { BoardResult, PipelinesService } from "./pipelines.service";

interface RequestWithMembership extends Request {
  membership: WorkspaceMember;
}

@Controller("v1/pipelines")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class PipelinesController {
  constructor(private readonly pipelinesService: PipelinesService) {}

  @Get("default/board")
  async getDefaultBoard(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<BoardResult> {
    return this.pipelinesService.getDefaultBoard({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
    });
  }
}
