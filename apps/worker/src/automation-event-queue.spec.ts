import { beforeEach, describe, expect, it, vi } from "vitest";
import { enqueueAutomationEvent } from "./automation-event-queue";

const { add, close } = vi.hoisted(() => ({ add: vi.fn(), close: vi.fn() }));
vi.mock("bullmq", () => ({ Queue: vi.fn(() => ({ add, close })) }));

describe("worker automation event queue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.REDIS_URL = "redis://localhost:6379";
  });

  it("closes the queue after enqueueing a retryable, idempotent event", async () => {
    const event = {
      workspaceId: "workspace-a",
      eventId: "contact-a",
      eventType: "CONTACT_CREATED" as const,
      contactId: "contact-a",
    };
    await enqueueAutomationEvent(event);
    expect(add).toHaveBeenCalledWith(
      "run-event",
      event,
      expect.objectContaining({ jobId: "contact-a", attempts: 4 }),
    );
    expect(close).toHaveBeenCalledOnce();
  });

  it("absorbs Redis enqueue and close failures after logging", async () => {
    add.mockRejectedValueOnce(new Error("Redis indisponível"));
    close.mockRejectedValueOnce(new Error("Redis indisponível"));
    await expect(
      enqueueAutomationEvent({
        workspaceId: "workspace-a",
        eventId: "contact-a",
        eventType: "CONTACT_CREATED",
        contactId: "contact-a",
      }),
    ).resolves.toBeUndefined();
  });
});
