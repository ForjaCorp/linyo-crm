import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { IncomingWebhookEventsProcessorService } from "./incoming-webhook-events.processor";
import { WhatsappOutboundProcessorService } from "./whatsapp-outbound.processor";
import { areWorkersReady } from "./worker-readiness";

const handlers = vi.hoisted(() => [] as Record<string, (...args: unknown[]) => void>[]);

vi.mock("@linyo/database", () => ({ prisma: {}, Prisma: {} }));
vi.mock("bullmq", () => ({
  Worker: vi.fn(() => {
    const events: Record<string, (...args: unknown[]) => void> = {};
    handlers.push(events);
    return {
      on: (name: string, handler: (...args: unknown[]) => void) => {
        events[name] = handler;
      },
      close: vi.fn(),
    };
  }),
}));

describe("worker readiness (/healthz)", () => {
  beforeAll(() => vi.stubEnv("REDIS_URL", "redis://localhost:6379"));
  afterAll(() => vi.unstubAllEnvs());

  it("is ready only while both queue workers are connected", async () => {
    const outbound = new WhatsappOutboundProcessorService({} as never);
    const incoming = new IncomingWebhookEventsProcessorService();
    outbound.onModuleInit();
    incoming.onModuleInit();
    const [outboundEvents, incomingEvents] = handlers;

    outboundEvents.ready();
    expect(areWorkersReady()).toBe(false);
    incomingEvents.ready();
    expect(areWorkersReady()).toBe(true);

    for (const events of handlers) {
      events.completed({ id: "1" }, "SENT");
      events.failed({ id: "1" }, new Error("boom"));
    }

    incomingEvents.error(new Error("redis down"));
    expect(areWorkersReady()).toBe(false);
    incomingEvents.ready();

    await outbound.onModuleDestroy();
    expect(areWorkersReady()).toBe(false);
    outboundEvents.error(new Error("redis down"));
    await incoming.onModuleDestroy();
  });
});
