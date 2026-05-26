import {
  Contact,
  Deal,
  DealTouchpoint,
  IngestionMethod,
  LeadEvent,
  Prisma,
  SourceChannel,
  SourcePlatform,
  TimelineEvent,
  TouchpointType,
  prisma,
} from "@linyo/database";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ContactsService } from "../contacts/contacts.service";
import { DealsService } from "../deals/deals.service";
import { LeadEventsService } from "../lead-events/lead-events.service";
import { TimelineService } from "../timeline/timeline.service";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";
import { CreateManualLeadDto } from "./dto/create-manual-lead.dto";

export interface CreateManualLeadResult {
  contact: Contact;
  leadEvent: LeadEvent;
  deal: Deal;
  touchpoint: DealTouchpoint;
  timelineEvent: TimelineEvent;
  action: "created_deal" | "reentry";
}

@Injectable()
export class LeadsService {
  constructor(
    private readonly contactsService: ContactsService,
    private readonly leadEventsService: LeadEventsService,
    private readonly dealsService: DealsService,
    private readonly timelineService: TimelineService,
    private readonly commercialWorkspaceInitializationService: CommercialWorkspaceInitializationService,
  ) {}

  /**
   * Creates a manual lead with full transactional orchestration.
   *
   * Process:
   * 1. Validates required fields
   * 2. Normalizes phone
   * 3. Ensures workspace has default pipeline and new_lead stage
   * 4. Executes in a single transaction:
   *    - Creates or updates contact
   *    - Creates lead_event
   *    - Updates contact with first/last lead event when needed
   *    - Creates or touches deal
   *    - Creates timeline event
   *
   * @param workspaceId - From WorkspaceGuard, NOT from body
   * @param userId - From authenticated user
   * @param data - Manual lead data
   * @returns Complete result with contact, leadEvent, deal, touchpoint, timelineEvent, and action
   */
  async createManualLead(
    workspaceId: string,
    userId: string,
    data: CreateManualLeadDto,
  ): Promise<CreateManualLeadResult> {
    // Validate required fields
    if (!data.name) {
      throw new BadRequestException("O nome é obrigatório");
    }
    if (!data.phone) {
      throw new BadRequestException("O telefone é obrigatório");
    }
    if (!data.sourcePlatform) {
      throw new BadRequestException("O source_platform é obrigatório");
    }
    if (!data.sourceChannel) {
      throw new BadRequestException("O source_channel é obrigatório");
    }

    // Execute entire flow in a single transaction
    return prisma.$transaction(async (tx) => {
      // Ensure workspace has commercial structure initialized
      const pipeline = await this.commercialWorkspaceInitializationService.initializeWorkspace(
        workspaceId,
        tx,
      );

      // Find the new_lead stage
      const newLeadStage = await tx.pipelineStage.findFirst({
        where: {
          workspaceId,
          pipelineId: pipeline.id,
          key: "new_lead",
          deletedAt: null,
        },
      });

      if (!newLeadStage) {
        throw new NotFoundException("Stage 'new_lead' não encontrado no pipeline padrão");
      }

      // 1. Create or update contact
      const contact = await this.contactsService.createOrUpdateContact(
        {
          workspaceId,
          name: data.name,
          phone: data.phone,
          email: data.email,
          ownerId: userId,
          createdById: userId,
          lastInteractionChannel: "manual",
          lastInteractionAt: new Date(),
        },
        tx,
      );

      // 2. Create lead_event
      const leadEvent = await this.leadEventsService.createEvent(
        {
          workspaceId,
          contactId: contact.id,
          ingestionMethod: IngestionMethod.MANUAL,
          eventType: "manual_created",
          sourcePlatform: data.sourcePlatform,
          sourceChannel: data.sourceChannel,
          sourcePlatformRaw: data.sourcePlatformRaw,
          sourceChannelRaw: data.sourceChannelRaw,
          utmSource: data.utmSource,
          utmMedium: data.utmMedium,
          utmCampaign: data.utmCampaign,
          campaignName: data.campaignName,
          adsetName: data.adSetName,
          adName: data.adName,
          conversionData: data.observation ? { observation: data.observation } : undefined,
          occurredAt: new Date(),
        },
        tx,
      );

      // 3. Update contact with first/last lead event when needed
      let updatedContact: Contact;
      if (!contact.firstLeadEventId) {
        // First lead event: set both first and last
        updatedContact = await tx.contact.update({
          where: { id: contact.id },
          data: {
            firstLeadEventId: leadEvent.id,
            lastLeadEventId: leadEvent.id,
            originalSource: contact.originalSource ?? data.sourcePlatform,
            lastSource: data.sourcePlatform,
          },
        });
      } else {
        // Subsequent lead event: update only last
        updatedContact = await tx.contact.update({
          where: { id: contact.id },
          data: {
            lastLeadEventId: leadEvent.id,
            lastSource: data.sourcePlatform,
          },
        });
      }

      // 4. Create or touch deal
      const dealResult = await this.dealsService.createOrTouchOpenDeal(
        {
          workspaceId,
          contactId: contact.id,
          pipelineId: pipeline.id,
          pipelineStageId: newLeadStage.id,
          leadEventId: leadEvent.id,
          ownerId: userId,
          createdById: userId,
          sourcePlatform: data.sourcePlatform,
          sourceChannel: data.sourceChannel,
          sourcePlatformRaw: data.sourcePlatformRaw,
          sourceChannelRaw: data.sourceChannelRaw,
          utmSource: data.utmSource,
          utmMedium: data.utmMedium,
          utmCampaign: data.utmCampaign,
          campaignName: data.campaignName,
          adsetName: data.adSetName,
          adName: data.adName,
        },
        tx,
      );

      // 5. Create timeline event
      const action: "created_deal" | "reentry" =
        dealResult.touchpoint.touchpointType === TouchpointType.CREATED_FROM
          ? "created_deal"
          : "reentry";

      const timelineEvent = await this.timelineService.createEvent(
        {
          workspaceId,
          contactId: contact.id,
          dealId: dealResult.deal.id,
          actorType: "user",
          actorUserId: userId,
          eventType: action === "created_deal" ? "deal.created" : "deal.reentry",
          title: action === "created_deal" ? "Lead criado manualmente" : "Lead reentrou",
          description: data.observation || undefined,
          metadata: {
            sourcePlatform: data.sourcePlatform,
            sourceChannel: data.sourceChannel,
            campaignName: data.campaignName,
          },
        },
        tx,
      );

      return {
        contact: updatedContact,
        leadEvent,
        deal: dealResult.deal,
        touchpoint: dealResult.touchpoint,
        timelineEvent,
        action,
      };
    });
  }
}
