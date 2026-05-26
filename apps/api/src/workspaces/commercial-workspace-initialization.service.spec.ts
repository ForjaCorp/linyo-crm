import { LostReason, PipelineStage, StageType, prisma } from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommercialWorkspaceInitializationService } from "./commercial-workspace-initialization.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      pipeline: {
        findFirst: vi.fn(),
        create: vi.fn(),
      },
      pipelineStage: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      lostReason: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    },
  };
});

describe("CommercialWorkspaceInitializationService", () => {
  let service: CommercialWorkspaceInitializationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CommercialWorkspaceInitializationService],
    }).compile();

    service = module.get<CommercialWorkspaceInitializationService>(
      CommercialWorkspaceInitializationService,
    );
    vi.clearAllMocks();
  });

  it("should create default pipeline, standard stages, and lost reasons when none exist", async () => {
    const workspaceId = "ws-uuid-123";
    const pipelineId = "pipe-uuid-456";

    // Mock pipeline search to return null (pipeline doesn't exist)
    vi.mocked(prisma.pipeline.findFirst).mockResolvedValueOnce(null);

    // Mock pipeline creation
    vi.mocked(prisma.pipeline.create).mockResolvedValueOnce({
      id: pipelineId,
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });

    // Mock stage search to return null (none exist)
    vi.mocked(prisma.pipelineStage.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.pipelineStage.create).mockResolvedValue({} as unknown as PipelineStage);

    // Mock lost reason search to return null (none exist)
    vi.mocked(prisma.lostReason.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.lostReason.create).mockResolvedValue({} as unknown as LostReason);

    const result = await service.initializeWorkspace(workspaceId);

    expect(prisma.pipeline.findFirst).toHaveBeenCalledWith({
      where: {
        workspaceId,
        isDefault: true,
        deletedAt: null,
      },
    });

    expect(prisma.pipeline.create).toHaveBeenCalledWith({
      data: {
        workspaceId,
        name: "Funil Principal",
        isDefault: true,
      },
    });

    // Verify 6 standard stages were created
    expect(prisma.pipelineStage.create).toHaveBeenCalledTimes(6);

    // Verify 7 standard lost reasons were created
    expect(prisma.lostReason.create).toHaveBeenCalledTimes(7);

    expect(result.id).toBe(pipelineId);
  });

  it("should not create a new pipeline if a default one already exists, but should verify/update stages and lost reasons", async () => {
    const workspaceId = "ws-uuid-123";
    const pipelineId = "pipe-uuid-already-exists";

    // Mock pipeline search to return the existing default pipeline
    vi.mocked(prisma.pipeline.findFirst).mockResolvedValueOnce({
      id: pipelineId,
      workspaceId,
      name: "Funil Principal",
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });

    // Mock stage search to return existing stage to test updates
    vi.mocked(prisma.pipelineStage.findUnique).mockResolvedValue({
      id: "stage-uuid",
      workspaceId,
      pipelineId,
      key: "new_lead",
      name: "Old Name",
      position: 0,
      stageType: StageType.OPEN,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });
    vi.mocked(prisma.pipelineStage.update).mockResolvedValue({} as unknown as PipelineStage);

    // Mock lost reasons search to return existing reason to test updates
    vi.mocked(prisma.lostReason.findUnique).mockResolvedValue({
      id: "reason-uuid",
      workspaceId,
      key: "price",
      name: "Old Price Name",
      position: 1,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(prisma.lostReason.update).mockResolvedValue({} as unknown as LostReason);

    const result = await service.initializeWorkspace(workspaceId);

    // Should not call create since it already exists
    expect(prisma.pipeline.create).not.toHaveBeenCalled();

    // Should call updates instead of creates
    expect(prisma.pipelineStage.update).toHaveBeenCalledTimes(6);
    expect(prisma.lostReason.update).toHaveBeenCalledTimes(7);

    expect(result.id).toBe(pipelineId);
  });
});
