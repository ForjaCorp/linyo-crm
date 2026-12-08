import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AutomationsProcessor } from "./automations.processor";
import { IncomingWebhookEventsProcessorService } from "./incoming-webhook-events.processor";
import { OutgoingWebhooksProcessor } from "./outgoing-webhooks.processor";
import { WhatsappOutboundProcessorService } from "./whatsapp-outbound.processor";
import { areWorkersReady } from "./worker-readiness";

const handlers = vi.hoisted(() => [] as Record<string, (...args: unknown[]) => void>[]);

vi.mock("@linyo/database", () => ({
  prisma: {
    outgoingWebhook: { findMany: vi.fn().mockResolvedValue([]) },
    outgoingWebhookDelivery: { findMany: vi.fn().mockResolvedValue([]) },
    timelineEvent: { findMany: vi.fn().mockResolvedValue([]) },
  },
  OutgoingWebhookDeliveryStatus: {
    PENDING: "PENDING",
    RETRYING: "RETRYING",
    DELIVERED: "DELIVERED",
    FAILED: "FAILED",
  },
  Prisma: {},
}));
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
  Queue: vi.fn(() => ({ add: vi.fn(), close: vi.fn() })),
}));

describe("worker readiness (/healthz)", () => {
  beforeAll(() => vi.stubEnv("REDIS_URL", "redis://localhost:6379"));
  afterAll(() => vi.unstubAllEnvs());

  it("is ready only while every queue worker is connected", async () => {
    const outbound = new WhatsappOutboundProcessorService({} as never);
    const incoming = new IncomingWebhookEventsProcessorService();
    const outgoing = new OutgoingWebhooksProcessor();
    const automations = new AutomationsProcessor();
    outbound.onModuleInit();
    incoming.onModuleInit();
    outgoing.onModuleInit();
    automations.onModuleInit();
    const [outboundEvents, incomingEvents, outgoingEvents, automationEvents] = handlers;

    outboundEvents.ready();
    expect(areWorkersReady()).toBe(false);
    incomingEvents.ready();
    expect(areWorkersReady()).toBe(false);
    outgoingEvents.ready();
    expect(areWorkersReady()).toBe(false);
    automationEvents.ready();
    expect(areWorkersReady()).toBe(true);

    for (const events of [outboundEvents, incomingEvents]) {
      events.completed({ id: "1" }, "SENT");
      events.failed({ id: "1" }, new Error("boom"));
    }

    incomingEvents.error(new Error("redis down"));
    expect(areWorkersReady()).toBe(false);
    incomingEvents.ready();
    outgoingEvents.error(new Error("redis down"));
    expect(areWorkersReady()).toBe(false);
    outgoingEvents.ready();
    automationEvents.error(new Error("redis down"));
    expect(areWorkersReady()).toBe(false);
    automationEvents.ready();

    await outbound.onModuleDestroy();
    expect(areWorkersReady()).toBe(false);
    outboundEvents.error(new Error("redis down"));
    await incoming.onModuleDestroy();
    await outgoing.onModuleDestroy();
    await automations.onModuleDestroy();
  });
});
