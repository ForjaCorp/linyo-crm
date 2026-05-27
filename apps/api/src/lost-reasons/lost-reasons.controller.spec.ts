import { LostReason, WorkspaceRole } from "@linyo/database";
import { Test, TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LostReasonsController } from "./lost-reasons.controller";
import { LostReasonsService } from "./lost-reasons.service";

describe("LostReasonsController", () => {
  let controller: LostReasonsController;
  let service: LostReasonsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LostReasonsController],
      providers: [
        {
          provide: LostReasonsService,
          useValue: {
            getActiveLostReasons: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<LostReasonsController>(LostReasonsController);
    service = module.get<LostReasonsService>(LostReasonsService);
  });

  it("should call service.getActiveLostReasons with correct params", async () => {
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

    const mockResult = [] as unknown as LostReason[];
    vi.spyOn(service, "getActiveLostReasons").mockResolvedValue(mockResult);

    const result = await controller.getLostReasons(workspace);

    expect(service.getActiveLostReasons).toHaveBeenCalledWith({
      workspaceId: "workspace-id",
    });
    expect(result).toBe(mockResult);
  });
});
