import {
  Deal,
  DealDiscardReason,
  DealStatus,
  User,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "@linyo/database";
import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ActiveWorkspace } from "../workspaces/active-workspace.decorator";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { DealListResult, DealsService, DiscardDealData } from "./deals.service";

interface DealListQuery {
  status?: string;
  pipelineId?: string;
  contactId?: string;
  page?: string;
  pageSize?: string;
}

export class MoveDealStageDto {
  pipelineStageId!: string;
  lostReasonId?: string;
  lostReasonNote?: string;
}

export class DiscardDealDto {
  reason!: DealDiscardReason;
}

interface RequestWithMembership {
  membership: WorkspaceMember;
}

@Controller("v1/deals")
@UseGuards(SupabaseAuthGuard, WorkspaceGuard, RolesGuard)
@Roles(WorkspaceRole.ADMIN, WorkspaceRole.MANAGER, WorkspaceRole.SELLER)
export class DealsController {
  constructor(private readonly dealsService: DealsService) {}

  @Get()
  async listDeals(
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
    @Query() query: DealListQuery,
  ): Promise<DealListResult> {
    return this.dealsService.listDeals({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
      status: this.parseStatus(query.status),
      pipelineId: query.pipelineId,
      contactId: query.contactId,
      page: this.parsePositiveInt(query.page),
      pageSize: this.parsePositiveInt(query.pageSize),
    });
  }

  @Get(":id")
  async getDealById(
    @Param("id") dealId: string,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<Deal> {
    return this.dealsService.getDealById({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
      dealId,
    });
  }

  @Patch(":id/stage")
  async moveDealStage(
    @Param("id") dealId: string,
    @Body() body: MoveDealStageDto,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<Deal> {
    return this.dealsService.moveDealStage({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
      dealId,
      pipelineStageId: body.pipelineStageId,
      lostReasonId: body.lostReasonId,
      lostReasonNote: body.lostReasonNote,
    });
  }

  @Patch(":id/discard")
  async discardDeal(
    @Param("id") dealId: string,
    @Body() body: DiscardDealDto,
    @ActiveWorkspace() workspace: Workspace,
    @CurrentUser() user: User,
    @Req() req: RequestWithMembership,
  ): Promise<Deal> {
    return this.dealsService.discardDeal({
      workspaceId: workspace.id,
      userId: user.id,
      role: req.membership.role,
      dealId,
      reason: body.reason,
    });
  }

  private parsePositiveInt(value?: string): number | undefined {
    if (!value) {
      return undefined;
    }

    if (!/^\d+$/.test(value)) {
      return undefined;
    }

    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      return undefined;
    }

    return parsed;
  }

  private parseStatus(status?: string): DealStatus | undefined {
    if (!status) {
      return undefined;
    }

    const normalizedStatus = status.toUpperCase();
    return Object.values(DealStatus).includes(normalizedStatus as DealStatus)
      ? (normalizedStatus as DealStatus)
      : undefined;
  }
}
