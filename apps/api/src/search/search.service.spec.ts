import { WorkspaceRole, prisma } from "@linyo/database";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchService } from "./search.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      contact: { findMany: vi.fn() },
      deal: { findMany: vi.fn() },
      conversation: { findMany: vi.fn() },
    },
  };
});

describe("SearchService", () => {
  let service: SearchService;

  beforeEach(async () => {
    service = (await Test.createTestingModule({ providers: [SearchService] }).compile()).get(
      SearchService,
    );
    vi.clearAllMocks();
    vi.mocked(prisma.contact.findMany).mockResolvedValue([]);
    vi.mocked(prisma.deal.findMany).mockResolvedValue([]);
    vi.mocked(prisma.conversation.findMany).mockResolvedValue([]);
  });

  it("scopes every category to workspace and seller visibility", async () => {
    await service.search({
      query: " maria ",
      workspaceId: "ws-1",
      userId: "seller-1",
      role: WorkspaceRole.SELLER,
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: "ws-1",
          deletedAt: null,
          ownerId: "seller-1",
        }),
        take: 5,
      }),
    );
    expect(prisma.deal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: "ws-1",
          deletedAt: null,
          ownerId: "seller-1",
        }),
        take: 5,
      }),
    );
    expect(prisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: "ws-1",
          OR: [{ assigneeId: "seller-1" }, { assigneeId: null }],
          contact: expect.objectContaining({ workspaceId: "ws-1", deletedAt: null }),
        }),
        take: 5,
      }),
    );
    expect(
      (vi.mocked(prisma.contact.findMany).mock.calls[0][0]?.where as { workspaceId: string })
        .workspaceId,
    ).toBe("ws-1");
    expect(
      (vi.mocked(prisma.deal.findMany).mock.calls[0][0]?.where as { workspaceId: string })
        .workspaceId,
    ).toBe("ws-1");
    expect(
      (vi.mocked(prisma.conversation.findMany).mock.calls[0][0]?.where as { workspaceId: string })
        .workspaceId,
    ).toBe("ws-1");
  });

  it("does not apply seller ownership filters for managers", async () => {
    await service.search({
      query: "Maria",
      workspaceId: "ws-2",
      userId: "manager-1",
      role: WorkspaceRole.MANAGER,
    });

    expect(prisma.contact.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ ownerId: expect.anything() }),
      }),
    );
    expect(prisma.deal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ ownerId: expect.anything() }),
      }),
    );
    expect(prisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ OR: expect.anything() }),
      }),
    );
  });
});
