import { OutgoingWebhookDeliveryStatus, prisma } from "@linyo/database";
import { decryptWebhookSecret } from "@linyo/shared";
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Job, Queue, Worker } from "bullmq";
import { postWebhookSecurely, webhookRetryDelay } from "./secure-webhook-delivery";
import { setWorkerReady } from "./worker-readiness";

const OUTGOING_WEBHOOKS_QUEUE = "outgoing-webhook-deliveries";
interface OutgoingWebhookJob {
  deliveryId: string;
  workspaceId: string;
}

const redisUrl = () => {
  if (!process.env.REDIS_URL) throw new Error("REDIS_URL is missing.");
  return process.env.REDIS_URL;
};

@Injectable()
export class OutgoingWebhooksProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutgoingWebhooksProcessor.name);
  private worker: Worker<OutgoingWebhookJob> | null = null;
  private queue: Queue<OutgoingWebhookJob> | null = null;
  private reconciliation: ReturnType<typeof setInterval> | null = null;

  onModuleInit() {
    this.queue = new Queue<OutgoingWebhookJob>(OUTGOING_WEBHOOKS_QUEUE, {
      connection: { url: redisUrl() },
    });
    this.worker = new Worker<OutgoingWebhookJob>(
      OUTGOING_WEBHOOKS_QUEUE,
      (job) => this.process(job),
      {
        connection: { url: redisUrl() },
        settings: { backoffStrategy: (attemptsMade) => webhookRetryDelay(attemptsMade) },
      },
    );
    this.worker.on("ready", () => setWorkerReady("outgoing-webhooks", true));
    this.worker.on("error", (error) => {
      setWorkerReady("outgoing-webhooks", false);
      this.logger.error(`Outgoing webhook worker error: ${error.message}`);
    });
    this.reconciliation = setInterval(() => {
      void this.enqueuePending();
      void this.dispatchTimelineEvents();
    }, 30_000);
    this.reconciliation.unref();
    void this.enqueuePending();
    void this.dispatchTimelineEvents();
  }

  async onModuleDestroy() {
    if (this.reconciliation) clearInterval(this.reconciliation);
    await this.worker?.close();
    await this.queue?.close();
    this.worker = null;
    this.queue = null;
    setWorkerReady("outgoing-webhooks", false);
  }

  async enqueuePending() {
    const due = await prisma.outgoingWebhookDelivery.findMany({
      where: {
        status: {
          in: [OutgoingWebhookDeliveryStatus.PENDING, OutgoingWebhookDeliveryStatus.RETRYING],
        },
        outgoingWebhook: { is: { status: "ACTIVE" } },
        OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }],
      },
      select: { id: true, workspaceId: true },
      take: 100,
      orderBy: { createdAt: "asc" },
    });
    for (const delivery of due) {
      try {
        await this.queue?.add(
          "deliver",
          { deliveryId: delivery.id, workspaceId: delivery.workspaceId },
          {
            jobId: delivery.id,
            attempts: 4,
            backoff: { type: "linyo-webhook" },
            removeOnComplete: true,
            removeOnFail: false,
          },
        );
      } catch (error) {
        this.logger.error(
          `Could not enqueue delivery ${delivery.id}: ${error instanceof Error ? error.message : "queue error"}`,
        );
      }
    }
  }

  async dispatchTimelineEvents() {
    const webhooks = await prisma.outgoingWebhook.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, workspaceId: true, events: true, createdAt: true },
    });
    for (const webhook of webhooks) {
      const timelineEvents = await prisma.timelineEvent.findMany({
        where: {
          workspaceId: webhook.workspaceId,
          eventType: { in: webhook.events },
          createdAt: { gte: webhook.createdAt },
          outgoingWebhookDeliveries: { none: { outgoingWebhookId: webhook.id } },
        },
        orderBy: { createdAt: "asc" },
        take: 100,
        include: {
          contact: { select: { id: true, name: true, phoneE164: true, email: true } },
          deal: {
            select: {
              id: true,
              title: true,
              status: true,
              value: true,
              stage: { select: { id: true, name: true } },
            },
          },
        },
      });
      for (const event of timelineEvents) {
        try {
          const payload = {
            event: event.eventType,
            api_version: "v1",
            event_version: "1.0",
            occurred_at: event.createdAt.toISOString(),
            workspace_id: event.workspaceId,
            contact_id: event.contactId,
            deal_id: event.dealId,
            conversation_id: event.conversationId,
            actor_type: event.actorType,
            title: event.title,
            description: event.description,
            metadata: event.metadata,
            contact: event.contact
              ? {
                  id: event.contact.id,
                  name: event.contact.name,
                  phone: event.contact.phoneE164,
                  email: event.contact.email,
                }
              : null,
            deal: event.deal
              ? {
                  id: event.deal.id,
                  title: event.deal.title,
                  status: event.deal.status,
                  value: event.deal.value?.toString() ?? null,
                  stage: event.deal.stage,
                }
              : null,
          };
          const delivery = await prisma.outgoingWebhookDelivery.create({
            data: {
              workspaceId: webhook.workspaceId,
              outgoingWebhookId: webhook.id,
              sourceEventId: event.id,
              eventType: event.eventType,
              payload,
            },
          });
          await this.queue?.add(
            "deliver",
            { deliveryId: delivery.id, workspaceId: webhook.workspaceId },
            {
              jobId: delivery.id,
              attempts: 4,
              backoff: { type: "linyo-webhook" },
              removeOnComplete: true,
              removeOnFail: false,
            },
          );
        } catch (error) {
          if (!(error && typeof error === "object" && "code" in error && error.code === "P2002")) {
            this.logger.error(
              `Could not dispatch timeline event ${event.id}: ${error instanceof Error ? error.message : "dispatch error"}`,
            );
          }
        }
      }
    }
  }

  async process(job: Job<OutgoingWebhookJob>) {
    const { deliveryId, workspaceId } = job.data;
    const delivery = await prisma.outgoingWebhookDelivery.findFirst({
      where: { id: deliveryId, workspaceId },
      include: {
        outgoingWebhook: {
          select: { url: true, signingSecret: true, status: true, workspaceId: true },
        },
      },
    });
    if (!delivery || delivery.workspaceId !== delivery.outgoingWebhook.workspaceId) return;
    if (delivery.outgoingWebhook.status !== "ACTIVE") {
      await prisma.outgoingWebhookDelivery.updateMany({
        where: { id: deliveryId, workspaceId, status: OutgoingWebhookDeliveryStatus.PENDING },
        data: {
          status: OutgoingWebhookDeliveryStatus.FAILED,
          errorMessage: "Webhook desativado antes da entrega.",
        },
      });
      return;
    }
    const attempt = job.attemptsMade + 1;
    const lastAttemptAt = new Date();
    let attemptLogged = false;
    try {
      const response = await postWebhookSecurely(
        delivery.outgoingWebhook.url,
        delivery.payload,
        decryptWebhookSecret(delivery.outgoingWebhook.signingSecret),
      );
      await prisma.outgoingWebhookAttempt.create({
        data: {
          workspaceId,
          deliveryId,
          attemptNumber: attempt,
          attemptedAt: lastAttemptAt,
          responseStatusCode: response.status,
          responseBody: response.body.slice(0, 16_384),
        },
      });
      attemptLogged = true;
      const success = response.status >= 200 && response.status < 300;
      await prisma.outgoingWebhookDelivery.updateMany({
        where: { id: deliveryId, workspaceId },
        data: {
          status: success
            ? OutgoingWebhookDeliveryStatus.DELIVERED
            : attempt >= 4
              ? OutgoingWebhookDeliveryStatus.FAILED
              : OutgoingWebhookDeliveryStatus.RETRYING,
          attemptCount: attempt,
          lastAttemptAt,
          nextRetryAt:
            success || attempt >= 4 ? null : new Date(Date.now() + webhookRetryDelay(attempt)),
          responseStatusCode: response.status,
          responseBody: response.body.slice(0, 16_384),
          errorMessage: success ? null : `Destino respondeu HTTP ${response.status}.`,
        },
      });
      if (!success) throw new Error(`Destino respondeu HTTP ${response.status}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 500) : "Falha na entrega.";
      if (!attemptLogged) {
        await prisma.outgoingWebhookAttempt.create({
          data: {
            workspaceId,
            deliveryId,
            attemptNumber: attempt,
            attemptedAt: lastAttemptAt,
            errorMessage: message,
          },
        });
      }
      await prisma.outgoingWebhookDelivery.updateMany({
        where: { id: deliveryId, workspaceId, attemptCount: { lt: attempt } },
        data: {
          status:
            attempt >= 4
              ? OutgoingWebhookDeliveryStatus.FAILED
              : OutgoingWebhookDeliveryStatus.RETRYING,
          attemptCount: attempt,
          lastAttemptAt,
          nextRetryAt: attempt >= 4 ? null : new Date(Date.now() + webhookRetryDelay(attempt)),
          errorMessage: message,
        },
      });
      throw error;
    }
  }
}
