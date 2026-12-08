import {
  Contact,
  IncomingWebhookEvent,
  IncomingWebhookEventStatus,
  IncomingWebhookStatus,
  IngestionMethod,
  LeadEvent,
  SourceChannel,
  SourcePlatform,
  prisma,
} from "@linyo/database";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  IncomingWebhookEventsProcessorService,
  buildBrazilPhoneVariants,
  normalizePhone,
} from "./incoming-webhook-events.processor";

vi.mock("@linyo/database", () => {
  const mockPrisma = {
    incomingWebhookEvent: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    contact: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      findUnique: vi.fn(),
    },
    leadEvent: {
      create: vi.fn(),
    },
    $transaction: vi.fn((cb) => cb(mockPrisma)),
  };

  return {
    prisma: mockPrisma,
    IncomingWebhookStatus: {
      ACTIVE: "ACTIVE",
      INACTIVE: "INACTIVE",
    },
    IncomingWebhookEventStatus: {
      RECEIVED: "RECEIVED",
      QUEUED: "QUEUED",
      PROCESSING: "PROCESSING",
      PROCESSED: "PROCESSED",
      IGNORED: "IGNORED",
      FAILED: "FAILED",
      DUPLICATE: "DUPLICATE",
    },
    IngestionMethod: {
      WEBHOOK: "WEBHOOK",
    },
    SourcePlatform: {
      UNKNOWN: "UNKNOWN",
      OTHER: "OTHER",
      ACTIVE_CAMPAIGN: "ACTIVE_CAMPAIGN",
    },
    SourceChannel: {
      OTHER: "OTHER",
      WEBHOOK: "WEBHOOK",
    },
  };
});

vi.mock("./automation-event-queue", () => ({
  enqueueAutomationEvent: vi.fn().mockResolvedValue(undefined),
}));

describe("Phone Utilities", () => {
  describe("normalizePhone", () => {
    it("should normalize already formatted E.164 phone numbers with +", () => {
      expect(normalizePhone("+5582999999999")).toBe("+5582999999999");
      expect(normalizePhone(" +5582999999999 ")).toBe("+5582999999999");
    });

    it("should prepend + to numbers starting with 55 of length 12 or 13", () => {
      expect(normalizePhone("5582999999999")).toBe("+5582999999999");
      expect(normalizePhone("558288888888")).toBe("+558288888888");
    });

    it("should prepend +55 to numbers of length 10 or 11", () => {
      expect(normalizePhone("82999999999")).toBe("+5582999999999");
      expect(normalizePhone("8288888888")).toBe("+558288888888");
    });

    it("should throw error if phone is empty, missing, or invalid length", () => {
      expect(() => normalizePhone("")).toThrow("Telefone é obrigatório");
      expect(() => normalizePhone("   ")).toThrow("Telefone é obrigatório");
      expect(() => normalizePhone("123")).toThrow("Telefone inválido: comprimento mínimo");
      expect(() => normalizePhone("1234567890123456")).toThrow(
        "Telefone inválido: comprimento máximo",
      );
      expect(() => normalizePhone("99999999")).toThrow("DDD (código de área) é obrigatório");
    });
  });

  describe("buildBrazilPhoneVariants", () => {
    it("should return the list of variants for Brazilian 9-digit mobile phones", () => {
      const variants = buildBrazilPhoneVariants("+5582999999999");
      expect(variants).toContain("+5582999999999");
      expect(variants).toContain("+558299999999"); // 8 digits variant
    });

    it("should return the list of variants for Brazilian 8-digit mobile phones starting with 9", () => {
      const variants = buildBrazilPhoneVariants("+558298888888");
      expect(variants).toContain("+558298888888");
      expect(variants).toContain("+5582998888888"); // 9 digits variant
    });

    it("should return unchanged array for non-Brazilian phones", () => {
      const variants = buildBrazilPhoneVariants("+123456789");
      expect(variants).toEqual(["+123456789"]);
    });
  });
});

