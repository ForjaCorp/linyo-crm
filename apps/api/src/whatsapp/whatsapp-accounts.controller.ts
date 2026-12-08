import { Workspace, WorkspaceRole } from "@linyo/database";
import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { CreateWhatsAppAccountDto } from "./dto/create-whatsapp-account.dto";
import { WhatsappAccountsService } from "./whatsapp-accounts.service";

@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER)
@Controller("v1/whatsapp/accounts")
export class WhatsappAccountsController {
  constructor(private readonly service: WhatsappAccountsService) {}

  @Get()
  async listAccounts(@ActiveWorkspace() workspace: Workspace) {
    return this.service.listAccounts(workspace.id);
  }

  @Post()
  async createAccount(
    @ActiveWorkspace() workspace: Workspace,
    @Body() dto: CreateWhatsAppAccountDto,
  ) {
    return this.service.createOrConnectInstance(workspace.id, dto);
  }

  @Get(":id/status")
  async checkStatus(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.checkStatus(workspace.id, id);
  }

  @Get(":id/qr-code")
  async getQRCode(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.getQRCode(workspace.id, id);
  }

  @Post(":id/disconnect")
  async disconnectAccount(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.disconnectAccount(workspace.id, id);
  }

  @Post(":id/reset")
  async resetAccount(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.resetAccount(workspace.id, id);
  }

  @Post(":id/backfill")
  async backfillRecentMessages(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.backfillRecentMessages(workspace.id, id);
  }
}
