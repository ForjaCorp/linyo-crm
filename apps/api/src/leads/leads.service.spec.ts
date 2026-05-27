import {
  Contact,
  Deal,
  DealTouchpoint,
  IngestionMethod,
  LeadEvent,
  Prisma,
  SourceChannel,
  SourcePlatform,
  StageType,
  TimelineEvent,
  TouchpointType,
  prisma,
} from "@linyo/database";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactsService } from "../contacts/contacts.service";
import { DealsService } from "../deals/deals.service";
import { LeadEventsService } from "../lead-events/lead-events.service";
import { TimelineService } from "../timeline/timeline.service";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";
import { CreateManualLeadDto } from "./dto/create-manual-lead.dto";
import { LeadsService } from "./leads.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      $transaction: vi.fn(),
      contact: {
        findFirst: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
      },
      pipeline: {
        findFirst: vi.fn(),
        create: vi.fn(),
      },
      pipelineStage: {
        findFirst: vi.fn(),
      },
    },
  };
});

describe("LeadsService", () => {
  let service: LeadsService;
  let contactsService: ContactsService;
  let leadEventsService: LeadEventsService;
  let dealsService: DealsService;
  let timelineService: TimelineService;
  let commercialWorkspaceInitializationService: CommercialWorkspaceInitializationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeadsService,
        ContactsService,
        LeadEventsService,
        DealsService,
        TimelineService,
        CommercialWorkspaceInitializationService,
      ],
    }).compile();

    service = module.get<LeadsService>(LeadsService);
    contactsService = module.get<ContactsService>(ContactsService);
    leadEventsService = module.get<LeadEventsService>(LeadEventsService);
    dealsService = module.get<DealsService>(DealsService);
    timelineService = module.get<TimelineService>(TimelineService);
    commercialWorkspaceInitializationService = module.get<CommercialWorkspaceInitializationService>(
      CommercialWorkspaceInitializationService,
    );
  });

  it("should create a complete manual lead with new deal", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      email: "joao@email.com",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
      campaignName: "Curso X - Maio",
      observation: "Lead interessado",
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
      email: "joao@email.com",
      ownerId: userId,
      createdById: userId,
      firstLeadEventId: null,
      lastLeadEventId: null,
      originalSource: null,
      lastSource: null,
      lastInteractionChannel: "manual",
      lastInteractionAt: new Date(),
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
      campaignName: "Curso X - Maio",
      conversionData: { observation: "Lead interessado" },
      occurredAt: new Date(),
    } as unknown as LeadEvent;

    const mockDeal = {
      id: "deal-123",
      workspaceId,
      contactId: "contact-123",
      pipelineId: "pipeline-123",
      pipelineStageId: "stage-123",
      title: "Nova oportunidade",
      status: "open",
    } as unknown as Deal;

    const mockTouchpoint = {
      id: "touchpoint-123",
      workspaceId,
      dealId: "deal-123",
      contactId: "contact-123",
      leadEventId: "lead-event-123",
      touchpointType: TouchpointType.CREATED_FROM,
      occurredAt: new Date(),
    } as unknown as DealTouchpoint;

    const mockTimelineEvent = {
      id: "timeline-123",
      workspaceId,
      contactId: "contact-123",
      dealId: "deal-123",
      eventType: "deal.created",
      title: "Lead criado manualmente",
      description: "Lead interessado",
    } as unknown as TimelineEvent;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockResolvedValue({
      deal: mockDeal,
      touchpoint: mockTouchpoint,
    });
    vi.spyOn(timelineService, "createEvent").mockResolvedValue(mockTimelineEvent);

    const result = await service.createManualLead(workspaceId, userId, data);

    expect(result.action).toBe("created_deal");
    expect(result.contact).toBe(mockContact);
    expect(result.leadEvent).toBe(mockLeadEvent);
    expect(result.deal).toBe(mockDeal);
    expect(result.touchpoint).toBe(mockTouchpoint);
    expect(result.timelineEvent).toBe(mockTimelineEvent);
    expect(commercialWorkspaceInitializationService.initializeWorkspace).toHaveBeenCalledWith(
      workspaceId,
      mockTransactionClient,
    );
    expect(contactsService.createOrUpdateContact).toHaveBeenCalledWith(
      {
        workspaceId,
        name: "João Silva",
        phone: "+5582999999999",
        email: "joao@email.com",
        ownerId: userId,
        createdById: userId,
        lastInteractionChannel: "manual",
        lastInteractionAt: expect.any(Date),
      },
      mockTransactionClient,
    );
    expect(leadEventsService.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId,
        contactId: "contact-123",
        ingestionMethod: IngestionMethod.MANUAL,
        eventType: "manual_created",
        sourcePlatform: SourcePlatform.META_ADS,
        sourceChannel: SourceChannel.PAID_SOCIAL,
        campaignName: "Curso X - Maio",
        conversionData: { observation: "Lead interessado" },
        occurredAt: expect.any(Date),
      }),
      mockTransactionClient,
    );
    expect(mockTransactionClient.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-123" },
      data: {
        firstLeadEventId: "lead-event-123",
        lastLeadEventId: "lead-event-123",
        originalSource: SourcePlatform.META_ADS,
        lastSource: SourcePlatform.META_ADS,
      },
    });
    expect(dealsService.createOrTouchOpenDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId,
        contactId: "contact-123",
        pipelineId: "pipeline-123",
        pipelineStageId: "stage-123",
        leadEventId: "lead-event-123",
        ownerId: userId,
        createdById: userId,
        sourcePlatform: SourcePlatform.META_ADS,
        sourceChannel: SourceChannel.PAID_SOCIAL,
        campaignName: "Curso X - Maio",
      }),
      mockTransactionClient,
    );
    expect(timelineService.createEvent).toHaveBeenCalledWith(
      {
        workspaceId,
        contactId: "contact-123",
        dealId: "deal-123",
        actorType: "user",
        actorUserId: userId,
        eventType: "deal.created",
        title: "Lead criado manualmente",
        description: "Lead interessado",
        metadata: {
          sourcePlatform: SourcePlatform.META_ADS,
          sourceChannel: SourceChannel.PAID_SOCIAL,
          campaignName: "Curso X - Maio",
        },
      },
      mockTransactionClient,
    );
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it("should reuse existing open deal on reentry", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.GOOGLE_ADS,
      sourceChannel: SourceChannel.PAID_SEARCH,
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
      firstLeadEventId: "old-event-123",
      lastLeadEventId: null,
      originalSource: SourcePlatform.META_ADS,
      lastSource: SourcePlatform.META_ADS,
    } as unknown as Contact;

    const mockUpdatedContact = {
      ...mockContact,
      lastLeadEventId: "lead-event-123",
      lastSource: SourcePlatform.GOOGLE_ADS,
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
      sourcePlatform: SourcePlatform.GOOGLE_ADS,
      sourceChannel: SourceChannel.PAID_SEARCH,
    } as unknown as LeadEvent;

    const mockDeal = {
      id: "deal-123",
      workspaceId,
      contactId: "contact-123",
      pipelineId: "pipeline-123",
      pipelineStageId: "stage-123",
      title: "Oportunidade existente",
      status: "open",
    } as unknown as Deal;

    const mockTouchpoint = {
      id: "touchpoint-123",
      workspaceId,
      dealId: "deal-123",
      contactId: "contact-123",
      leadEventId: "lead-event-123",
      touchpointType: TouchpointType.REENTRY,
      occurredAt: new Date(),
    } as unknown as DealTouchpoint;

    const mockTimelineEvent = {
      id: "timeline-123",
      workspaceId,
      contactId: "contact-123",
      dealId: "deal-123",
      eventType: "deal.reentry",
      title: "Lead reentrou",
    } as unknown as TimelineEvent;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockUpdatedContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockResolvedValue({
      deal: mockDeal,
      touchpoint: mockTouchpoint,
    });
    vi.spyOn(timelineService, "createEvent").mockResolvedValue(mockTimelineEvent);

    const result = await service.createManualLead(workspaceId, userId, data);

    expect(result.action).toBe("reentry");
    expect(result.contact).toBe(mockUpdatedContact);
    expect(result.contact.originalSource).toBe(SourcePlatform.META_ADS);
    expect(result.contact.lastSource).toBe(SourcePlatform.GOOGLE_ADS);
    expect(result.touchpoint.touchpointType).toBe(TouchpointType.REENTRY);
    expect(mockTransactionClient.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-123" },
      data: {
        lastLeadEventId: "lead-event-123",
        lastSource: SourcePlatform.GOOGLE_ADS,
      },
    });
    expect(dealsService.createOrTouchOpenDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId,
        contactId: "contact-123",
        pipelineId: "pipeline-123",
        pipelineStageId: "stage-123",
        leadEventId: "lead-event-123",
      }),
      mockTransactionClient,
    );
  });

  it("should throw error if required fields are missing", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "",
      phone: "",
      sourcePlatform: SourcePlatform.UNKNOWN,
      sourceChannel: SourceChannel.UNKNOWN,
    };

    await expect(service.createManualLead(workspaceId, userId, data)).rejects.toThrow(
      BadRequestException,
    );
  });

  it("should throw error if new_lead stage is not found", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
    } as unknown as Contact;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    await expect(service.createManualLead(workspaceId, userId, data)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("should save observation in leadEvent conversionData and timeline description", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
      observation: "Observação importante do lead",
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
      firstLeadEventId: null,
      lastLeadEventId: null,
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
      conversionData: { observation: "Observação importante do lead" },
    } as unknown as LeadEvent;

    const mockDeal = {
      id: "deal-123",
      workspaceId,
      contactId: "contact-123",
      pipelineId: "pipeline-123",
      pipelineStageId: "stage-123",
    } as unknown as Deal;

    const mockTouchpoint = {
      id: "touchpoint-123",
      workspaceId,
      dealId: "deal-123",
      contactId: "contact-123",
      leadEventId: "lead-event-123",
      touchpointType: TouchpointType.CREATED_FROM,
    } as unknown as DealTouchpoint;

    const mockTimelineEvent = {
      id: "timeline-123",
      workspaceId,
      contactId: "contact-123",
      dealId: "deal-123",
      eventType: "deal.created",
      title: "Lead criado manualmente",
      description: "Observação importante do lead",
    } as unknown as TimelineEvent;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockResolvedValue({
      deal: mockDeal,
      touchpoint: mockTouchpoint,
    });
    vi.spyOn(timelineService, "createEvent").mockResolvedValue(mockTimelineEvent);

    const result = await service.createManualLead(workspaceId, userId, data);

    expect(result.leadEvent.conversionData).toEqual({
      observation: "Observação importante do lead",
    });
    expect(result.timelineEvent.description).toBe("Observação importante do lead");
  });

  it("should pass transaction client to all services", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
    } as unknown as LeadEvent;

    const mockDeal = {
      id: "deal-123",
      workspaceId,
      contactId: "contact-123",
    } as unknown as Deal;

    const mockTouchpoint = {
      id: "touchpoint-123",
      workspaceId,
      dealId: "deal-123",
      contactId: "contact-123",
      leadEventId: "lead-event-123",
      touchpointType: TouchpointType.CREATED_FROM,
    } as unknown as DealTouchpoint;

    const mockTimelineEvent = {
      id: "timeline-123",
      workspaceId,
      contactId: "contact-123",
      dealId: "deal-123",
    } as unknown as TimelineEvent;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockResolvedValue({
      deal: mockDeal,
      touchpoint: mockTouchpoint,
    });
    vi.spyOn(timelineService, "createEvent").mockResolvedValue(mockTimelineEvent);

    await service.createManualLead(workspaceId, userId, data);

    expect(contactsService.createOrUpdateContact).toHaveBeenCalledWith(
      expect.any(Object),
      mockTransactionClient,
    );
    expect(leadEventsService.createEvent).toHaveBeenCalledWith(
      expect.any(Object),
      mockTransactionClient,
    );
    expect(dealsService.createOrTouchOpenDeal).toHaveBeenCalledWith(
      expect.any(Object),
      mockTransactionClient,
    );
    expect(timelineService.createEvent).toHaveBeenCalledWith(
      expect.any(Object),
      mockTransactionClient,
    );
  });

  it("should rollback when DealsService fails", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
    } as unknown as LeadEvent;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockRejectedValue(
      new Error("DealsService failed"),
    );
    vi.spyOn(timelineService, "createEvent").mockResolvedValue({} as unknown as TimelineEvent);

    await expect(service.createManualLead(workspaceId, userId, data)).rejects.toThrow(
      "DealsService failed",
    );

    // TimelineService should not be called because transaction rolled back
    expect(timelineService.createEvent).not.toHaveBeenCalled();
  });

  it("should propagate error and rollback when TimelineService fails", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
      firstLeadEventId: null,
      lastLeadEventId: null,
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
    } as unknown as LeadEvent;

    const mockDeal = {
      id: "deal-123",
      workspaceId,
      contactId: "contact-123",
      pipelineId: "pipeline-123",
      pipelineStageId: "stage-123",
    } as unknown as Deal;

    const mockTouchpoint = {
      id: "touchpoint-123",
      workspaceId,
      dealId: "deal-123",
      contactId: "contact-123",
      leadEventId: "lead-event-123",
      touchpointType: TouchpointType.CREATED_FROM,
    } as unknown as DealTouchpoint;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockResolvedValue({
      deal: mockDeal,
      touchpoint: mockTouchpoint,
    });
    vi.spyOn(timelineService, "createEvent").mockRejectedValue(new Error("Timeline failed"));

    await expect(service.createManualLead(workspaceId, userId, data)).rejects.toThrow(
      "Timeline failed",
    );

    expect(contactsService.createOrUpdateContact).toHaveBeenCalled();
    expect(leadEventsService.createEvent).toHaveBeenCalled();
    expect(dealsService.createOrTouchOpenDeal).toHaveBeenCalled();
    expect(timelineService.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId,
        contactId: "contact-123",
        dealId: "deal-123",
        eventType: "deal.created",
      }),
      mockTransactionClient,
    );
  });

  it("should use workspaceId from parameter, not from DTO", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
      // Simulate malicious workspaceId in DTO (via cast)
      workspaceId: "malicious-workspace" as unknown as undefined,
    } as CreateManualLeadDto;

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
      firstLeadEventId: null,
      lastLeadEventId: null,
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
    } as unknown as LeadEvent;

    const mockDeal = {
      id: "deal-123",
      workspaceId,
      contactId: "contact-123",
    } as unknown as Deal;

    const mockTouchpoint = {
      id: "touchpoint-123",
      workspaceId,
      dealId: "deal-123",
      contactId: "contact-123",
      leadEventId: "lead-event-123",
      touchpointType: TouchpointType.CREATED_FROM,
    } as unknown as DealTouchpoint;

    const mockTimelineEvent = {
      id: "timeline-123",
      workspaceId,
      contactId: "contact-123",
      dealId: "deal-123",
    } as unknown as TimelineEvent;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValueOnce(mockContact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockResolvedValue({
      deal: mockDeal,
      touchpoint: mockTouchpoint,
    });
    vi.spyOn(timelineService, "createEvent").mockResolvedValue(mockTimelineEvent);

    const result = await service.createManualLead(workspaceId, userId, data);

    // Verify that the correct workspaceId was used (ws-123, not malicious-workspace)
    expect(contactsService.createOrUpdateContact).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: "ws-123" }),
      mockTransactionClient,
    );
    expect(result.contact.workspaceId).toBe("ws-123");
  });

  it("should preserve originalSource when contact already has it", async () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const data: CreateManualLeadDto = {
      name: "João Silva",
      phone: "+5582999999999",
      sourcePlatform: SourcePlatform.GOOGLE_ADS,
      sourceChannel: SourceChannel.PAID_SEARCH,
    };

    const mockPipeline = {
      id: "pipeline-123",
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockNewLeadStage = {
      id: "stage-123",
      workspaceId,
      pipelineId: "pipeline-123",
      key: "new_lead",
      name: "Novo lead",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };

    const mockContact = {
      id: "contact-123",
      workspaceId,
      name: "João Silva",
      phoneE164: "+5582999999999",
      firstLeadEventId: null,
      lastLeadEventId: null,
      originalSource: SourcePlatform.META_ADS, // Already has original source
      lastSource: SourcePlatform.META_ADS,
    } as unknown as Contact;

    const mockLeadEvent = {
      id: "lead-event-123",
      workspaceId,
      contactId: "contact-123",
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
    } as unknown as LeadEvent;

    const mockDeal = {
      id: "deal-123",
      workspaceId,
      contactId: "contact-123",
    } as unknown as Deal;

    const mockTouchpoint = {
      id: "touchpoint-123",
      workspaceId,
      dealId: "deal-123",
      contactId: "contact-123",
      leadEventId: "lead-event-123",
      touchpointType: TouchpointType.CREATED_FROM,
    } as unknown as DealTouchpoint;

    const mockTimelineEvent = {
      id: "timeline-123",
      workspaceId,
      contactId: "contact-123",
      dealId: "deal-123",
    } as unknown as TimelineEvent;

    vi.spyOn(commercialWorkspaceInitializationService, "initializeWorkspace").mockResolvedValue(
      mockPipeline,
    );

    const mockTransactionClient = {
      contact: {
        update: vi.fn().mockResolvedValue({
          ...mockContact,
          firstLeadEventId: "lead-event-123",
          lastLeadEventId: "lead-event-123",
          originalSource: SourcePlatform.META_ADS, // Preserved
          lastSource: SourcePlatform.GOOGLE_ADS, // Updated
        } as unknown as Contact),
      },
      pipelineStage: {
        findFirst: vi.fn().mockResolvedValue(mockNewLeadStage),
      },
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(prisma, "$transaction").mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    vi.spyOn(contactsService, "createOrUpdateContact").mockResolvedValue(mockContact);
    vi.spyOn(leadEventsService, "createEvent").mockResolvedValue(mockLeadEvent);
    vi.spyOn(dealsService, "createOrTouchOpenDeal").mockResolvedValue({
      deal: mockDeal,
      touchpoint: mockTouchpoint,
    });
    vi.spyOn(timelineService, "createEvent").mockResolvedValue(mockTimelineEvent);

    const result = await service.createManualLead(workspaceId, userId, data);

    // Verify that tx.contact.update was called with preserved originalSource
    expect(mockTransactionClient.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-123" },
      data: expect.objectContaining({
        firstLeadEventId: "lead-event-123",
        lastLeadEventId: "lead-event-123",
        originalSource: SourcePlatform.META_ADS,
        lastSource: SourcePlatform.GOOGLE_ADS,
      }),
    });

    // Verify result also has preserved values
    expect(result.contact.originalSource).toBe(SourcePlatform.META_ADS);
    expect(result.contact.lastSource).toBe(SourcePlatform.GOOGLE_ADS);
    expect(result.contact.firstLeadEventId).toBe("lead-event-123");
    expect(result.contact.lastLeadEventId).toBe("lead-event-123");
  });
});
