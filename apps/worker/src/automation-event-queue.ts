import { AUTOMATION_QUEUE, type AutomationEvent } from "@linyo/shared";
import { Logger } from "@nestjs/common";
import { Queue } from "bullmq";

const logger = new Logger("AutomationEventQueue");

export async function enqueueAutomationEvent(event: AutomationEvent) {
  if (!process.env.REDIS_URL) {
    logger.error(`Could not enqueue automation event ${event.eventId}: REDIS_URL is missing.`);
    return;
  }
  let queue: Queue<AutomationEvent> | undefined;
  try {
    queue = new Queue<AutomationEvent>(AUTOMATION_QUEUE, {
      connection: { url: process.env.REDIS_URL },
    });
    await queue.add("run-event", event, {
      jobId: event.eventId.replaceAll(":", "-"),
      attempts: 4,
      backoff: { type: "exponential", delay: 1_000 },
      removeOnComplete: true,
      removeOnFail: false,
    });
  } catch (error) {
    logger.error(
      `Could not enqueue automation event ${event.eventId}: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  } finally {
    try {
      await queue?.close();
    } catch (error) {
      logger.error(
        `Could not close automation event queue for ${event.eventId}: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }
}
