import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { type Job, Queue } from "bullmq";

export const INCOMING_WEBHOOK_EVENTS_QUEUE_NAME = "incoming-webhook-events";
export const INCOMING_WEBHOOK_EVENT_JOB_NAME = "process-event";

export interface IncomingWebhookEventJobData {
  eventId: string;
  workspaceId: string;
}

function resolveRedisUrl(): string {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL is missing.");
  }
  return redisUrl;
}

@Injectable()
export class IncomingWebhookEventsQueueService implements OnModuleDestroy {
  private queue: Queue<IncomingWebhookEventJobData> | null = null;

  private getQueue(): Queue<IncomingWebhookEventJobData> {
    if (!this.queue) {
      this.queue = new Queue<IncomingWebhookEventJobData>(INCOMING_WEBHOOK_EVENTS_QUEUE_NAME, {
        connection: { url: resolveRedisUrl() },
      });
    }
    return this.queue;
  }

  async enqueueEvent(data: IncomingWebhookEventJobData): Promise<Job<IncomingWebhookEventJobData>> {
    try {
      return await this.getQueue().add(INCOMING_WEBHOOK_EVENT_JOB_NAME, data, {
        attempts: 1,
        removeOnComplete: true,
        removeOnFail: false,
        jobId: data.eventId,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "";
      if (
        msg.includes("already exists") ||
        msg.includes("Duplicate job") ||
        msg.includes("unique")
      ) {
        return { id: data.eventId, data } as unknown as Job<IncomingWebhookEventJobData>;
      }
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.queue) {
      await this.queue.close();
      this.queue = null;
    }
  }
}
