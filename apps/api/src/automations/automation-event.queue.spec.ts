import { beforeEach, describe, expect, it, vi } from "vitest";
import { AutomationEventQueue } from "./automation-event.queue";

const { add, close } = vi.hoisted(() => ({ add: vi.fn(), close: vi.fn() }));
vi.mock("bullmq", () => ({ Queue: vi.fn(() => ({ add, close })) }));

describe("AutomationEventQueue", () => {
  const service = new AutomationEventQueue();
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.REDIS_URL = "redis://localhost:6379";
  });

  it("adds a retryable event with deterministic deduplication key", async () => {
    const event = {
      workspaceId: "workspace-a",
      eventId: "contact:abc",
      eventType: "CONTACT_CREATED" as const,
      contactId: "contact-a",
    };
    await service.enqueue(event);
    expect(add).toHaveBeenCalledWith(
      "run-event",
      event,
      expect.objectContaining({
        jobId: "contact-abc",
        attempts: 4,
        backoff: { type: "exponential", delay: 1_000 },
      }),
    );
    await service.onModuleDestroy();
    expect(close).toHaveBeenCalledOnce();
  });

  it("fails fast when Redis is not configured", async () => {
    process.env.REDIS_URL = "";
    expect(() =>
      service.enqueue({ workspaceId: "workspace-a", eventId: "evt", eventType: "CONTACT_CREATED" }),
    ).toThrow("REDIS_URL is missing");
  });
});
