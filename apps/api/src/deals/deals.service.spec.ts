import { Deal, DealStatus, DealTouchpoint, Prisma, TouchpointType, prisma } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DealsService } from "./deals.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      deal: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      dealTouchpoint: {
        create: vi.fn(),
      },
      $transaction: vi.fn(),
    },
  };
});

describe("DealsService", () => {
  let service: DealsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DealsService],
    }).compile();

    service = module.get<DealsService>(DealsService);
    vi.clearAllMocks();
  });

  it("should create a new deal when no open deal exists", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(null),
        create: vi.fn().mockResolvedValueOnce({
          id: "deal-uuid",
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: "Nova oportunidade",
          status: DealStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.CREATED_FROM,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    const result = await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(mockTransactionClient.deal.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId,
        contactId,
        pipelineId,
        status: DealStatus.OPEN,
        deletedAt: null,
      },
    });

    expect(mockTransactionClient.deal.create).toHaveBeenCalled();
    expect(mockTransactionClient.dealTouchpoint.create).toHaveBeenCalledWith({
      data: {
        workspaceId,
        dealId: "deal-uuid",
        contactId,
        leadEventId,
        touchpointType: TouchpointType.CREATED_FROM,
        occurredAt: expect.any(Date),
      },
    });

    expect(result.deal.id).toBe("deal-uuid");
    expect(result.touchpoint.touchpointType).toBe(TouchpointType.CREATED_FROM);
  });

  it("should create CREATED_FROM touchpoint when creating new deal", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(null),
        create: vi.fn().mockResolvedValueOnce({
          id: "deal-uuid",
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: "Nova oportunidade",
          status: DealStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.CREATED_FROM,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    const result = await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(result.touchpoint.touchpointType).toBe(TouchpointType.CREATED_FROM);
  });

  it("should reuse existing open deal", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const existingDeal = {
      id: "existing-deal-uuid",
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      title: "Oportunidade existente",
      status: DealStatus.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Deal;

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(existingDeal),
        create: vi.fn(),
        update: vi.fn().mockResolvedValueOnce({
          ...existingDeal,
          lastTouchLeadEventId: leadEventId,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "existing-deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.REENTRY,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    const result = await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(mockTransactionClient.deal.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId,
        contactId,
        pipelineId,
        status: DealStatus.OPEN,
        deletedAt: null,
      },
    });

    expect(mockTransactionClient.deal.create).not.toHaveBeenCalled();
    expect(mockTransactionClient.deal.update).toHaveBeenCalledWith({
      where: { id: "existing-deal-uuid" },
      data: {
        lastTouchLeadEventId: leadEventId,
      },
    });

    expect(result.deal.id).toBe("existing-deal-uuid");
  });

  it("should create REENTRY touchpoint on reentry", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const existingDeal = {
      id: "existing-deal-uuid",
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      title: "Oportunidade existente",
      status: DealStatus.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Deal;

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(existingDeal),
        update: vi.fn().mockResolvedValueOnce({
          ...existingDeal,
          lastTouchLeadEventId: leadEventId,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "existing-deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.REENTRY,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    const result = await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(result.touchpoint.touchpointType).toBe(TouchpointType.REENTRY);
  });

  it("should update lastTouchLeadEvent on reentry", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const existingDeal = {
      id: "existing-deal-uuid",
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      title: "Oportunidade existente",
      status: DealStatus.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Deal;

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(existingDeal),
        update: vi.fn().mockResolvedValueOnce({
          ...existingDeal,
          lastTouchLeadEventId: leadEventId,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "existing-deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.REENTRY,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(mockTransactionClient.deal.update).toHaveBeenCalledWith({
      where: { id: "existing-deal-uuid" },
      data: {
        lastTouchLeadEventId: leadEventId,
      },
    });
  });

  it("should preserve createdFromLeadEvent and firstTouchLeadEvent of existing deal", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const existingDeal = {
      id: "existing-deal-uuid",
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      title: "Oportunidade existente",
      status: DealStatus.OPEN,
      createdFromLeadEventId: "original-event-1",
      firstTouchLeadEventId: "original-event-1",
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as unknown as Deal;

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(existingDeal),
        update: vi.fn().mockResolvedValueOnce({
          ...existingDeal,
          lastTouchLeadEventId: leadEventId,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "existing-deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.REENTRY,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    const result = await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(result.deal.createdFromLeadEventId).toBe("original-event-1");
    expect(result.deal.firstTouchLeadEventId).toBe("original-event-1");
    expect(result.deal.lastTouchLeadEventId).toBe(leadEventId);
  });

  it("should allow creating new deal if previous is WON", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    // Previous deal is WON, not OPEN
    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(null),
        create: vi.fn().mockResolvedValueOnce({
          id: "new-deal-uuid",
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: "Nova oportunidade",
          status: DealStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "new-deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.CREATED_FROM,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    const result = await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(mockTransactionClient.deal.create).toHaveBeenCalled();
    expect(result.deal.id).toBe("new-deal-uuid");
  });

  it("should allow creating new deal if previous is LOST", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    // Previous deal is LOST, not OPEN
    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(null),
        create: vi.fn().mockResolvedValueOnce({
          id: "new-deal-uuid",
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: "Nova oportunidade",
          status: DealStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "new-deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.CREATED_FROM,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    const result = await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(mockTransactionClient.deal.create).toHaveBeenCalled();
    expect(result.deal.id).toBe("new-deal-uuid");
  });

  it("should require workspaceId", async () => {
    await expect(
      service.createOrTouchOpenDeal({
        workspaceId: "",
        contactId: "contact-123",
        pipelineId: "pipeline-123",
        pipelineStageId: "stage-123",
        leadEventId: "event-123",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("should require contactId", async () => {
    await expect(
      service.createOrTouchOpenDeal({
        workspaceId: "ws-123",
        contactId: "",
        pipelineId: "pipeline-123",
        pipelineStageId: "stage-123",
        leadEventId: "event-123",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("should require pipelineId", async () => {
    await expect(
      service.createOrTouchOpenDeal({
        workspaceId: "ws-123",
        contactId: "contact-123",
        pipelineId: "",
        pipelineStageId: "stage-123",
        leadEventId: "event-123",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("should require pipelineStageId", async () => {
    await expect(
      service.createOrTouchOpenDeal({
        workspaceId: "ws-123",
        contactId: "contact-123",
        pipelineId: "pipeline-123",
        pipelineStageId: "",
        leadEventId: "event-123",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("should require leadEventId", async () => {
    await expect(
      service.createOrTouchOpenDeal({
        workspaceId: "ws-123",
        contactId: "contact-123",
        pipelineId: "pipeline-123",
        pipelineStageId: "stage-123",
        leadEventId: "",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("should use tx when provided and not call prisma.$transaction", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const mockTx = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(null),
        create: vi.fn().mockResolvedValueOnce({
          id: "deal-uuid",
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: "Nova oportunidade",
          status: DealStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.CREATED_FROM,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    await service.createOrTouchOpenDeal(
      {
        workspaceId,
        contactId,
        pipelineId,
        pipelineStageId,
        leadEventId,
      },
      mockTx,
    );

    expect(mockTx.deal.findFirst).toHaveBeenCalled();
    expect(mockTx.deal.create).toHaveBeenCalled();
    expect(mockTx.dealTouchpoint.create).toHaveBeenCalled();
    expect(prisma.deal.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("should call prisma.$transaction when tx is not provided", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(null),
        create: vi.fn().mockResolvedValueOnce({
          id: "deal-uuid",
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: "Nova oportunidade",
          status: DealStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockResolvedValueOnce({
          id: "touchpoint-uuid",
          workspaceId,
          dealId: "deal-uuid",
          contactId,
          leadEventId,
          touchpointType: TouchpointType.CREATED_FROM,
          occurredAt: new Date(),
          createdAt: new Date(),
        } as unknown as DealTouchpoint),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    await service.createOrTouchOpenDeal({
      workspaceId,
      contactId,
      pipelineId,
      pipelineStageId,
      leadEventId,
    });

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(mockTransactionClient.deal.findFirst).toHaveBeenCalled();
    expect(mockTransactionClient.deal.create).toHaveBeenCalled();
    expect(mockTransactionClient.dealTouchpoint.create).toHaveBeenCalled();
  });

  it("should rollback transaction if touchpoint creation fails", async () => {
    const workspaceId = "ws-123";
    const contactId = "contact-123";
    const pipelineId = "pipeline-123";
    const pipelineStageId = "stage-123";
    const leadEventId = "event-123";

    const mockTransactionClient = {
      deal: {
        findFirst: vi.fn().mockResolvedValueOnce(null),
        create: vi.fn().mockResolvedValueOnce({
          id: "deal-uuid",
          workspaceId,
          contactId,
          pipelineId,
          pipelineStageId,
          title: "Nova oportunidade",
          status: DealStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        } as unknown as Deal),
      },
      dealTouchpoint: {
        create: vi.fn().mockRejectedValueOnce(new Error("Touchpoint creation failed")),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      return callback(mockTransactionClient);
    });

    await expect(
      service.createOrTouchOpenDeal({
        workspaceId,
        contactId,
        pipelineId,
        pipelineStageId,
        leadEventId,
      }),
    ).rejects.toThrow("Touchpoint creation failed");

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(mockTransactionClient.deal.create).toHaveBeenCalled();
    expect(mockTransactionClient.dealTouchpoint.create).toHaveBeenCalled();
  });
});
