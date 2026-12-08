import {
  Deal,
  DealStatus,
  DealTouchpoint,
  Prisma,
  TouchpointType,
  WorkspaceRole,
  prisma,
} from "@linyo/database";
import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DealsService } from "./deals.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      deal: {
        count: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      dealTouchpoint: {
        create: vi.fn(),
      },
      pipelineStage: {
        findFirst: vi.fn(),
      },
      lostReason: {
        findFirst: vi.fn(),
      },
      timelineEvent: {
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

  it("lists deals scoped by workspace", async () => {
    const deals = [{ id: "deal-1", workspaceId: "ws-123", deletedAt: null }] as unknown as Deal[];

    vi.mocked(prisma.deal.findMany).mockResolvedValueOnce(deals);
    vi.mocked(prisma.deal.count).mockResolvedValueOnce(1);

    const result = await service.listDeals({
      workspaceId: "ws-123",
      userId: "user-1",
      role: WorkspaceRole.MANAGER,
    });

    expect(prisma.deal.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: 0,
      take: 20,
    });
    expect(prisma.deal.count).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
      },
    });
    expect(result.items).toEqual(deals);
  });

  it("filters deals by status, pipeline and contact", async () => {
    vi.mocked(prisma.deal.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.deal.count).mockResolvedValueOnce(0);

    await service.listDeals({
      workspaceId: "ws-123",
      userId: "user-1",
      role: WorkspaceRole.ADMIN,
      status: DealStatus.OPEN,
      pipelineId: "pipeline-1",
      contactId: "contact-1",
      page: 2,
      pageSize: 5,
    });

    expect(prisma.deal.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
        status: DealStatus.OPEN,
        pipelineId: "pipeline-1",
        contactId: "contact-1",
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: 5,
      take: 5,
    });
  });

  it("returns 404 when deal detail belongs to another workspace", async () => {
    vi.mocked(prisma.deal.findFirst).mockResolvedValueOnce(null);

    await expect(
      service.getDealById({
        workspaceId: "ws-123",
        userId: "user-1",
        role: WorkspaceRole.MANAGER,
        dealId: "deal-1",
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.deal.findFirst).toHaveBeenCalledWith({
      where: {
        id: "deal-1",
        workspaceId: "ws-123",
        deletedAt: null,
      },
    });
  });

  it("limits seller deal list to owned deals", async () => {
    vi.mocked(prisma.deal.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.deal.count).mockResolvedValueOnce(0);

    await service.listDeals({
      workspaceId: "ws-123",
      userId: "seller-1",
      role: WorkspaceRole.SELLER,
    });

    expect(prisma.deal.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-123",
        deletedAt: null,
        ownerId: "seller-1",
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: 0,
      take: 20,
    });
  });

  it("limits seller deal detail to owned deals", async () => {
    vi.mocked(prisma.deal.findFirst).mockResolvedValueOnce(null);

    await expect(
      service.getDealById({
        workspaceId: "ws-123",
        userId: "seller-1",
        role: WorkspaceRole.SELLER,
        dealId: "deal-1",
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.deal.findFirst).toHaveBeenCalledWith({
      where: {
        id: "deal-1",
        workspaceId: "ws-123",
        deletedAt: null,
        ownerId: "seller-1",
      },
    });
  });

  describe("moveDealStage", () => {
    it("should move deal from OPEN to OPEN and create timeline event", async () => {
      const workspaceId = "ws-123";
      const dealId = "deal-1";
      const pipelineId = "pipe-1";

      const mockDeal = {
        id: dealId,
        workspaceId,
        pipelineId,
        status: DealStatus.OPEN,
        stage: { id: "stage-1", name: "Fase 1" },
      };

      const mockStage = {
        id: "stage-2",
        workspaceId,
        pipelineId,
        stageType: "OPEN",
        name: "Fase 2",
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
          update: vi.fn().mockResolvedValue({ ...mockDeal, pipelineStageId: "stage-2" }),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(mockStage),
        },
        timelineEvent: {
          create: vi.fn().mockResolvedValue({ id: "timeline-event-1" }),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await service.moveDealStage({
        workspaceId,
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
        dealId,
        pipelineStageId: "stage-2",
      });

      expect(mockTransactionClient.deal.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            pipelineStageId: "stage-2",
            status: DealStatus.OPEN,
            wonAt: null,
            lostAt: null,
          }),
        }),
      );

      expect(mockTransactionClient.timelineEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            eventType: "deal.stage_changed",
            metadata: expect.objectContaining({
              fromStageId: "stage-1",
              toStageId: "stage-2",
            }),
          }),
        }),
      );
    });

    it("should move deal from OPEN to WON and create timeline event", async () => {
      const workspaceId = "ws-123";
      const dealId = "deal-1";
      const pipelineId = "pipe-1";

      const mockDeal = {
        id: dealId,
        workspaceId,
        pipelineId,
        status: DealStatus.OPEN,
        stage: { id: "stage-1", name: "Fase 1" },
      };

      const mockStage = {
        id: "stage-won",
        workspaceId,
        pipelineId,
        stageType: "WON",
        name: "Ganho",
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
          update: vi.fn().mockResolvedValue({ ...mockDeal, pipelineStageId: "stage-won" }),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(mockStage),
        },
        timelineEvent: {
          create: vi.fn().mockResolvedValue({ id: "timeline-event-1" }),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await service.moveDealStage({
        workspaceId,
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
        dealId,
        pipelineStageId: "stage-won",
      });

      expect(mockTransactionClient.deal.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            pipelineStageId: "stage-won",
            status: DealStatus.WON,
            wonAt: expect.any(Date),
            lostAt: null,
            lostReasonId: null,
            lostReasonNote: null,
          }),
        }),
      );

      expect(mockTransactionClient.timelineEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            eventType: "deal.won",
          }),
        }),
      );
    });

    it("should require lostReasonId when moving to LOST", async () => {
      const mockDeal = {
        id: "deal-1",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        status: DealStatus.OPEN,
        stage: { id: "stage-1", name: "Fase 1" },
      };

      const mockStage = {
        id: "stage-lost",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        stageType: "LOST",
        name: "Perdido",
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(mockStage),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await expect(
        service.moveDealStage({
          workspaceId: "ws-123",
          userId: "user-1",
          role: WorkspaceRole.ADMIN,
          dealId: "deal-1",
          pipelineStageId: "stage-lost",
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("should validate active lost reason and move to LOST", async () => {
      const workspaceId = "ws-123";
      const mockDeal = {
        id: "deal-1",
        workspaceId,
        pipelineId: "pipe-1",
        status: DealStatus.OPEN,
        stage: { id: "stage-1", name: "Fase 1" },
      };

      const mockStage = {
        id: "stage-lost",
        workspaceId,
        pipelineId: "pipe-1",
        stageType: "LOST",
        name: "Perdido",
      };

      const mockLostReason = {
        id: "reason-1",
        workspaceId,
        isActive: true,
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
          update: vi.fn().mockResolvedValue({ ...mockDeal, pipelineStageId: "stage-lost" }),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(mockStage),
        },
        lostReason: {
          findFirst: vi.fn().mockResolvedValue(mockLostReason),
        },
        timelineEvent: {
          create: vi.fn().mockResolvedValue({ id: "timeline-event-1" }),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await service.moveDealStage({
        workspaceId,
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
        dealId: "deal-1",
        pipelineStageId: "stage-lost",
        lostReasonId: "reason-1",
        lostReasonNote: "   muito caro   ",
      });

      expect(mockTransactionClient.deal.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            pipelineStageId: "stage-lost",
            status: DealStatus.LOST,
            lostAt: expect.any(Date),
            lostReasonId: "reason-1",
            lostReasonNote: "muito caro",
            wonAt: null,
          }),
        }),
      );

      expect(mockTransactionClient.timelineEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            eventType: "deal.lost",
          }),
        }),
      );
    });

    it("should fail if target stage belongs to another pipeline", async () => {
      const mockDeal = {
        id: "deal-1",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        status: DealStatus.OPEN,
        stage: { id: "stage-1", name: "Fase 1" },
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await expect(
        service.moveDealStage({
          workspaceId: "ws-123",
          userId: "user-1",
          role: WorkspaceRole.ADMIN,
          dealId: "deal-1",
          pipelineStageId: "stage-other",
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("should restrict SELLER to their own deals", async () => {
      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await expect(
        service.moveDealStage({
          workspaceId: "ws-123",
          userId: "seller-1",
          role: WorkspaceRole.SELLER,
          dealId: "deal-1",
          pipelineStageId: "stage-2",
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockTransactionClient.deal.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            ownerId: "seller-1",
          }),
        }),
      );
    });

    it("should move deal from WON to OPEN and clear wonAt", async () => {
      const mockDeal = {
        id: "deal-1",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        status: DealStatus.WON,
        wonAt: new Date(),
        stage: { id: "stage-won", name: "Ganho" },
      };

      const mockStage = {
        id: "stage-open",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        stageType: "OPEN",
        name: "Aberto",
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
          update: vi.fn().mockResolvedValue({ ...mockDeal, pipelineStageId: "stage-open" }),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(mockStage),
        },
        timelineEvent: {
          create: vi.fn().mockResolvedValue({ id: "timeline-event-1" }),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await service.moveDealStage({
        workspaceId: "ws-123",
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
        dealId: "deal-1",
        pipelineStageId: "stage-open",
      });

      expect(mockTransactionClient.deal.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: DealStatus.OPEN,
            wonAt: null,
            lostAt: null,
            lostReasonId: null,
            lostReasonNote: null,
          }),
        }),
      );
    });

    it("should move deal from LOST to OPEN and clear lost fields", async () => {
      const mockDeal = {
        id: "deal-1",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        status: DealStatus.LOST,
        lostAt: new Date(),
        lostReasonId: "reason-1",
        lostReasonNote: "nota",
        stage: { id: "stage-lost", name: "Perdido" },
      };

      const mockStage = {
        id: "stage-open",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        stageType: "OPEN",
        name: "Aberto",
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
          update: vi.fn().mockResolvedValue({ ...mockDeal, pipelineStageId: "stage-open" }),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(mockStage),
        },
        timelineEvent: {
          create: vi.fn().mockResolvedValue({ id: "timeline-event-1" }),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await service.moveDealStage({
        workspaceId: "ws-123",
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
        dealId: "deal-1",
        pipelineStageId: "stage-open",
      });

      expect(mockTransactionClient.deal.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: DealStatus.OPEN,
            wonAt: null,
            lostAt: null,
            lostReasonId: null,
            lostReasonNote: null,
          }),
        }),
      );
    });

    it("should rollback if timelineEvent.create fails", async () => {
      const mockDeal = {
        id: "deal-1",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        status: DealStatus.OPEN,
        stage: { id: "stage-1", name: "Aberto" },
      };

      const mockStage = {
        id: "stage-2",
        workspaceId: "ws-123",
        pipelineId: "pipe-1",
        stageType: "OPEN",
        name: "Fase 2",
      };

      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(mockDeal),
          update: vi.fn().mockResolvedValue({ ...mockDeal, pipelineStageId: "stage-2" }),
        },
        pipelineStage: {
          findFirst: vi.fn().mockResolvedValue(mockStage),
        },
        timelineEvent: {
          create: vi.fn().mockRejectedValue(new Error("Timeline error")),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await expect(
        service.moveDealStage({
          workspaceId: "ws-123",
          userId: "user-1",
          role: WorkspaceRole.ADMIN,
          dealId: "deal-1",
          pipelineStageId: "stage-2",
        }),
      ).rejects.toThrow("Timeline error");
    });

    it("should allow ADMIN to move deal without ownerId filter", async () => {
      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await expect(
        service.moveDealStage({
          workspaceId: "ws-123",
          userId: "admin-1",
          role: WorkspaceRole.ADMIN,
          dealId: "deal-1",
          pipelineStageId: "stage-2",
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockTransactionClient.deal.findFirst).toHaveBeenCalledWith({
        where: {
          id: "deal-1",
          workspaceId: "ws-123",
          deletedAt: null,
        },
        include: {
          stage: true,
        },
      });
    });

    it("should allow MANAGER to move deal without ownerId filter", async () => {
      const mockTransactionClient = {
        deal: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      } as unknown as Prisma.TransactionClient;

      vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
        return callback(mockTransactionClient);
      });

      await expect(
        service.moveDealStage({
          workspaceId: "ws-123",
          userId: "manager-1",
          role: WorkspaceRole.MANAGER,
          dealId: "deal-1",
          pipelineStageId: "stage-2",
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockTransactionClient.deal.findFirst).toHaveBeenCalledWith({
        where: {
          id: "deal-1",
          workspaceId: "ws-123",
          deletedAt: null,
        },
        include: {
          stage: true,
        },
      });
    });
  });

  describe("discardDeal", () => {
    const workspaceId = "ws-123";
    const userId = "user-123";
    const dealId = "deal-123";
    const reason = "NOT_OPPORTUNITY" as const;

    const makeOpenDeal = (overrides = {}) =>
      ({
        id: dealId,
        workspaceId,
        contactId: "contact-123",
        status: DealStatus.OPEN,
        lostAt: null,
        lostReasonId: null,
        deletedAt: null,
        ...overrides,
      }) as unknown as Deal;

    const makeTxClient = (dealMock: Deal | null) =>
      ({
        deal: {
          findFirst: vi.fn().mockResolvedValueOnce(dealMock),
          update: vi.fn().mockResolvedValueOnce({
            ...makeOpenDeal(),
            status: DealStatus.DISCARDED,
            discardedAt: new Date(),
            discardReason: reason,
            discardedById: userId,
          }),
        },
        timelineEvent: {
          create: vi.fn().mockResolvedValueOnce({}),
        },
      }) as unknown as Prisma.TransactionClient;

    it("should discard an OPEN deal and create timeline event", async () => {
      const openDeal = makeOpenDeal();
      const tx = makeTxClient(openDeal);

      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx));

      const result = await service.discardDeal({
        workspaceId,
        userId,
        role: WorkspaceRole.MANAGER,
        dealId,
        reason,
      });

      expect(tx.deal.update).toHaveBeenCalledWith({
        where: { id: dealId },
        data: {
          status: DealStatus.DISCARDED,
          discardedAt: expect.any(Date),
          discardReason: reason,
          discardedById: userId,
        },
      });

      expect(tx.timelineEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          workspaceId,
          dealId,
          eventType: "deal.discarded",
          actorType: "user",
          actorUserId: userId,
          metadata: expect.objectContaining({ discardReason: reason }),
        }),
      });

      expect(result.status).toBe(DealStatus.DISCARDED);
    });

    it("should be idempotent when deal is already DISCARDED", async () => {
      const discardedDeal = makeOpenDeal({ status: DealStatus.DISCARDED });
      const tx = makeTxClient(discardedDeal);

      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx));

      const result = await service.discardDeal({
        workspaceId,
        userId,
        role: WorkspaceRole.MANAGER,
        dealId,
        reason,
      });

      expect(tx.deal.update).not.toHaveBeenCalled();
      expect(tx.timelineEvent.create).not.toHaveBeenCalled();
      expect(result.status).toBe(DealStatus.DISCARDED);
    });

    it("should throw ConflictException when deal is WON", async () => {
      const wonDeal = makeOpenDeal({ status: DealStatus.WON });
      const tx = makeTxClient(wonDeal);

      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx));

      await expect(
        service.discardDeal({
          workspaceId,
          userId,
          role: WorkspaceRole.MANAGER,
          dealId,
          reason,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it("should throw ConflictException when deal is LOST", async () => {
      const lostDeal = makeOpenDeal({
        status: DealStatus.LOST,
        lostAt: new Date(),
        lostReasonId: "reason-123",
      });
      const tx = makeTxClient(lostDeal);

      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx));

      await expect(
        service.discardDeal({
          workspaceId,
          userId,
          role: WorkspaceRole.MANAGER,
          dealId,
          reason,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it("should throw NotFoundException when deal is not in workspace (workspace isolation)", async () => {
      const tx = makeTxClient(null); // not found for this workspace

      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx));

      await expect(
        service.discardDeal({
          workspaceId: "ws-other",
          userId,
          role: WorkspaceRole.MANAGER,
          dealId,
          reason,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("should not alter lostAt or lostReasonId when discarding", async () => {
      const openDeal = makeOpenDeal({ lostAt: null, lostReasonId: null });
      const tx = makeTxClient(openDeal);

      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx));

      await service.discardDeal({
        workspaceId,
        userId,
        role: WorkspaceRole.MANAGER,
        dealId,
        reason,
      });

      const updateCall = vi.mocked(tx.deal.update).mock.calls[0]?.[0];
      expect(updateCall?.data).not.toHaveProperty("lostAt");
      expect(updateCall?.data).not.toHaveProperty("lostReasonId");
    });

    it("should create timeline event with correct eventType and discardReason", async () => {
      const openDeal = makeOpenDeal();
      const tx = makeTxClient(openDeal);

      vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx));

      await service.discardDeal({
        workspaceId,
        userId,
        role: WorkspaceRole.MANAGER,
        dealId,
        reason: "SPAM",
      });

      expect(tx.timelineEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          eventType: "deal.discarded",
          metadata: expect.objectContaining({ discardReason: "SPAM" }),
        }),
      });
    });

    it("should require workspaceId", async () => {
      await expect(
        service.discardDeal({
          workspaceId: "",
          userId,
          role: WorkspaceRole.MANAGER,
          dealId,
          reason,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("should require dealId", async () => {
      await expect(
        service.discardDeal({
          workspaceId,
          userId,
          role: WorkspaceRole.MANAGER,
          dealId: "",
          reason,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
