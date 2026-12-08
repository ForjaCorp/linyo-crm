import { prisma } from "@linyo/database";
import { Injectable } from "@nestjs/common";

export interface GetDashboardReportsParams {
  workspaceId: string;
  from: Date;
  to: Date;
  timeZone: string;
}

@Injectable()
export class DashboardService {
  async getReports({ workspaceId, from, to, timeZone }: GetDashboardReportsParams) {
    const granularity = to.getTime() - from.getTime() > 35 * 24 * 60 * 60 * 1000 ? "week" : "day";
    const pipeline = await prisma.pipeline.findFirst({
      where: { workspaceId, isDefault: true, deletedAt: null },
      select: { id: true },
    });

    const [leads, outcomes, stages, lossReasons, sources, leadTrend, messageCounts, firstResponse] =
      await Promise.all([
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
        prisma.$queryRaw<{ period: string; count: number }[]>`
        SELECT to_char(date_trunc(${granularity}, occurred_at AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS period,
               COUNT(*)::int AS count
        FROM lead_events
        WHERE workspace_id = ${workspaceId}::uuid AND occurred_at >= ${from} AND occurred_at < ${to}
        GROUP BY 1 ORDER BY 1
      `,
        prisma.message.groupBy({
          by: ["direction"],
          where: {
            workspaceId,
            deletedAt: null,
            messageType: { not: "SYSTEM" },
            occurredAt: { gte: from, lt: to },
            OR: [
              { direction: "INBOUND" },
              { direction: "OUTBOUND", status: { in: ["SENT", "DELIVERED", "READ"] } },
            ],
          },
          _count: { _all: true },
        }),
        prisma.$queryRaw<{ averageFirstResponseMinutes: number | null }[]>`
        WITH first_inbound AS (
          SELECT DISTINCT ON (conversation_id) conversation_id, occurred_at
          FROM messages
          WHERE workspace_id = ${workspaceId}::uuid AND direction = 'INBOUND'
            AND deleted_at IS NULL AND occurred_at >= ${from} AND occurred_at < ${to}
          ORDER BY conversation_id, occurred_at
        ), first_reply AS (
          SELECT inbound.occurred_at AS inbound_at, MIN(reply.occurred_at) AS reply_at
          FROM first_inbound inbound
          JOIN messages reply ON reply.conversation_id = inbound.conversation_id
            AND reply.workspace_id = ${workspaceId}::uuid AND reply.direction = 'OUTBOUND'
            AND reply.status IN ('SENT', 'DELIVERED', 'READ') AND reply.deleted_at IS NULL
            AND reply.occurred_at > inbound.occurred_at
          GROUP BY inbound.occurred_at, inbound.conversation_id
        )
        SELECT AVG(EXTRACT(EPOCH FROM (reply_at - inbound_at)) / 60)::float AS "averageFirstResponseMinutes"
        FROM first_reply
      `,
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
      leadTrendGranularity: granularity,
      leadTrend,
      whatsapp: {
        received: messageCounts.find((item) => item.direction === "INBOUND")?._count._all ?? 0,
        sent: messageCounts.find((item) => item.direction === "OUTBOUND")?._count._all ?? 0,
        averageFirstResponseMinutes: firstResponse[0]?.averageFirstResponseMinutes ?? null,
      },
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
