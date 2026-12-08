import {
  Deal,
  DealDiscardReason,
  DealStatus,
  DealTouchpoint,
  Prisma,
  SourceChannel,
  SourcePlatform,
  StageType,
  TouchpointType,
  WorkspaceRole,
  prisma,
} from "@linyo/database";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { AutomationsService } from "../automations/automations.service";

export interface CreateOrTouchOpenDealData {
  workspaceId: string;
  contactId: string;
  pipelineId: string;
  pipelineStageId: string;
  leadEventId: string;
  ownerId?: string;
  createdById?: string;
  title?: string;
  value?: number;
  currency?: string;
  // Attribution fields (optional, copied from lead event)
  sourcePlatform?: SourcePlatform;
  sourceChannel?: SourceChannel;
  sourcePlatformRaw?: string;
  sourceChannelRaw?: string;
  sourceDetail?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  campaignId?: string;
  campaignName?: string;
  adsetId?: string;
  adsetName?: string;
  adgroupId?: string;
  adgroupName?: string;
  adId?: string;
  adName?: string;
  creativeId?: string;
  creativeName?: string;
}

export interface DealListParams {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  status?: DealStatus;
  pipelineId?: string;
  contactId?: string;
  page?: number;
  pageSize?: number;
}

export interface DealListResult {
  items: Deal[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DealDetailParams {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  dealId: string;
}

export interface MoveDealStageData {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  dealId: string;
  pipelineStageId: string;
  lostReasonId?: string;
  lostReasonNote?: string;
}

export interface DiscardDealData {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  dealId: string;
  reason: DealDiscardReason;
}

@Injectable()
export class DealsService {
  constructor(@Optional() private readonly automations?: AutomationsService) {}
  async listDeals(params: DealListParams): Promise<DealListResult> {
    const page = this.normalizePage(params.page);
    const pageSize = this.normalizePageSize(params.pageSize);
    const where = this.buildListWhere(params);

    const [items, total] = await Promise.all([
      prisma.deal.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.deal.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
    };
  }

  async getDealById(params: DealDetailParams): Promise<Deal> {
    this.ensureWorkspaceId(params.workspaceId);

    const deal = await prisma.deal.findFirst({
      where: {
        id: params.dealId,
        workspaceId: params.workspaceId,
        deletedAt: null,
        ...(params.role === WorkspaceRole.SELLER ? { ownerId: params.userId } : {}),
      },
    });

    if (!deal) {
      throw new NotFoundException("Negócio não encontrado");
    }

    return deal;
  }

  async moveDealStage(params: MoveDealStageData): Promise<Deal> {
    const { workspaceId, userId, role, dealId, pipelineStageId, lostReasonId, lostReasonNote } =
      params;

    if (!workspaceId) throw new BadRequestException("O workspace_id é obrigatório");
    if (!dealId) throw new BadRequestException("O deal_id é obrigatório");
    if (!pipelineStageId) throw new BadRequestException("O pipeline_stage_id é obrigatório");

    let automationEventId: string | undefined;
    const updatedDeal = await prisma.$transaction(async (tx) => {
      const deal = await tx.deal.findFirst({
        where: {
          id: dealId,
          workspaceId,
          deletedAt: null,
          ...(role === WorkspaceRole.SELLER ? { ownerId: userId } : {}),
        },
        include: {
          stage: true,
        },
      });

      if (!deal) {
        throw new NotFoundException("Negócio não encontrado");
      }

      const toStage = await tx.pipelineStage.findFirst({
        where: {
          id: pipelineStageId,
          workspaceId,
          pipelineId: deal.pipelineId,
          deletedAt: null,
        },
      });

      if (!toStage) {
        throw new BadRequestException("Fase de funil inválida ou não pertence a este funil");
      }

      const fromStage = deal.stage;

      let newStatus: DealStatus;
      let wonAt: Date | null = null;
      let lostAt: Date | null = null;
      let finalLostReasonId: string | null = null;
      let finalLostReasonNote: string | null = null;
      let eventType: string;

      if (toStage.stageType === StageType.OPEN) {
        newStatus = DealStatus.OPEN;
        eventType = "deal.stage_changed";
      } else if (toStage.stageType === StageType.WON) {
        newStatus = DealStatus.WON;
        wonAt = new Date();
        eventType = "deal.won";
      } else if (toStage.stageType === StageType.LOST) {
        if (!lostReasonId) {
          throw new BadRequestException(
            "O motivo de perda é obrigatório ao mover para uma fase do tipo LOST",
          );
        }

        const lostReason = await tx.lostReason.findFirst({
          where: {
            id: lostReasonId,
            workspaceId,
            isActive: true,
          },
        });

        if (!lostReason) {
          throw new BadRequestException("Motivo de perda inválido ou inativo");
        }

        newStatus = DealStatus.LOST;
        lostAt = new Date();
        finalLostReasonId = lostReasonId;
        finalLostReasonNote = lostReasonNote?.trim() || null;
        eventType = "deal.lost";
      } else {
        throw new BadRequestException("Tipo de fase inválida");
      }

      const updatedDeal = await tx.deal.update({
        where: { id: deal.id },
        data: {
          pipelineStageId,
          status: newStatus,
          wonAt,
          lostAt,
          lostReasonId: finalLostReasonId,
          lostReasonNote: finalLostReasonNote,
        },
        include: {
          contact: {
            select: {
              id: true,
              name: true,
              phoneE164: true,
              email: true,
              avatarUrl: true,
            },
          },
          stage: true,
        },
      });

      const titleMap: Record<string, string> = {
        "deal.stage_changed": "Negócio movido de fase",
        "deal.won": "Negócio ganho",
        "deal.lost": "Negócio perdido",
      };

      const timelineEvent = await tx.timelineEvent.create({
        data: {
          workspaceId,
          contactId: deal.contactId,
          dealId: deal.id,
          actorType: "user",
          actorUserId: userId,
          eventType,
          title: titleMap[eventType] || "Negócio atualizado",
          metadata: {
            fromStageId: fromStage.id,
            fromStageName: fromStage.name,
            toStageId: toStage.id,
            toStageName: toStage.name,
            previousStatus: deal.status,
            nextStatus: newStatus,
            ...(newStatus === DealStatus.LOST
              ? { lostReasonId: finalLostReasonId, lostReasonNote: finalLostReasonNote }
              : {}),
          },
        },
      });
      automationEventId = timelineEvent.id;

      return updatedDeal;
    });
    if (this.automations && automationEventId) {
      await this.automations.emit({
        workspaceId,
        eventId: `deal-stage-${automationEventId}`,
        eventType: "DEAL_STAGE_CHANGED",
        contactId: updatedDeal.contactId,
        dealId: updatedDeal.id,
        stageId: updatedDeal.pipelineStageId,
      });
    }
    return updatedDeal;
  }

  async discardDeal(params: DiscardDealData): Promise<Deal> {
    const { workspaceId, userId, role, dealId, reason } = params;

    if (!workspaceId) throw new BadRequestException("O workspace_id é obrigatório");
    if (!dealId) throw new BadRequestException("O deal_id é obrigatório");
    if (!reason) throw new BadRequestException("O motivo de descarte é obrigatório");

    return prisma.$transaction(async (tx) => {
      const deal = await tx.deal.findFirst({
        where: {
          id: dealId,
          workspaceId,
          deletedAt: null,
          ...(role === WorkspaceRole.SELLER ? { ownerId: userId } : {}),
        },
      });

      if (!deal) {
        throw new NotFoundException("Negócio não encontrado");
      }

      // Idempotente: já descartado → retorna sem erro
      if (deal.status === DealStatus.DISCARDED) {
        return deal;
      }

      // WON e LOST não podem ser descartados no MVP
      if (deal.status === DealStatus.WON) {
        throw new ConflictException("Negócios ganhos não podem ser descartados");
      }
      if (deal.status === DealStatus.LOST) {
        throw new ConflictException(
          "Negócios perdidos não podem ser descartados. Use o descarte apenas para oportunidades em aberto.",
        );
      }

      const updatedDeal = await tx.deal.update({
        where: { id: deal.id },
        data: {
          status: DealStatus.DISCARDED,
          discardedAt: new Date(),
          discardReason: reason,
          discardedById: userId,
          // lostAt e lostReasonId não são alterados
        },
      });

      await tx.timelineEvent.create({
        data: {
          workspaceId,
          contactId: deal.contactId,
          dealId: deal.id,
          actorType: "user",
          actorUserId: userId,
          eventType: "deal.discarded",
          title: "Oportunidade descartada",
          metadata: {
            previousStatus: deal.status,
            discardReason: reason,
          },
        },
      });

      return updatedDeal;
    });
  }

  /**
   * Creates a new deal or reuses an existing open deal for a contact in a pipeline.
   *

   * Rules:
   * - Requires workspaceId, contactId, pipelineId, pipelineStageId, and leadEventId.
   * - Looks for an existing open deal by workspaceId + contactId + pipelineId + status OPEN + deletedAt null.
   * - If no open deal exists, creates a new deal.
   * - If an open deal exists, reuses it (does not create a new deal).
   * - In both cases, creates a DealTouchpoint:
   *   - CREATED_FROM when creating a new deal.
   *   - REENTRY when reusing an existing open deal.
   * - Updates lastTouchLeadEvent on the deal when there's a reentry.
   * - Preserves createdFromLeadEvent and firstTouchLeadEvent of the original deal.
   * - Respects ownerId and createdById when provided.
   * - Supports optional Prisma transaction client.
   * - The entire operation is atomic (within a transaction).
   *
   * @param data - Deal creation/touch data
   * @param tx - Optional Prisma transaction client
   * @returns The deal (new or reused) and the created touchpoint
   */
  async createOrTouchOpenDeal(
    data: CreateOrTouchOpenDealData,
    tx?: Prisma.TransactionClient,
  ): Promise<{ deal: Deal; touchpoint: DealTouchpoint }> {
    const { workspaceId, contactId, pipelineId, pipelineStageId, leadEventId } = data;

    // Validate required fields
    if (!workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }
    if (!contactId) {
      throw new BadRequestException("O contact_id é obrigatório");
    }
    if (!pipelineId) {
      throw new BadRequestException("O pipeline_id é obrigatório");
    }
    if (!pipelineStageId) {
      throw new BadRequestException("O pipeline_stage_id é obrigatório");
    }
    if (!leadEventId) {
      throw new BadRequestException("O lead_event_id é obrigatório");
    }

    // If tx is provided, use it; otherwise, create a new transaction
    if (tx) {
      return this.createOrTouchOpenDealWithClient(tx, data);
    }

    return prisma.$transaction(async (transactionClient) => {
      return this.createOrTouchOpenDealWithClient(transactionClient, data);
    });
  }

  /**
   * Internal method that performs the actual deal creation/touch logic with a given Prisma client.
   *
   * @param client - Prisma client (can be regular or transaction client)
   * @param data - Deal creation/touch data
   * @returns The deal (new or reused) and the created touchpoint
   */
  private async createOrTouchOpenDealWithClient(
    client: Prisma.TransactionClient,
    data: CreateOrTouchOpenDealData,
  ): Promise<{ deal: Deal; touchpoint: DealTouchpoint }> {
    const {
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
      ownerId,
      createdById,
      title,
      value,
      currency,
      sourcePlatform,
      sourceChannel,
      sourcePlatformRaw,
      sourceChannelRaw,
      sourceDetail,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      campaignId,
      campaignName,
      adsetId,
      adsetName,
      adgroupId,
      adgroupName,
      adId,
      adName,
      creativeId,
      creativeName,
    } = data;

    // Look for existing open deal
    const existingOpenDeal = await client.deal.findFirst({
      where: {
        workspaceId,
        contactId,
        pipelineId,
        status: DealStatus.OPEN,
        deletedAt: null,
      },
    });

    let deal: Deal;
    let touchpointType: TouchpointType;

    if (existingOpenDeal) {
      // Reuse existing open deal
      deal = existingOpenDeal;
      touchpointType = TouchpointType.REENTRY;

      // Update lastTouchLeadEventId
      deal = await client.deal.update({
        where: { id: existingOpenDeal.id },
        data: {
          lastTouchLeadEventId: leadEventId,
        },
      });
    } else {
      // Create new deal
      deal = await client.deal.create({
        data: {
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: title || "Nova oportunidade",
          value: value ? new Prisma.Decimal(value) : null,
          currency: currency || "BRL",
          status: DealStatus.OPEN,
          ownerId: ownerId || null,
          createdById: createdById || null,
          createdFromLeadEventId: leadEventId,
          firstTouchLeadEventId: leadEventId,
          lastTouchLeadEventId: leadEventId,
          sourcePlatform: sourcePlatform || SourcePlatform.UNKNOWN,
          sourceChannel: sourceChannel || SourceChannel.UNKNOWN,
          sourcePlatformRaw: sourcePlatformRaw || null,
          sourceChannelRaw: sourceChannelRaw || null,
          sourceDetail: sourceDetail || null,
          utmSource: utmSource || null,
          utmMedium: utmMedium || null,
          utmCampaign: utmCampaign || null,
          utmContent: utmContent || null,
          utmTerm: utmTerm || null,
          campaignId: campaignId || null,
          campaignName: campaignName || null,
          adsetId: adsetId || null,
          adsetName: adsetName || null,
          adgroupId: adgroupId || null,
          adgroupName: adgroupName || null,
          adId: adId || null,
          adName: adName || null,
          creativeId: creativeId || null,
          creativeName: creativeName || null,
        },
      });

      touchpointType = TouchpointType.CREATED_FROM;
    }

    // Create DealTouchpoint
    const touchpoint = await client.dealTouchpoint.create({
      data: {
        workspaceId,
        dealId: deal.id,
        contactId,
        leadEventId,
        touchpointType,
        occurredAt: new Date(),
      },
    });

    return { deal, touchpoint };
  }

  private buildListWhere(params: DealListParams): Prisma.DealWhereInput {
    this.ensureWorkspaceId(params.workspaceId);

    return {
      workspaceId: params.workspaceId,
      deletedAt: null,
      ...(params.role === WorkspaceRole.SELLER ? { ownerId: params.userId } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.pipelineId ? { pipelineId: params.pipelineId } : {}),
      ...(params.contactId ? { contactId: params.contactId } : {}),
    };
  }

  private ensureWorkspaceId(workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }
  }

  private normalizePage(page?: number): number {
    if (!page || Number.isNaN(page) || page < 1) {
      return 1;
    }

    return Math.floor(page);
  }

  private normalizePageSize(pageSize?: number): number {
    if (!pageSize || Number.isNaN(pageSize) || pageSize < 1) {
      return 20;
    }

    return Math.min(Math.floor(pageSize), 100);
  }
}
