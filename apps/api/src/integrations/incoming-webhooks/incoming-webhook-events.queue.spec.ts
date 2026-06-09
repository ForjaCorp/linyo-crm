import { Test, TestingModule } from "@nestjs/testing";
import { Queue } from "bullmq";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  INCOMING_WEBHOOK_EVENTS_QUEUE_NAME,
  INCOMING_WEBHOOK_EVENT_JOB_NAME,
  IncomingWebhookEventsQueueService,
} from "./incoming-webhook-events.queue";

vi.mock("bullmq", () => {
  const mockQueue = {
    add: vi.fn().mockResolvedValue({ id: "job-1" }),
    close: vi.fn().mockResolvedValue(undefined),
  };
  return {
    Queue: vi.fn(() => mockQueue),
  };
});

describe("IncomingWebhookEventsQueueService", () => {
  let service: IncomingWebhookEventsQueueService;

  beforeEach(async () => {
    process.env.REDIS_URL = "redis://localhost:6379";
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [IncomingWebhookEventsQueueService],
    }).compile();

    service = module.get<IncomingWebhookEventsQueueService>(IncomingWebhookEventsQueueService);
  });

  it("should add job to the queue with attempts: 1, jobId: eventId, queue name incoming-webhook-events, and process-event job name", async () => {
    await service.enqueueEvent({ eventId: "event-1", workspaceId: "ws-1" });

    expect(Queue).toHaveBeenCalledWith(
      INCOMING_WEBHOOK_EVENTS_QUEUE_NAME,
      expect.objectContaining({
        connection: expect.any(Object) as unknown as Record<string, unknown>,
      }),
    );

    const queueInstance = vi.mocked(Queue).mock.results[0].value as unknown as {
      add: ReturnType<typeof vi.fn>;
    };

    expect(queueInstance.add).toHaveBeenCalledWith(
      INCOMING_WEBHOOK_EVENT_JOB_NAME,
      { eventId: "event-1", workspaceId: "ws-1" },
      expect.objectContaining({
        attempts: 1,
        jobId: "event-1",
      }),
    );
  });
});
