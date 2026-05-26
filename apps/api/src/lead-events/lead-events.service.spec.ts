import {
  IngestionMethod,
  LeadEvent,
  Prisma,
  SourceChannel,
  SourcePlatform,
  prisma,
} from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LeadEventsService } from "./lead-events.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      leadEvent: {
        create: vi.fn(),
      },
    },
  };
});

describe("LeadEventsService", () => {
  let service: LeadEventsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LeadEventsService],
    }).compile();

    service = module.get<LeadEventsService>(LeadEventsService);
    vi.clearAllMocks();
  });

  it("should create a manual lead event with required fields", async () => {
    const workspaceId = "ws-1";
    const contactId = "contact-1";

    vi.mocked(prisma.leadEvent.create).mockResolvedValueOnce({
      id: "event-1",
      workspaceId,
      contactId,
      dealId: null,
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
      sourcePlatform: SourcePlatform.UNKNOWN,
      sourceChannel: SourceChannel.UNKNOWN,
      occurredAt: new Date(),
      createdAt: new Date(),
    } as unknown as LeadEvent);

    const result = await service.createEvent({
      workspaceId,
      contactId,
      ingestionMethod: IngestionMethod.MANUAL,
      eventType: "manual_created",
    });

    expect(prisma.leadEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId,
        contactId,
        ingestionMethod: IngestionMethod.MANUAL,
        eventType: "manual_created",
        sourcePlatform: SourcePlatform.UNKNOWN,
        sourceChannel: SourceChannel.UNKNOWN,
      }),
    });
    expect(result.id).toBe("event-1");
  });

  it("should save UTMs and raw conversion data", async () => {
    const workspaceId = "ws-1";
    const contactId = "contact-1";
    const conversionData = { notes: "Lead interessado em Curso X" };
    const rawPayload = { form_id: "abc123", lead_gen_id: "xyz" };

    vi.mocked(prisma.leadEvent.create).mockResolvedValueOnce({
      id: "event-2",
      workspaceId,
      contactId,
      ingestionMethod: IngestionMethod.WEBHOOK,
      eventType: "webhook_received",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
      utmSource: "facebook",
      utmMedium: "cpc",
      utmCampaign: "curso-x-maio",
      campaignName: "Curso X - Maio",
      conversionData,
      rawPayload,
      occurredAt: new Date(),
      createdAt: new Date(),
    } as unknown as LeadEvent);

    const result = await service.createEvent({
      workspaceId,
      contactId,
      ingestionMethod: IngestionMethod.WEBHOOK,
      eventType: "webhook_received",
      sourcePlatform: SourcePlatform.META_ADS,
      sourceChannel: SourceChannel.PAID_SOCIAL,
      utmSource: "facebook",
      utmMedium: "cpc",
      utmCampaign: "curso-x-maio",
      campaignName: "Curso X - Maio",
      conversionData,
      rawPayload,
    });

    expect(prisma.leadEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        utmSource: "facebook",
        utmMedium: "cpc",
        utmCampaign: "curso-x-maio",
        campaignName: "Curso X - Maio",
        conversionData,
        rawPayload,
        sourcePlatform: SourcePlatform.META_ADS,
        sourceChannel: SourceChannel.PAID_SOCIAL,
      }),
    });
    expect(result.id).toBe("event-2");
  });

  it("should preserve sourcePlatformRaw and sourceChannelRaw when provided", async () => {
    const workspaceId = "ws-1";
    const contactId = "contact-1";

    vi.mocked(prisma.leadEvent.create).mockResolvedValueOnce({
      id: "event-3",
      workspaceId,
      contactId,
      ingestionMethod: IngestionMethod.WEBHOOK,
      eventType: "webhook_received",
      sourcePlatform: SourcePlatform.OTHER,
      sourceChannel: SourceChannel.OTHER,
      sourcePlatformRaw: "tiktok_ads",
      sourceChannelRaw: "paid_video",
      occurredAt: new Date(),
      createdAt: new Date(),
    } as unknown as LeadEvent);

    const result = await service.createEvent({
      workspaceId,
      contactId,
      ingestionMethod: IngestionMethod.WEBHOOK,
      eventType: "webhook_received",
      sourcePlatform: SourcePlatform.OTHER,
      sourceChannel: SourceChannel.OTHER,
      sourcePlatformRaw: "tiktok_ads",
      sourceChannelRaw: "paid_video",
    });

    expect(prisma.leadEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        sourcePlatform: SourcePlatform.OTHER,
        sourceChannel: SourceChannel.OTHER,
        sourcePlatformRaw: "tiktok_ads",
        sourceChannelRaw: "paid_video",
      }),
    });
    expect(result.id).toBe("event-3");
  });

  it("should throw BadRequestException when workspaceId is missing", async () => {
    await expect(
      service.createEvent({
        workspaceId: "",
        contactId: "contact-1",
        ingestionMethod: IngestionMethod.MANUAL,
        eventType: "manual_created",
      }),
    ).rejects.toThrow("O workspace_id é obrigatório");

    expect(prisma.leadEvent.create).not.toHaveBeenCalled();
  });

  it("should throw BadRequestException when contactId is missing", async () => {
    await expect(
      service.createEvent({
        workspaceId: "ws-1",
        contactId: "",
        ingestionMethod: IngestionMethod.MANUAL,
        eventType: "manual_created",
      }),
    ).rejects.toThrow("O contact_id é obrigatório");

    expect(prisma.leadEvent.create).not.toHaveBeenCalled();
  });

  it("should use provided transaction client instead of global prisma", async () => {
    const workspaceId = "ws-1";
    const contactId = "contact-1";

    const mockTx = {
      leadEvent: {
        create: vi.fn().mockResolvedValueOnce({
          id: "event-tx",
          workspaceId,
          contactId,
          ingestionMethod: IngestionMethod.MANUAL,
          eventType: "manual_created",
          sourcePlatform: SourcePlatform.UNKNOWN,
          sourceChannel: SourceChannel.UNKNOWN,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as LeadEvent),
      },
    } as unknown as Prisma.TransactionClient;

    const result = await service.createEvent(
      {
        workspaceId,
        contactId,
        ingestionMethod: IngestionMethod.MANUAL,
        eventType: "manual_created",
      },
      mockTx,
    );

    expect(mockTx.leadEvent.create).toHaveBeenCalled();
    // Global prisma should NOT have been called
    expect(prisma.leadEvent.create).not.toHaveBeenCalled();
    expect(result.id).toBe("event-tx");
  });
});
