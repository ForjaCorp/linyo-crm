import { prisma } from "@linyo/database";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardService } from "./dashboard.service";

vi.mock("@linyo/database", () => ({
  prisma: {
    pipeline: { findFirst: vi.fn() },
    leadEvent: { count: vi.fn(), groupBy: vi.fn() },
    deal: { groupBy: vi.fn() },
    pipelineStage: { findMany: vi.fn() },
    lostReason: { findMany: vi.fn() },
    message: { groupBy: vi.fn() },
    $queryRaw: vi.fn(),
  },
}));

describe("DashboardService", () => {
  const service = new DashboardService();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.pipeline.findFirst).mockResolvedValue({ id: "pipeline-1" } as never);
    vi.mocked(prisma.leadEvent.count).mockResolvedValue(4);
    vi.mocked(prisma.deal.groupBy)
      .mockResolvedValueOnce([
        { status: "WON", _count: { _all: 2 }, _sum: { value: 350 } },
        { status: "LOST", _count: { _all: 1 }, _sum: { value: 100 } },
      ] as never)
      .mockResolvedValueOnce([{ lostReasonId: "reason-1", _count: { _all: 1 } }] as never);
    vi.mocked(prisma.pipelineStage.findMany).mockResolvedValue([
      { id: "stage-1", name: "Qualificação", deals: [{ id: "deal-1" }, { id: "deal-2" }] },
    ] as never);
    vi.mocked(prisma.leadEvent.groupBy).mockResolvedValue([
      { sourcePlatform: "META_ADS", _count: { _all: 3 } },
    ] as never);
    vi.mocked(prisma.lostReason.findMany).mockResolvedValue([
      { id: "reason-1", name: "Preço" },
    ] as never);
    vi.mocked(prisma.message.groupBy).mockResolvedValue([
      { direction: "INBOUND", _count: { _all: 5 } },
      { direction: "OUTBOUND", _count: { _all: 3 } },
    ] as never);
    vi.mocked(prisma.$queryRaw)
      .mockResolvedValueOnce([{ period: "2026-11-01", count: 2 }])
      .mockResolvedValueOnce([{ averageFirstResponseMinutes: 12 }]);
  });

  it("returns period metrics and scopes every aggregate to the active workspace", async () => {
    const from = new Date("2026-11-01T00:00:00.000Z");
    const to = new Date("2026-12-01T00:00:00.000Z");
    const result = await service.getReports({
      workspaceId: "workspace-a",
      from,
      to,
      timeZone: "America/Fortaleza",
    });

    expect(result).toMatchObject({
      leads: 4,
      leadTrendGranularity: "day",
      leadTrend: [{ period: "2026-11-01", count: 2 }],
      whatsapp: { received: 5, sent: 3, averageFirstResponseMinutes: 12 },
      openDeals: 2,
      wonCount: 2,
      lostCount: 1,
      conversionRate: 2 / 3,
      wonValue: 350,
      lostValue: 100,
      lossReasons: [{ name: "Preço", count: 1 }],
      sources: [{ name: "META_ADS", count: 3 }],
    });
    expect(prisma.leadEvent.count).toHaveBeenCalledWith({
      where: { workspaceId: "workspace-a", occurredAt: { gte: from, lt: to } },
    });
    expect(prisma.deal.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ workspaceId: "workspace-a" }) }),
    );
    expect(prisma.deal.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: "workspace-a",
          status: "LOST",
          lostAt: { gte: from, lt: to },
        }),
      }),
    );
    expect(prisma.pipelineStage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId: "workspace-a", pipelineId: "pipeline-1", deletedAt: null },
      }),
    );
    expect(prisma.lostReason.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ workspaceId: "workspace-a" }) }),
    );
    expect(prisma.leadEvent.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId: "workspace-a", occurredAt: { gte: from, lt: to } },
      }),
    );
    expect(prisma.message.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: "workspace-a",
          occurredAt: { gte: from, lt: to },
        }),
      }),
    );
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it("returns zeroed report values when the workspace has no pipeline or outcomes", async () => {
    vi.mocked(prisma.pipeline.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.leadEvent.count).mockResolvedValueOnce(0);
    vi.mocked(prisma.deal.groupBy).mockReset().mockResolvedValue([]);
    vi.mocked(prisma.leadEvent.groupBy).mockResolvedValueOnce([]);
    vi.mocked(prisma.message.groupBy).mockResolvedValueOnce([]);
    vi.mocked(prisma.$queryRaw).mockReset().mockResolvedValue([]);

    const result = await service.getReports({
      workspaceId: "workspace-empty",
      from: new Date("2026-11-01T00:00:00.000Z"),
      to: new Date("2026-12-01T00:00:00.000Z"),
      timeZone: "UTC",
    });

    expect(result).toMatchObject({
      leads: 0,
      leadTrend: [],
      whatsapp: { received: 0, sent: 0, averageFirstResponseMinutes: null },
      openDeals: 0,
      wonCount: 0,
      lostCount: 0,
      conversionRate: 0,
      wonValue: 0,
      lostValue: 0,
      stages: [],
      lossReasons: [],
      sources: [],
    });
    expect(prisma.pipelineStage.findMany).not.toHaveBeenCalled();
    expect(prisma.lostReason.findMany).not.toHaveBeenCalled();
  });
});
