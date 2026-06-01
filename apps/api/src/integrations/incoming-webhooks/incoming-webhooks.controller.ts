import { User, Workspace, WorkspaceMember, WorkspaceRole } from "@linyo/database";
import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/current-user.decorator";
import { Roles } from "../../auth/roles.decorator";
import { RolesGuard } from "../../auth/roles.guard";
import { SupabaseAuthGuard } from "../../auth/supabase.guard";
import { ActiveWorkspace } from "../../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../../workspaces/workspace.guard";
import { CreateIncomingWebhookDto } from "./dto/create-incoming-webhook.dto";
import { UpdateIncomingWebhookDto } from "./dto/update-incoming-webhook.dto";
import { IncomingWebhooksService, SafeIncomingWebhook } from "./incoming-webhooks.service";

@Controller("v1/integrations/incoming-webhooks")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER)
export class IncomingWebhooksController {
  constructor(private readonly service: IncomingWebhooksService) {}

  @Get()
  async list(@ActiveWorkspace() workspace: Workspace): Promise<SafeIncomingWebhook[]> {
    return this.service.list(workspace.id);
  }

  @Post()
  async create(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Body() dto: CreateIncomingWebhookDto,
  ): Promise<{ webhook: SafeIncomingWebhook; token: string }> {
    return this.service.create(workspace.id, user.id, dto);
  }

  @Get(":id")
  async getById(
    @ActiveWorkspace() workspace: Workspace,
    @Param("id") id: string,
  ): Promise<SafeIncomingWebhook> {
    return this.service.getById(workspace.id, id);
  }

  @Patch(":id")
  async update(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Param("id") id: string,
    @Body() dto: UpdateIncomingWebhookDto,
  ): Promise<SafeIncomingWebhook> {
    return this.service.update(workspace.id, id, user.id, dto);
  }
}
