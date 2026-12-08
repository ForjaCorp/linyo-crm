import { AUTOMATION_QUEUE, type AutomationEvent } from "@linyo/shared";
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Queue } from "bullmq";

export { AUTOMATION_QUEUE, type AutomationEvent };

@Injectable()
export class AutomationEventQueue implements OnModuleDestroy {
  private queue: Queue<AutomationEvent> | null = null;

  enqueue(event: AutomationEvent) {
    if (!process.env.REDIS_URL) throw new Error("REDIS_URL is missing.");
    this.queue ??= new Queue<AutomationEvent>(AUTOMATION_QUEUE, {
      connection: { url: process.env.REDIS_URL },
    });
    return this.queue.add("run-event", event, {
      jobId: event.eventId.replaceAll(":", "-"),
      attempts: 4,
      backoff: { type: "exponential", delay: 1_000 },
      removeOnComplete: true,
      removeOnFail: false,
    });
  }

  async onModuleDestroy() {
    await this.queue?.close();
    this.queue = null;
  }
}
