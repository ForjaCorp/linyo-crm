import { WorkspaceRole } from "@linyo/database";
import { Body, Controller, Post, Req, UseGuards } from "@nestjs/common";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { CreateManualLeadDto } from "./dto/create-manual-lead.dto";
import { LeadsService } from "./leads.service";

interface RequestWithWorkspace {
  workspace: { id: string };
  user: { id: string };
}

@Controller("v1/leads")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post("manual")
  @Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
  async createManualLead(@Body() data: CreateManualLeadDto, @Req() req: RequestWithWorkspace) {
    const workspace = req.workspace;
    const user = req.user;

    const result = await this.leadsService.createManualLead(workspace.id, user.id, data);

    return result;
  }
}
