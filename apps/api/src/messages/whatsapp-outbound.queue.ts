import {
  WHATSAPP_OUTBOUND_JOB_NAME,
  WHATSAPP_OUTBOUND_QUEUE_NAME,
  type WhatsAppOutboundJobData,
} from "@linyo/whatsapp-provider";
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { type Job, Queue } from "bullmq";

function resolveRedisUrl(): string {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL is missing.");
  }
  return redisUrl;
}

@Injectable()
export class WhatsappOutboundQueueService implements OnModuleDestroy {
  private queue: Queue<WhatsAppOutboundJobData> | null = null;

  private getQueue(): Queue<WhatsAppOutboundJobData> {
    if (!this.queue) {
      this.queue = new Queue<WhatsAppOutboundJobData>(WHATSAPP_OUTBOUND_QUEUE_NAME, {
        connection: { url: resolveRedisUrl() },
      });
    }

    return this.queue;
  }

  async enqueueMessage(data: WhatsAppOutboundJobData): Promise<Job<WhatsAppOutboundJobData>> {
    return this.getQueue().add(WHATSAPP_OUTBOUND_JOB_NAME, data, {
      attempts: 3,
      removeOnComplete: true,
      removeOnFail: false,
      jobId: data.messageId,
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.queue) {
      await this.queue.close();
      this.queue = null;
    }
  }
}