describe("IncomingWebhookEventsProcessorService", () => {
  let service: IncomingWebhookEventsProcessorService;

  beforeEach(() => {
    service = new IncomingWebhookEventsProcessorService();
    vi.clearAllMocks();
  });

  const baseEvent = {
    id: "evt-1",
    workspaceId: "ws-1",
    status: IncomingWebhookEventStatus.QUEUED,
    payloadJson: {
      data: {
        name: "João Silva",
        phone: "5582999999999",
        email: "joao@example.com",
      },
    },
    receivedAt: new Date("2026-06-01T12:00:00Z"),
    incomingWebhook: {
      id: "webhook-1",
      workspaceId: "ws-1",
      status: IncomingWebhookStatus.ACTIVE,
      deletedAt: null,
      fieldMappingJson: {
        contact: {
          name: "data.name",
          phone: "data.phone",
          email: "data.email",
        },
        leadEvent: {
          eventType: "form_submitted",
          sourcePlatform: "OTHER",
          sourceChannel: "OTHER",
        },
      },
    },
  };

  it("should return EVENT_NOT_FOUND if the event does not exist", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst).mockResolvedValueOnce(null);

    const result = await service.processJob({ eventId: "evt-missing", workspaceId: "ws-1" });
    expect(result).toBe("EVENT_NOT_FOUND");
    expect(prisma.incomingWebhookEvent.updateMany).not.toHaveBeenCalled();
  });

  it("does not process an event whose webhook belongs to another workspace", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst).mockResolvedValueOnce({
      ...baseEvent,
      incomingWebhook: { ...baseEvent.incomingWebhook, workspaceId: "ws-2" },
    } as unknown as IncomingWebhookEvent);

    await expect(service.processJob({ eventId: "evt-1", workspaceId: "ws-1" })).resolves.toBe(
      "EVENT_NOT_FOUND",
    );
    expect(prisma.incomingWebhookEvent.updateMany).not.toHaveBeenCalled();
  });

  it("should skip processing and return SKIPPED_ALREADY_status if the status is already final", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst).mockResolvedValueOnce({
      ...baseEvent,
      status: IncomingWebhookEventStatus.PROCESSED,
    } as unknown as IncomingWebhookEvent);

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("SKIPPED_ALREADY_PROCESSED");
    expect(prisma.incomingWebhookEvent.updateMany).not.toHaveBeenCalled();
  });

  it("should skip processing if atomic claim fails (count === 0)", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst).mockResolvedValueOnce(
      baseEvent as unknown as IncomingWebhookEvent,
    );
    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 0 });

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("SKIPPED_CLAIM_FAILED");
    expect(prisma.incomingWebhookEvent.updateMany).toHaveBeenCalledWith({
      where: {
        id: "evt-1",
        workspaceId: "ws-1",
        status: { in: [IncomingWebhookEventStatus.RECEIVED, IncomingWebhookEventStatus.QUEUED] },
      },
      data: {
        status: IncomingWebhookEventStatus.PROCESSING,
        attemptCount: { increment: 1 },
      },
    });
  });

  it("should mark as IGNORED with WEBHOOK_INACTIVE if webhook is inactive or deleted", async () => {
    const inactiveEvent = {
      ...baseEvent,
      incomingWebhook: {
        ...baseEvent.incomingWebhook,
        status: IncomingWebhookStatus.INACTIVE,
      },
    };

    vi.mocked(prisma.incomingWebhookEvent.findFirst)
      .mockResolvedValueOnce(inactiveEvent as unknown as IncomingWebhookEvent) // first find
      .mockResolvedValueOnce(inactiveEvent as unknown as IncomingWebhookEvent); // second find after claim

    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 1 });

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("IGNORED_WEBHOOK_INACTIVE");
    expect(prisma.incomingWebhookEvent.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: expect.objectContaining({
        status: IncomingWebhookEventStatus.IGNORED,
        errorCode: "WEBHOOK_INACTIVE",
        errorMessage: "Webhook inativo ou removido.",
        processedAt: expect.any(Date) as unknown as Date,
      }),
    });
  });

  it("should mark as IGNORED with INSUFFICIENT_CONTACT_DATA if phone is missing or path invalid", async () => {
    const missingPhoneEvent = {
      ...baseEvent,
      payloadJson: {
        data: {
          name: "João Silva",
          email: "joao@example.com",
        },
      },
    };

    vi.mocked(prisma.incomingWebhookEvent.findFirst)
      .mockResolvedValueOnce(missingPhoneEvent as unknown as IncomingWebhookEvent)
      .mockResolvedValueOnce(missingPhoneEvent as unknown as IncomingWebhookEvent);

    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 1 });

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("IGNORED_INSUFFICIENT_DATA");
    expect(prisma.incomingWebhookEvent.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: expect.objectContaining({
        status: IncomingWebhookEventStatus.IGNORED,
        errorCode: "INSUFFICIENT_CONTACT_DATA",
        errorMessage: "Payload não possui telefone suficiente para criar contato.",
        processedAt: expect.any(Date) as unknown as Date,
      }),
    });
  });

  it("should handle invalid field mapping mappingJson or parser structures without crashing, marking as IGNORED", async () => {
    const invalidMappingEvent = {
      ...baseEvent,
      incomingWebhook: {
        ...baseEvent.incomingWebhook,
        fieldMappingJson: {
          contact: "not-an-object",
        },
      },
    };

    vi.mocked(prisma.incomingWebhookEvent.findFirst)
      .mockResolvedValueOnce(invalidMappingEvent as unknown as IncomingWebhookEvent)
      .mockResolvedValueOnce(invalidMappingEvent as unknown as IncomingWebhookEvent);

    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 1 });

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("IGNORED_PARSING_FAILED");
    expect(prisma.incomingWebhookEvent.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: expect.objectContaining({
        status: IncomingWebhookEventStatus.IGNORED,
        errorCode: "INSUFFICIENT_CONTACT_DATA",
        processedAt: expect.any(Date) as unknown as Date,
      }),
    });
  });

  it("should process event successfully, create a Contact and a LeadEvent, and update event to PROCESSED", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent);

    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 1 });
    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([]); // no existing contact

    const createdContact = {
      id: "ct-1",
      name: "João Silva",
      phoneE164: "+5582999999999",
      firstLeadEventId: null,
    };
    vi.mocked(prisma.contact.create).mockResolvedValueOnce(createdContact as unknown as Contact);

    const createdLeadEvent = { id: "le-1", contactId: "ct-1" };
    vi.mocked(prisma.leadEvent.create).mockResolvedValueOnce(
      createdLeadEvent as unknown as LeadEvent,
    );

    vi.mocked(prisma.contact.findUnique).mockResolvedValueOnce(
      createdContact as unknown as Contact,
    );
    vi.mocked(prisma.contact.update).mockResolvedValueOnce(createdContact as unknown as Contact);
    vi.mocked(prisma.incomingWebhookEvent.update).mockResolvedValueOnce({
      id: "evt-1",
    } as unknown as IncomingWebhookEvent);

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("PROCESSED_EVENT_evt-1");

    expect(prisma.contact.create).toHaveBeenCalledWith({
      data: {
        workspaceId: "ws-1",
        name: "João Silva",
        phoneE164: "+5582999999999",
        email: "joao@example.com",
        originalSource: "OTHER",
        lastSource: "OTHER",
      },
    });
    expect(
      await import("./automation-event-queue").then((module) => module.enqueueAutomationEvent),
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        eventType: "CONTACT_CREATED",
        contactId: "ct-1",
      }),
    );

    expect(prisma.leadEvent.create).toHaveBeenCalledWith({
      data: {
        workspaceId: "ws-1",
        contactId: "ct-1",
        ingestionMethod: IngestionMethod.WEBHOOK,
        eventType: "form_submitted",
        sourcePlatform: SourcePlatform.OTHER,
        sourceChannel: SourceChannel.OTHER,
        occurredAt: baseEvent.receivedAt,
        rawPayload: baseEvent.payloadJson,
      },
    });

    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "ct-1" },
      data: {
        lastLeadEvent: { connect: { id: "le-1" } },
        firstLeadEvent: { connect: { id: "le-1" } },
      },
    });

    expect(prisma.incomingWebhookEvent.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: {
        status: IncomingWebhookEventStatus.PROCESSED,
        processedAt: expect.any(Date) as unknown as Date,
        contactId: "ct-1",
        leadEventId: "le-1",
      },
    });
  });

  it("should process event, update existing Contact preserving filled fields, create LeadEvent, and update event to PROCESSED", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent);

    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 1 });

    const existingContact = {
      id: "ct-existing",
      workspaceId: "ws-1",
      name: "João S.",
      phoneE164: "+5582999999999",
      email: null, // empty email to be filled
      originalSource: "ACTIVE_CAMPAIGN", // should be preserved
      lastSource: "ACTIVE_CAMPAIGN",
      firstLeadEventId: "le-old",
    };

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([
      existingContact as unknown as Contact,
    ]);

    const createdLeadEvent = { id: "le-2", contactId: "ct-existing" };
    vi.mocked(prisma.leadEvent.create).mockResolvedValueOnce(
      createdLeadEvent as unknown as LeadEvent,
    );

    vi.mocked(prisma.contact.findUnique).mockResolvedValueOnce(
      existingContact as unknown as Contact,
    );
    vi.mocked(prisma.contact.update).mockResolvedValueOnce(existingContact as unknown as Contact);
    vi.mocked(prisma.incomingWebhookEvent.update).mockResolvedValueOnce({
      id: "evt-1",
    } as unknown as IncomingWebhookEvent);

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("PROCESSED_EVENT_evt-1");

    expect(prisma.contact.create).not.toHaveBeenCalled();
    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "ct-existing" },
      data: {
        email: "joao@example.com",
        lastSource: "OTHER",
      },
    });

    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "ct-existing" },
      data: {
        lastLeadEvent: { connect: { id: "le-2" } },
      },
    });
  });

  it("should deduplicate existing contacts by Brazilian phone variants", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent);

    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 1 });

    // Contact exists with 8 digit variant in DB (+558299999999) while event has 9 digits (+5582999999999)
    const existingContact = {
      id: "ct-variant",
      workspaceId: "ws-1",
      name: "João Silva Variant",
      phoneE164: "+558299999999",
      email: "joao@example.com",
      firstLeadEventId: "le-old",
    };

    vi.mocked(prisma.contact.findMany).mockResolvedValueOnce([
      existingContact as unknown as Contact,
    ]);
    vi.mocked(prisma.leadEvent.create).mockResolvedValueOnce({
      id: "le-3",
    } as unknown as LeadEvent);
    vi.mocked(prisma.contact.findUnique).mockResolvedValueOnce(
      existingContact as unknown as Contact,
    );
    vi.mocked(prisma.contact.update).mockResolvedValueOnce(existingContact as unknown as Contact);
    vi.mocked(prisma.incomingWebhookEvent.update).mockResolvedValueOnce({
      id: "evt-1",
    } as unknown as IncomingWebhookEvent);

    await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });

    expect(prisma.contact.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-1",
        phoneE164: { in: ["+5582999999999", "+558299999999"] },
        deletedAt: null,
      },
    });

    expect(prisma.contact.create).not.toHaveBeenCalled();
    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "ct-variant" },
      data: {
        lastLeadEvent: { connect: { id: "le-3" } },
      },
    });
  });

  it("should mark event as FAILED with PROCESSING_FAILED if transaction or any technical error is thrown", async () => {
    vi.mocked(prisma.incomingWebhookEvent.findFirst)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent)
      .mockResolvedValueOnce(baseEvent as unknown as IncomingWebhookEvent);

    vi.mocked(prisma.incomingWebhookEvent.updateMany).mockResolvedValueOnce({ count: 1 });
    vi.mocked(prisma.contact.findMany).mockRejectedValueOnce(
      new Error("Database connection timeout"),
    );

    const result = await service.processJob({ eventId: "evt-1", workspaceId: "ws-1" });
    expect(result).toBe("FAILED_PROCESSING_evt-1");

    expect(prisma.incomingWebhookEvent.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: expect.objectContaining({
        status: IncomingWebhookEventStatus.FAILED,
        errorCode: "PROCESSING_FAILED",
        errorMessage: "Database connection timeout",
        processedAt: expect.any(Date) as unknown as Date,
      }),
    });
  });
});
