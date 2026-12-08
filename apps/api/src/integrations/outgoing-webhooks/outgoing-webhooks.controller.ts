import { Prisma, User, Workspace, WorkspaceRole } from "@linyo/database";
import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/current-user.decorator";
import { Roles } from "../../auth/roles.decorator";
import { RolesGuard } from "../../auth/roles.guard";
import { SupabaseAuthGuard } from "../../auth/supabase.guard";
import { ActiveWorkspace } from "../../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../../workspaces/workspace.guard";
import { CreateOutgoingWebhookDto, UpdateOutgoingWebhookDto } from "./outgoing-webhooks.dto";
import { OutgoingWebhooksService } from "./outgoing-webhooks.service";

@Controller("v1/integrations/outgoing-webhooks")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER)
export class OutgoingWebhooksController {
  constructor(private readonly service: OutgoingWebhooksService) {}

  @Get()
  list(@ActiveWorkspace() workspace: Workspace) {
    return this.service.list(workspace.id);
  }

  @Post()
  create(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Body() dto: CreateOutgoingWebhookDto,
  ) {
    return this.service.create(workspace.id, user.id, dto);
  }

  @Patch(":id")
  update(
    @ActiveWorkspace() workspace: Workspace,
    @Param("id") id: string,
    @Body() dto: UpdateOutgoingWebhookDto,
  ) {
    return this.service.update(workspace.id, id, dto);
  }

  @Delete(":id")
  remove(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.remove(workspace.id, id);
  }

  @Get(":id/deliveries")
  listDeliveries(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.listDeliveries(workspace.id, id);
  }

  @Get("deliveries")
  listAllDeliveries(@ActiveWorkspace() workspace: Workspace) {
    return this.service.listDeliveries(workspace.id);
  }

  @Get("deliveries/:deliveryId")
  getDelivery(
    @ActiveWorkspace() workspace: Workspace,
    @Param("deliveryId") id: string,
  ): Promise<Prisma.OutgoingWebhookDeliveryGetPayload<{ include: { attempts: true } }>> {
    return this.service.getDelivery(workspace.id, id);
  }
}
