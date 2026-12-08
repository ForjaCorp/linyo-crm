import { User, Workspace, WorkspaceRole } from "@linyo/database";
import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { AutomationsService } from "./automations.service";

@Controller("v1/automations")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN)
export class AutomationsController {
  constructor(private readonly service: AutomationsService) {}

  @Get() list(@ActiveWorkspace() workspace: Workspace): Promise<unknown[]> {
    return this.service.list(workspace.id);
  }

  @Get("options") options(@ActiveWorkspace() workspace: Workspace) {
    return this.service.options(workspace.id);
  }

  @Post() create(
    @ActiveWorkspace() workspace: Workspace,
    @Body() body: {
      name: string;
      trigger: string;
      triggerConfig?: unknown;
      condition?: unknown;
      actions: unknown;
    },
  ): Promise<unknown> {
    return this.service.create(workspace.id, body);
  }

  @Patch(":id") update(
    @ActiveWorkspace() workspace: Workspace,
    @Param("id") id: string,
    @Body() body: {
      name?: string;
      trigger?: string;
      triggerConfig?: unknown;
      condition?: unknown;
      actions?: unknown;
      isActive?: boolean;
    },
  ): Promise<unknown> {
    return this.service.update(workspace.id, id, body);
  }

  @Delete(":id") remove(@ActiveWorkspace() workspace: Workspace, @Param("id") id: string) {
    return this.service.remove(workspace.id, id);
  }

  @Get(":id/executions") executions(
    @ActiveWorkspace() workspace: Workspace,
    @Param("id") id: string,
  ) {
    return this.service.executions(workspace.id, id);
  }
}
