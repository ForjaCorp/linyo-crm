import {
  IngestionMethod,
  LeadEvent,
  Prisma,
  SourceChannel,
  SourcePlatform,
  prisma,
} from "@linyo/database";
import { BadRequestException, Injectable } from "@nestjs/common";

export interface CreateLeadEventData {
  workspaceId: string;
  contactId: string;
  dealId?: string;
  ingestionMethod: IngestionMethod;
  eventType: string;
  sourcePlatform?: SourcePlatform;
  sourceChannel?: SourceChannel;
  /** Raw string when source = OTHER/UNKNOWN or when coming from external value */
  sourcePlatformRaw?: string;
  sourceChannelRaw?: string;
  sourceDetail?: string;
  // UTMs
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  // Campaign / adset / adgroup / ad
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
  // Search / network
  keyword?: string;
  placement?: string;
  device?: string;
  network?: string;
  // Click IDs
  clickId?: string;
  gclid?: string;
  fbclid?: string;
  liFatId?: string;
  // Form / external IDs
  formId?: string;
  formName?: string;
  externalLeadId?: string;
  // URLs
  landingPageUrl?: string;
  referrerUrl?: string;
  // CTWA / conversion data (for WhatsApp Click-to-WhatsApp Ads and Meta Conversions)
  ctwaClid?: string;
  ctwaPayload?: Prisma.InputJsonValue;
  conversionData?: Prisma.InputJsonValue;
  entryPointConversionSource?: string;
  entryPointConversionApp?: string;
  externalAdReply?: string;
  adReferralRaw?: Prisma.InputJsonValue;
  /** Raw external payload preserved for audit/debug */
  rawPayload?: Prisma.InputJsonValue;
  /** When the lead event actually occurred; defaults to now() */
  occurredAt?: Date;
}

@Injectable()
export class LeadEventsService {
  /**
   * Creates a new lead_event record, workspace-scoped.
   *
   * Rules:
   * - workspaceId and contactId are required.
   * - Does NOT create or update a Contact.
   * - Does NOT create or update a Deal.
   * - sourcePlatformRaw/sourceChannelRaw should be provided when source = OTHER/UNKNOWN
   *   or when an external raw string value is available.
   * - rawPayload preserves external payloads for audit/debug.
   * - conversionData stores structured textual notes or conversion metadata.
   * - Supports optional Prisma transaction client.
   */
  async createEvent(data: CreateLeadEventData, tx?: Prisma.TransactionClient): Promise<LeadEvent> {
    if (!data.workspaceId) {
      throw new BadRequestException("O workspace_id é obrigatório");
    }
    if (!data.contactId) {
      throw new BadRequestException("O contact_id é obrigatório");
    }

    const client = tx ?? prisma;

    const leadEvent = await client.leadEvent.create({
      data: {
        workspaceId: data.workspaceId,
        contactId: data.contactId,
        dealId: data.dealId ?? null,
        ingestionMethod: data.ingestionMethod,
        eventType: data.eventType,
        sourcePlatform: data.sourcePlatform ?? SourcePlatform.UNKNOWN,
        sourceChannel: data.sourceChannel ?? SourceChannel.UNKNOWN,
        sourcePlatformRaw: data.sourcePlatformRaw ?? null,
        sourceChannelRaw: data.sourceChannelRaw ?? null,
        sourceDetail: data.sourceDetail ?? null,
        utmSource: data.utmSource ?? null,
        utmMedium: data.utmMedium ?? null,
        utmCampaign: data.utmCampaign ?? null,
        utmContent: data.utmContent ?? null,
        utmTerm: data.utmTerm ?? null,
        campaignId: data.campaignId ?? null,
        campaignName: data.campaignName ?? null,
        adsetId: data.adsetId ?? null,
        adsetName: data.adsetName ?? null,
        adgroupId: data.adgroupId ?? null,
        adgroupName: data.adgroupName ?? null,
        adId: data.adId ?? null,
        adName: data.adName ?? null,
        creativeId: data.creativeId ?? null,
        creativeName: data.creativeName ?? null,
        keyword: data.keyword ?? null,
        placement: data.placement ?? null,
        device: data.device ?? null,
        network: data.network ?? null,
        clickId: data.clickId ?? null,
        gclid: data.gclid ?? null,
        fbclid: data.fbclid ?? null,
        liFatId: data.liFatId ?? null,
        formId: data.formId ?? null,
        formName: data.formName ?? null,
        externalLeadId: data.externalLeadId ?? null,
        landingPageUrl: data.landingPageUrl ?? null,
        referrerUrl: data.referrerUrl ?? null,
        ctwaClid: data.ctwaClid ?? null,
        ctwaPayload: data.ctwaPayload ?? Prisma.JsonNull,
        conversionData: data.conversionData ?? Prisma.JsonNull,
        entryPointConversionSource: data.entryPointConversionSource ?? null,
        entryPointConversionApp: data.entryPointConversionApp ?? null,
        externalAdReply: data.externalAdReply ?? null,
        adReferralRaw: data.adReferralRaw ?? Prisma.JsonNull,
        rawPayload: data.rawPayload ?? Prisma.JsonNull,
        occurredAt: data.occurredAt ?? new Date(),
      },
    });
    await client.timelineEvent?.create?.({
      data: {
        workspaceId: data.workspaceId,
        contactId: data.contactId,
        actorType: "system",
        eventType: "lead_event.created",
        title: "Nova entrada de lead",
        metadata: { leadEventId: leadEvent.id, ingestionMethod: data.ingestionMethod },
      },
    });
    return leadEvent;
  }
}
