import { LostReason, Workspace, WorkspaceRole } from "@linyo/database";
import { Controller, Get, UseGuards } from "@nestjs/common";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { LostReasonsService } from "./lost-reasons.service";

@Controller("v1/lost-reasons")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class LostReasonsController {
  constructor(private readonly lostReasonsService: LostReasonsService) {}

  @Get()
  async getLostReasons(@ActiveWorkspace() workspace: Workspace): Promise<LostReason[]> {
    return this.lostReasonsService.getActiveLostReasons({
      workspaceId: workspace.id,
    });
  }
}
