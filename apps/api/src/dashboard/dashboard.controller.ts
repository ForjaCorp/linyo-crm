import { Workspace, WorkspaceRole } from "@linyo/database";
import { BadRequestException, Controller, Get, Query, UseGuards } from "@nestjs/common";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { DashboardService } from "./dashboard.service";

@Controller("v1/dashboard")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get("reports")
  getReports(
    @ActiveWorkspace() workspace: Workspace,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("timeZone") timeZone = "UTC",
  ) {
    const start = new Date(from);
    const end = new Date(to);
    if (
      !from ||
      !to ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start >= end
    ) {
      throw new BadRequestException("Informe um período válido para o relatório");
    }
    try {
      new Intl.DateTimeFormat("en-US", { timeZone });
    } catch {
      throw new BadRequestException("Informe um fuso horário válido para o relatório");
    }
    return this.dashboardService.getReports({
      workspaceId: workspace.id,
      from: start,
      to: end,
      timeZone,
    });
  }
}
