import { LostReason, prisma } from "@linyo/database";
import { Test, TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LostReasonsService } from "./lost-reasons.service";

vi.mock("@linyo/database", () => ({
  prisma: {
    lostReason: {
      findMany: vi.fn(),
    },
  },
}));

describe("LostReasonsService", () => {
  let service: LostReasonsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LostReasonsService],
    }).compile();

    service = module.get<LostReasonsService>(LostReasonsService);
    vi.clearAllMocks();
  });

  it("should return active lost reasons for a workspace", async () => {
    const mockReasons = [{ id: "1", name: "Reason 1" }];
    vi.mocked(prisma.lostReason.findMany).mockResolvedValue(mockReasons as unknown as LostReason[]);

    const result = await service.getActiveLostReasons({ workspaceId: "ws-1" });

    expect(prisma.lostReason.findMany).toHaveBeenCalledWith({
      where: {
        workspaceId: "ws-1",
        isActive: true,
      },
      orderBy: {
        position: "asc",
      },
    });
    expect(result).toBe(mockReasons);
  });
});
