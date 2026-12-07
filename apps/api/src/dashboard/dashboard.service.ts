import { prisma } from "@linyo/database";
import { Injectable } from "@nestjs/common";

export interface GetDashboardReportsParams {
  workspaceId: string;
  from: Date;
  to: Date;
}

@Injectable()
export class DashboardService {
  async getReports({ workspaceId, from, to }: GetDashboardReportsParams) {
    const pipeline = await prisma.pipeline.findFirst({
      where: { workspaceId, isDefault: true, deletedAt: null },
      select: { id: true },
    });

    const [leads, outcomes, stages, lossReasons, sources] = await Promise.all([
      prisma.leadEvent.count({
        where: { workspaceId, occurredAt: { gte: from, lt: to } },
      }),
      prisma.deal.groupBy({
        by: ["status"],
        where: {
          workspaceId,
          deletedAt: null,
          OR: [
            { status: "WON", wonAt: { gte: from, lt: to } },
            { status: "LOST", lostAt: { gte: from, lt: to } },
          ],
        },
        _count: { _all: true },
        _sum: { value: true },
      }),
      pipeline
        ? prisma.pipelineStage.findMany({
            where: { workspaceId, pipelineId: pipeline.id, deletedAt: null },
            orderBy: { position: "asc" },
            select: {
              id: true,
              name: true,
              deals: {
                where: { workspaceId, status: "OPEN", deletedAt: null },
                select: { id: true },
              },
            },
          })
        : Promise.resolve([]),
      prisma.deal.groupBy({
        by: ["lostReasonId"],
        where: {
          workspaceId,
          status: "LOST",
          deletedAt: null,
          lostAt: { gte: from, lt: to },
          lostReasonId: { not: null },
        },
        _count: { _all: true },
      }),
      prisma.leadEvent.groupBy({
        by: ["sourcePlatform"],
        where: { workspaceId, occurredAt: { gte: from, lt: to } },
        _count: { _all: true },
      }),
    ]);

    const reasonIds = lossReasons.flatMap((item) => (item.lostReasonId ? [item.lostReasonId] : []));
    const reasons = reasonIds.length
      ? await prisma.lostReason.findMany({
          where: { workspaceId, id: { in: reasonIds } },
          select: { id: true, name: true },
        })
      : [];
    const reasonNames = new Map(reasons.map((reason) => [reason.id, reason.name]));
    const won = outcomes.find((item) => item.status === "WON");
    const lost = outcomes.find((item) => item.status === "LOST");
    const wonCount = won?._count._all ?? 0;
    const lostCount = lost?._count._all ?? 0;

    return {
      leads,
      openDeals: stages.reduce((total, stage) => total + stage.deals.length, 0),
      wonCount,
      lostCount,
      conversionRate: wonCount + lostCount === 0 ? 0 : wonCount / (wonCount + lostCount),
      wonValue: Number(won?._sum.value ?? 0),
      lostValue: Number(lost?._sum.value ?? 0),
      stages: stages.map(({ id, name, deals: stageDeals }) => ({
        id,
        name,
        count: stageDeals.length,
      })),
      lossReasons: lossReasons.map((item) => ({
        id: item.lostReasonId,
        name: item.lostReasonId
          ? (reasonNames.get(item.lostReasonId) ?? "Motivo removido")
          : "Sem motivo",
        count: item._count._all,
      })),
      sources: sources.map((item) => ({ name: item.sourcePlatform, count: item._count._all })),
    };
  }
}
