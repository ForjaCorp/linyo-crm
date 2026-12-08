import { User, Workspace, WorkspaceMember, WorkspaceRole } from "@linyo/database";
import { BadRequestException, Controller, Get, Query, Req, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { SearchService } from "./search.service";

interface RequestWithMembership {
  membership: WorkspaceMember;
}

@Controller("v1/search")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  search(
    @Query("q") query: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ) {
    if (typeof query !== "string" || query.trim().length < 2 || query.length > 100) {
      throw new BadRequestException("q deve conter entre 2 e 100 caracteres");
    }

    return this.searchService.search({
      query: query.trim(),
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
    });
  }
}
