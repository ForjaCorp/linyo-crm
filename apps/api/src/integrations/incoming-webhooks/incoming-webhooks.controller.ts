import {
  type IncomingWebhookEvent,
  type User,
  type Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "@linyo/database";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../../auth/current-user.decorator";
import { Roles } from "../../auth/roles.decorator";
import { RolesGuard } from "../../auth/roles.guard";
import { SupabaseAuthGuard } from "../../auth/supabase.guard";
import { ActiveWorkspace } from "../../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../../workspaces/workspace.guard";
import type { CreateIncomingWebhookDto } from "./dto/create-incoming-webhook.dto";
import type { UpdateIncomingWebhookDto } from "./dto/update-incoming-webhook.dto";
import { IncomingWebhooksService, type SafeIncomingWebhook } from "./incoming-webhooks.service";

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

  @Delete(":id")
  async delete(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Param("id") id: string,
  ): Promise<SafeIncomingWebhook> {
    return this.service.delete(workspace.id, id, user.id);
  }

  @Get(":id/events")
  async listEvents(
    @ActiveWorkspace() workspace: Workspace,
    @Param("id") id: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ): Promise<{
    items: Omit<IncomingWebhookEvent, "payloadJson" | "headersJson">[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const p = page ? Number.parseInt(page, 10) : 1;
    const size = pageSize ? Number.parseInt(pageSize, 10) : 10;
    return this.service.listEvents(
      workspace.id,
      id,
      Number.isNaN(p) ? 1 : p,
      Number.isNaN(size) ? 10 : size,
    );
  }

  @Get("events/:eventId")
  async getEventDetail(
    @ActiveWorkspace() workspace: Workspace,
    @Param("eventId") eventId: string,
  ): Promise<IncomingWebhookEvent> {
    return this.service.getEventDetail(workspace.id, eventId);
  }
}
