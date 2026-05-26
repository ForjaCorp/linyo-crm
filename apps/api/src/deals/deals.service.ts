import {
  Deal,
  DealStatus,
  DealTouchpoint,
  Prisma,
  SourceChannel,
  SourcePlatform,
  TouchpointType,
  prisma,
} from "@linyo/database";
import { BadRequestException, Injectable } from "@nestjs/common";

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

@Injectable()
export class DealsService {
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
}
