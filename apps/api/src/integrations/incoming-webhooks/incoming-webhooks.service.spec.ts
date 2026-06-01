import { IncomingWebhook, prisma } from "@linyo/database";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateIncomingWebhookDto } from "./dto/update-incoming-webhook.dto";
import { IncomingWebhooksService } from "./incoming-webhooks.service";

vi.mock("@linyo/database", () => ({
  prisma: {
    incomingWebhook: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
  IncomingWebhookStatus: {
    ACTIVE: "ACTIVE",
    INACTIVE: "INACTIVE",
  },
  IncomingWebhookParserType: {
    JSON_MAPPING: "JSON_MAPPING",
  },
}));

describe("IncomingWebhooksService", () => {
  let service: IncomingWebhooksService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [IncomingWebhooksService],
    }).compile();

    service = module.get<IncomingWebhooksService>(IncomingWebhooksService);
    vi.clearAllMocks();
  });

  describe("create", () => {
    it("should generate token, save tokenHash and tokenLast4, and return full token only on creation", async () => {
      const dto = { name: "Test Webhook" };
      const createdWebhook = {
        id: "webhook-1",
        workspaceId: "ws-1",
        name: "Test Webhook",
        tokenHash: "hashed",
        tokenLast4: "1234",
        status: "ACTIVE",
      };

      vi.mocked(prisma.incomingWebhook.create).mockResolvedValue(
        createdWebhook as unknown as IncomingWebhook,
      );

      const result = await service.create("ws-1", "user-1", dto);

      expect(prisma.incomingWebhook.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          workspaceId: "ws-1",
          name: "Test Webhook",
          tokenHash: expect.any(String),
          tokenLast4: expect.any(String),
          createdById: "user-1",
        }),
      });

      expect(result.token).toBeDefined();
      expect(result.token.length).toBeGreaterThan(0);
      expect(result.webhook.tokenHash).toBeUndefined(); // tokenHash shouldn't be exposed
      expect(result.webhook.id).toBe("webhook-1");
    });
  });

  describe("list", () => {
    it("should filter by workspaceId and deletedAt null, and strip tokenHash", async () => {
      vi.mocked(prisma.incomingWebhook.findMany).mockResolvedValue([
        { id: "1", tokenHash: "hash1" },
        { id: "2", tokenHash: "hash2" },
      ] as unknown as IncomingWebhook[]);

      const result = await service.list("ws-1");

      expect(prisma.incomingWebhook.findMany).toHaveBeenCalledWith({
        where: {
          workspaceId: "ws-1",
          deletedAt: null,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      expect(result).toHaveLength(2);
      expect(result[0].tokenHash).toBeUndefined();
      expect(result[1].tokenHash).toBeUndefined();
    });
  });

  describe("getById", () => {
    it("should not find record from another workspace", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValue(null);

      await expect(service.getById("ws-1", "webhook-1")).rejects.toThrow(NotFoundException);

      expect(prisma.incomingWebhook.findFirst).toHaveBeenCalledWith({
        where: {
          id: "webhook-1",
          workspaceId: "ws-1",
          deletedAt: null,
        },
      });
    });

    it("should return the webhook stripped of tokenHash", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValue({
        id: "webhook-1",
        tokenHash: "secret",
      } as unknown as IncomingWebhook);

      const result = await service.getById("ws-1", "webhook-1");
      expect(result.tokenHash).toBeUndefined();
    });
  });

  describe("update", () => {
    it("should not allow altering sensitive fields", async () => {
      await expect(
        service.update("ws-1", "webhook-1", "user-1", {
          tokenHash: "new",
        } as unknown as UpdateIncomingWebhookDto),
      ).rejects.toThrow(BadRequestException);
    });

    it("should update allowed fields and record updatedById, returning sanitized webhook", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValue({
        id: "webhook-1",
      } as unknown as IncomingWebhook);
      vi.mocked(prisma.incomingWebhook.update).mockResolvedValue({
        id: "webhook-1",
        name: "New Name",
        tokenHash: "hash",
      } as unknown as IncomingWebhook);

      const result = await service.update("ws-1", "webhook-1", "user-1", { name: "New Name" });

      expect(prisma.incomingWebhook.update).toHaveBeenCalledWith({
        where: { id: "webhook-1" },
        data: expect.objectContaining({
          name: "New Name",
          updatedById: "user-1",
        }),
      });

      expect(result.tokenHash).toBeUndefined();
    });
  });
});
