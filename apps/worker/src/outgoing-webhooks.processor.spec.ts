import { OutgoingWebhookDeliveryStatus, prisma } from "@linyo/database";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OutgoingWebhooksProcessor } from "./outgoing-webhooks.processor";
import { postWebhookSecurely } from "./secure-webhook-delivery";

vi.mock("@linyo/database", () => ({
  OutgoingWebhookDeliveryStatus: {
    PENDING: "PENDING",
    DELIVERED: "DELIVERED",
    RETRYING: "RETRYING",
    FAILED: "FAILED",
  },
  prisma: {
    outgoingWebhook: { findMany: vi.fn() },
    outgoingWebhookDelivery: { findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
    outgoingWebhookAttempt: { create: vi.fn() },
    timelineEvent: { findMany: vi.fn() },
  },
}));

vi.mock("@linyo/shared", () => ({ decryptWebhookSecret: vi.fn(() => "signing-secret") }));
vi.mock("./secure-webhook-delivery", () => ({
  postWebhookSecurely: vi.fn(),
  webhookRetryDelay: vi.fn(() => 60_000),
}));

describe("OutgoingWebhooksProcessor", () => {
  const processor = new OutgoingWebhooksProcessor();
  const job = (attemptsMade = 0) =>
    ({ data: { deliveryId: "delivery-a", workspaceId: "workspace-a" }, attemptsMade }) as never;
  const delivery = (status = "ACTIVE") => ({
    id: "delivery-a",
    workspaceId: "workspace-a",
    payload: { event: "deal.won" },
    outgoingWebhook: {
      workspaceId: "workspace-a",
      url: "https://hooks.example.org",
      signingSecret: "v1:encrypted",
      status,
    },
  });

  beforeEach(() => vi.clearAllMocks());

  it("delivers, signs with the decrypted key, and records each attempt", async () => {
    vi.mocked(prisma.outgoingWebhookDelivery.findFirst).mockResolvedValue(delivery() as never);
    vi.mocked(postWebhookSecurely).mockResolvedValue({ status: 204, body: "" });
    await processor.process(job());
    expect(postWebhookSecurely).toHaveBeenCalledWith(
      "https://hooks.example.org",
      { event: "deal.won" },
      "signing-secret",
    );
    expect(prisma.outgoingWebhookAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ attemptNumber: 1, responseStatusCode: 204 }),
      }),
    );
    expect(prisma.outgoingWebhookDelivery.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: OutgoingWebhookDeliveryStatus.DELIVERED }),
      }),
    );
  });

  it("records a retry after a non-success HTTP response", async () => {
    vi.mocked(prisma.outgoingWebhookDelivery.findFirst).mockResolvedValue(delivery() as never);
    vi.mocked(postWebhookSecurely).mockResolvedValue({
      status: 503,
      body: "temporarily unavailable",
    });
    await expect(processor.process(job())).rejects.toThrow("HTTP 503");
    expect(prisma.outgoingWebhookAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ responseStatusCode: 503 }) }),
    );
    expect(prisma.outgoingWebhookDelivery.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: OutgoingWebhookDeliveryStatus.RETRYING }),
      }),
    );
  });

  it("records network failures and stops after the fourth attempt", async () => {
    vi.mocked(prisma.outgoingWebhookDelivery.findFirst).mockResolvedValue(delivery() as never);
    vi.mocked(postWebhookSecurely).mockRejectedValue(
      new Error("Destino bloqueado por política de rede."),
    );
    await expect(processor.process(job(3))).rejects.toThrow("política de rede");
    expect(prisma.outgoingWebhookAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          attemptNumber: 4,
          errorMessage: expect.stringContaining("política de rede"),
        }),
      }),
    );
    expect(prisma.outgoingWebhookDelivery.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OutgoingWebhookDeliveryStatus.FAILED,
          nextRetryAt: null,
        }),
      }),
    );
  });

  it("scopes delivery lookup to the job workspace", async () => {
    vi.mocked(prisma.outgoingWebhookDelivery.findFirst).mockResolvedValue(null);
    await processor.process(job());
    expect(prisma.outgoingWebhookDelivery.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "delivery-a", workspaceId: "workspace-a" } }),
    );
    expect(postWebhookSecurely).not.toHaveBeenCalled();
  });

  it("marks queued deliveries failed if their destination was disabled", async () => {
    vi.mocked(prisma.outgoingWebhookDelivery.findFirst).mockResolvedValue(
      delivery("INACTIVE") as never,
    );
    await processor.process(job());
    expect(prisma.outgoingWebhookDelivery.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "delivery-a", workspaceId: "workspace-a" }),
        data: expect.objectContaining({ status: OutgoingWebhookDeliveryStatus.FAILED }),
      }),
    );
  });
});
