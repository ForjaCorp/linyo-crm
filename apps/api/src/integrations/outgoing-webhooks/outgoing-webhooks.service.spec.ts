import { OutgoingWebhookStatus, prisma } from "@linyo/database";
import { decryptWebhookSecret } from "@linyo/shared";
import { NotFoundException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { validateOutgoingWebhookInput } from "./outgoing-webhooks.dto";
import { OutgoingWebhooksService } from "./outgoing-webhooks.service";

vi.mock("@linyo/database", () => ({
  OutgoingWebhookStatus: { ACTIVE: "ACTIVE", INACTIVE: "INACTIVE" },
  OutgoingWebhookDeliveryStatus: {
    PENDING: "PENDING",
    DELIVERED: "DELIVERED",
    RETRYING: "RETRYING",
    FAILED: "FAILED",
  },
  Prisma: { InputJsonObject: {} },
  prisma: {
    outgoingWebhook: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    outgoingWebhookDelivery: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe("OutgoingWebhooksService", () => {
  const service = new OutgoingWebhooksService();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("WEBHOOK_SIGNING_SECRET", "test-encryption-key-with-at-least-32-bytes");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("requires an HTTPS URL and recognized events", () => {
    expect(() =>
      validateOutgoingWebhookInput({
        name: "Dest",
        url: "http://example.com",
        events: ["deal.won"],
      }),
    ).toThrow("HTTPS");
    expect(() =>
      validateOutgoingWebhookInput({
        name: "Dest",
        url: "https://example.com",
        events: ["unknown.event"],
      }),
    ).toThrow("evento válido");
    expect(() =>
      validateOutgoingWebhookInput({
        name: "Dest",
        url: "https://example.com",
        events: ["deal.won"],
      }),
    ).not.toThrow();
  });

  it("scopes configuration and delivery history to the active workspace", async () => {
    vi.mocked(prisma.outgoingWebhook.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.outgoingWebhookDelivery.findMany).mockResolvedValue([] as never);
    await service.list("workspace-a");
    await service.listDeliveries("workspace-a");
    expect(prisma.outgoingWebhook.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: "workspace-a" } }),
    );
    expect(prisma.outgoingWebhookDelivery.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: "workspace-a" } }),
    );
  });

  it("does not return another workspace's delivery", async () => {
    vi.mocked(prisma.outgoingWebhookDelivery.findFirst).mockResolvedValue(null);
    await expect(service.getDelivery("workspace-a", "delivery-from-b")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.outgoingWebhookDelivery.findFirst).toHaveBeenCalledWith({
      where: { id: "delivery-from-b", workspaceId: "workspace-a" },
      include: { attempts: { orderBy: { attemptNumber: "asc" } } },
    });
  });

  it("creates a workspace-owned webhook and returns the signing secret once", async () => {
    const created = {
      id: "hook-1",
      workspaceId: "workspace-a",
      signingSecret: "secret",
      name: "CRM",
      url: "https://hooks.example.org",
      events: ["deal.won"],
      status: "ACTIVE",
    };
    vi.mocked(prisma.outgoingWebhook.create).mockResolvedValue({
      ...created,
      signingSecret: "a".repeat(64),
    } as never);
    const result = await service.create("workspace-a", "user-a", {
      name: "CRM",
      url: created.url,
      events: created.events,
    });
    expect(result.signingSecret).toHaveLength(64);
    expect(result.webhook).not.toHaveProperty("signingSecret");
    expect(prisma.outgoingWebhook.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ workspaceId: "workspace-a", createdById: "user-a" }),
      }),
    );
    const stored = vi.mocked(prisma.outgoingWebhook.create).mock.calls[0][0].data.signingSecret;
    expect(stored).toMatch(/^v1:/);
    // The user must receive the same key the worker signs with.
    expect(decryptWebhookSecret(stored)).toBe(result.signingSecret);
  });

  it("updates only a webhook in the active workspace", async () => {
    vi.mocked(prisma.outgoingWebhook.findFirst).mockResolvedValue({ id: "hook-a" } as never);
    vi.mocked(prisma.outgoingWebhook.update).mockResolvedValue({ id: "hook-a" } as never);
    await service.update("workspace-a", "hook-a", { status: OutgoingWebhookStatus.INACTIVE });
    expect(prisma.outgoingWebhook.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "hook-a" } }),
    );
    vi.mocked(prisma.outgoingWebhook.findFirst).mockResolvedValue(null);
    await expect(
      service.update("workspace-a", "hook-b", { name: "changed" }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("deactivates only the matching workspace webhook", async () => {
    vi.mocked(prisma.outgoingWebhook.updateMany).mockResolvedValue({ count: 1 } as never);
    await service.remove("workspace-a", "hook-a");
    expect(prisma.outgoingWebhook.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "hook-a", workspaceId: "workspace-a" } }),
    );
    vi.mocked(prisma.outgoingWebhook.updateMany).mockResolvedValue({ count: 0 } as never);
    await expect(service.remove("workspace-a", "hook-b")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("lists a destination's deliveries only after checking its workspace", async () => {
    vi.mocked(prisma.outgoingWebhook.findFirst).mockResolvedValue({ id: "hook-a" } as never);
    vi.mocked(prisma.outgoingWebhookDelivery.findMany).mockResolvedValue([] as never);
    await service.listDeliveries("workspace-a", "hook-a");
    expect(prisma.outgoingWebhookDelivery.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId: "workspace-a", outgoingWebhookId: "hook-a" },
      }),
    );
    vi.mocked(prisma.outgoingWebhook.findFirst).mockResolvedValue(null);
    await expect(service.listDeliveries("workspace-a", "hook-b")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("returns delivery detail scoped to the workspace", async () => {
    vi.mocked(prisma.outgoingWebhookDelivery.findFirst).mockResolvedValue({
      id: "delivery-a",
      attempts: [],
    } as never);
    await expect(service.getDelivery("workspace-a", "delivery-a")).resolves.toMatchObject({
      id: "delivery-a",
    });
  });
});
