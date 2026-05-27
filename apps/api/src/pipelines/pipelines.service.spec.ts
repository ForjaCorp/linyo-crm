import { Deal, PipelineStage, WorkspaceRole, prisma } from "@linyo/database";
import { Test, TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";
import { PipelinesService } from "./pipelines.service";

vi.mock("@linyo/database", () => ({
  prisma: {
    pipelineStage: {
      findMany: vi.fn(),
    },
    deal: {
      findMany: vi.fn(),
    },
  },
  WorkspaceRole: {
    ADMIN: "ADMIN",
    MANAGER: "MANAGER",
    SELLER: "SELLER",
  },
}));

describe("PipelinesService", () => {
  let service: PipelinesService;
  let initService: CommercialWorkspaceInitializationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PipelinesService,
        {
          provide: CommercialWorkspaceInitializationService,
          useValue: {
            initializeWorkspace: vi.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<PipelinesService>(PipelinesService);
    initService = module.get<CommercialWorkspaceInitializationService>(
      CommercialWorkspaceInitializationService,
    );
    vi.clearAllMocks();
  });

  it("should get board with deals for ADMIN", async () => {
    const mockPipeline = { id: "pipeline-1", name: "Default" };
    vi.mocked(initService.initializeWorkspace).mockResolvedValue(
      mockPipeline as unknown as Awaited<
        ReturnType<CommercialWorkspaceInitializationService["initializeWorkspace"]>
      >,
    );

    const mockStages = [
      { id: "stage-1", name: "Stage 1" },
      { id: "stage-2", name: "Stage 2" },
    ];
    vi.mocked(prisma.pipelineStage.findMany).mockResolvedValue(
      mockStages as unknown as PipelineStage[],
    );

    const mockDeals = [
      { id: "deal-1", pipelineStageId: "stage-1", ownerId: "user-1", contact: {} },
      { id: "deal-2", pipelineStageId: "stage-2", ownerId: "user-2", contact: {} },
    ];
    vi.mocked(prisma.deal.findMany).mockResolvedValue(mockDeals as unknown as Deal[]);

    const result = await service.getDefaultBoard({
      workspaceId: "ws-1",
      userId: "user-1",
      role: WorkspaceRole.ADMIN,
    });

    expect(initService.initializeWorkspace).toHaveBeenCalledWith("ws-1");
    expect(prisma.deal.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-1",
        pipelineId: "pipeline-1",
        deletedAt: null,
      },
      include: expect.any(Object),
      orderBy: { updatedAt: "desc" },
    });

    expect(result.pipeline).toBe(mockPipeline);
    expect(result.stages).toHaveLength(2);
    expect(result.stages[0].deals).toHaveLength(1);
    expect(result.stages[0].deals[0].id).toBe("deal-1");
  });

  it("should filter deals for SELLER", async () => {
    const mockPipeline = { id: "pipeline-1" };
    vi.mocked(initService.initializeWorkspace).mockResolvedValue(
      mockPipeline as unknown as Awaited<
        ReturnType<CommercialWorkspaceInitializationService["initializeWorkspace"]>
      >,
    );
    vi.mocked(prisma.pipelineStage.findMany).mockResolvedValue([] as unknown as PipelineStage[]);
    vi.mocked(prisma.deal.findMany).mockResolvedValue([] as unknown as Deal[]);

    await service.getDefaultBoard({
      workspaceId: "ws-1",
      userId: "user-1",
      role: WorkspaceRole.SELLER,
    });

    expect(prisma.deal.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-1",
        pipelineId: "pipeline-1",
        deletedAt: null,
        ownerId: "user-1",
      },
      include: expect.any(Object),
      orderBy: { updatedAt: "desc" },
    });
  });
});
