import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { IncomingWebhookEventsQueueService } from "../../../apps/api/src/integrations/incoming-webhooks/incoming-webhook-events.queue";
import { IncomingWebhooksService } from "../../../apps/api/src/integrations/incoming-webhooks/incoming-webhooks.service";
import { IncomingWebhookEventsProcessorService } from "../../../apps/worker/src/incoming-webhook-events.processor";
import { IncomingWebhookEventStatus, prisma } from "../src";

const workspaceIds: string[] = [];
const userIds: string[] = [];
const queueService = new IncomingWebhookEventsQueueService();
const webhooksService = new IncomingWebhooksService(queueService);
const processor = new IncomingWebhookEventsProcessorService();

beforeAll(async () => {
  await prisma.$connect();
});

afterAll(async () => {
  await queueService.onModuleDestroy();
  if (workspaceIds.length > 0) {
    await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  }
  if (userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
});

describe("incoming webhook integration", () => {
  it("queues, processes and deduplicates a webhook event using Postgres and Redis", async () => {
    const suffix = crypto.randomUUID();
    const user = await prisma.user.create({
      data: {
        name: "Maria Souza",
        email: `maria-${suffix}@clinica-exemplo.test`,
        supabaseUserId: `supabase-${suffix}`,
      },
    });
    userIds.push(user.id);

    const workspace = await prisma.workspace.create({
      data: { name: "Clínica Webhook", slug: `clinica-webhook-${suffix}` },
    });
    workspaceIds.push(workspace.id);

    const { webhook, token } = await webhooksService.create(workspace.id, user.id, {
      name: "Landing page",
      fieldMappingJson: {
        contact: { phone: "lead.phone", name: "lead.name", email: "lead.email" },
        leadEvent: { sourcePlatform: "META_ADS", sourceChannel: "PAID_SOCIAL" },
      },
    });
    const payload = {
      eventId: `event-${suffix}`,
      lead: { phone: "82999999999", name: "João Silva", email: "joao@example.test" },
    };

    const accepted = await webhooksService.receiveWebhook(token, payload, {});
    expect(accepted).toMatchObject({ accepted: true, status: IncomingWebhookEventStatus.QUEUED });

    await expect(
      processor.processJob({ eventId: accepted.eventId, workspaceId: workspace.id }),
    ).resolves.toMatch(/^PROCESSED_EVENT_/);

    await expect(
      prisma.incomingWebhookEvent.findUnique({ where: { id: accepted.eventId } }),
    ).resolves.toMatchObject({
      status: IncomingWebhookEventStatus.PROCESSED,
      workspaceId: workspace.id,
    });
    await expect(
      prisma.contact.findFirst({
        where: { workspaceId: workspace.id, phoneE164: "+5582999999999" },
      }),
    ).resolves.toMatchObject({ name: "João Silva" });

    await expect(webhooksService.receiveWebhook(token, payload, {})).resolves.toMatchObject({
      duplicate: true,
      eventId: accepted.eventId,
    });
    await expect(
      prisma.incomingWebhook.count({ where: { id: webhook.id, workspaceId: workspace.id } }),
    ).resolves.toBe(1);
  });
});
