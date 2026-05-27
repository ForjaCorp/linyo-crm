import { WorkspaceRole } from "@linyo/database";
import { Test, TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PipelinesController } from "./pipelines.controller";
import { BoardResult, PipelinesService } from "./pipelines.service";

describe("PipelinesController", () => {
  let controller: PipelinesController;
  let service: PipelinesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PipelinesController],
      providers: [
        {
          provide: PipelinesService,
          useValue: {
            getDefaultBoard: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<PipelinesController>(PipelinesController);
    service = module.get<PipelinesService>(PipelinesService);
  });

  it("should call service.getDefaultBoard with correct params", async () => {
    const workspace = {
      id: "workspace-id",
      name: "Workspace",
      slug: "ws",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      planName: null,
      trialEndsAt: null,
      deletedAt: null,
    };
    const user = {
      id: "user-id",
      email: "test@example.com",
      name: "Test User",
      supabaseUserId: "supabase-id",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      avatarUrl: null,
    };
    const req = {
      membership: { role: WorkspaceRole.SELLER },
    } as unknown as Parameters<typeof controller.getDefaultBoard>[2];

    const mockResult = { pipeline: {}, stages: [] } as unknown as BoardResult;
    vi.spyOn(service, "getDefaultBoard").mockResolvedValue(mockResult);

    const result = await controller.getDefaultBoard(workspace, user, req);

    expect(service.getDefaultBoard).toHaveBeenCalledWith({
      workspaceId: "workspace-id",
      userId: "user-id",
      role: WorkspaceRole.SELLER,
    });
    expect(result).toBe(mockResult);
  });
});
