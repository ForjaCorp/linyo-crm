import type { IncomingHttpHeaders } from "node:http";
import { IncomingWebhook, IncomingWebhookEvent, Prisma, prisma } from "@linyo/database";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateIncomingWebhookDto } from "./dto/update-incoming-webhook.dto";
import { IncomingWebhooksService } from "./incoming-webhooks.service";

class MockPrismaClientKnownRequestError extends Error {
  code: string;
  constructor(message: string, codeOrParams: string | { code: string }) {
    super(message);
    this.code = typeof codeOrParams === "string" ? codeOrParams : codeOrParams.code;
    this.name = "PrismaClientKnownRequestError";
  }
}

vi.mock("@linyo/database", () => {
  class MockPrismaClientKnownRequestError extends Error {
    code: string;
    constructor(message: string, codeOrParams: string | { code: string }) {
      super(message);
      this.code = typeof codeOrParams === "string" ? codeOrParams : codeOrParams.code;
      this.name = "PrismaClientKnownRequestError";
    }
  }

  return {
    prisma: {
      incomingWebhook: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      incomingWebhookEvent: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    },
    IncomingWebhookStatus: {
      ACTIVE: "ACTIVE",
      INACTIVE: "INACTIVE",
    },
    IncomingWebhookParserType: {
      JSON_MAPPING: "JSON_MAPPING",
    },
    IncomingWebhookEventStatus: {
      RECEIVED: "RECEIVED",
      QUEUED: "QUEUED",
      PROCESSING: "PROCESSING",
      PROCESSED: "PROCESSED",
      IGNORED: "IGNORED",
      FAILED: "FAILED",
      DUPLICATE: "DUPLICATE",
    },
    Prisma: {
      PrismaClientKnownRequestError: MockPrismaClientKnownRequestError,
    },
  };
});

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

  describe("receiveWebhook", () => {
    const mockWebhook = {
      id: "webhook-1",
      workspaceId: "ws-1",
      tokenHash: "hashed-token",
      status: "ACTIVE",
    };

    it("should securely look up the active, non-deleted webhook by token hash", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValueOnce(
        mockWebhook as unknown as IncomingWebhook,
      );
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.incomingWebhookEvent.create).mockResolvedValueOnce({
        id: "event-1",
      } as unknown as IncomingWebhookEvent);

      const result = await service.receiveWebhook("test-token", { foo: "bar" }, {});

      expect(prisma.incomingWebhook.findFirst).toHaveBeenCalledWith({
        where: {
          tokenHash: expect.any(String),
          status: "ACTIVE",
          deletedAt: null,
        },
      });
      expect(result.accepted).toBe(true);
      expect(result.eventId).toBe("event-1");
    });

    it("should throw NotFoundException if token is inactive/deleted/invalid", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValueOnce(null);

      await expect(service.receiveWebhook("bad-token", {}, {})).rejects.toThrow(NotFoundException);
    });

    it("should extract externalEventId safely (scalar string/number only, ignoring objects/arrays/booleans)", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValue(
        mockWebhook as unknown as IncomingWebhook,
      );
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValue(null);

      // 1. Valid string eventId
      vi.mocked(prisma.incomingWebhookEvent.create).mockResolvedValueOnce({
        id: "ev-1",
      } as unknown as IncomingWebhookEvent);
      let res = await service.receiveWebhook("token", { eventId: "custom-id" }, {});
      expect(prisma.incomingWebhookEvent.create).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            externalEventId: "custom-id",
            dedupeKey: "external:custom-id",
          }),
        }),
      );

      // 2. Valid number id
      vi.mocked(prisma.incomingWebhookEvent.create).mockResolvedValueOnce({
        id: "ev-2",
      } as unknown as IncomingWebhookEvent);
      res = await service.receiveWebhook("token", { id: 12345 }, {});
      expect(prisma.incomingWebhookEvent.create).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            externalEventId: "12345",
            dedupeKey: "external:12345",
          }),
        }),
      );

      // 3. Ignored object eventId and array id
      vi.mocked(prisma.incomingWebhookEvent.create).mockResolvedValueOnce({
        id: "ev-3",
      } as unknown as IncomingWebhookEvent);
      res = await service.receiveWebhook("token", { eventId: { nested: "obj" }, id: [1, 2] }, {});
      expect(prisma.incomingWebhookEvent.create).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            externalEventId: null,
            dedupeKey: expect.stringMatching(/^payload:/),
          }),
        }),
      );
    });

    it("should format dedupeKey with payload: prefix when externalEventId is missing", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValue(
        mockWebhook as unknown as IncomingWebhook,
      );
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.incomingWebhookEvent.create).mockResolvedValueOnce({
        id: "ev-1",
      } as unknown as IncomingWebhookEvent);

      await service.receiveWebhook("token", { val: "test" }, {});
      expect(prisma.incomingWebhookEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            dedupeKey: expect.stringMatching(/^payload:[a-f0-9]{64}$/),
          }),
        }),
      );
    });

    it("should return DUPLICATE 200 result when event already exists in DB", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValueOnce(
        mockWebhook as unknown as IncomingWebhook,
      );
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValueOnce({
        id: "existing-event-id",
        status: "RECEIVED",
      } as unknown as IncomingWebhookEvent);

      const result = await service.receiveWebhook("token", { eventId: "dup" }, {});

      expect(prisma.incomingWebhookEvent.create).not.toHaveBeenCalled();
      expect(result.duplicate).toBe(true);
      expect(result.eventId).toBe("existing-event-id");
      expect(result.status).toBe("DUPLICATE");
    });

    it("should catch database P2002 unique constraint failure and return duplicate true", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValueOnce(
        mockWebhook as unknown as IncomingWebhook,
      );
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValueOnce(null);

      // Mock create throwing P2002 Error
      const p2002Error = new Prisma.PrismaClientKnownRequestError("Unique fail", {
        code: "P2002",
        clientVersion: "5.0.0",
      });
      vi.mocked(prisma.incomingWebhookEvent.create).mockRejectedValueOnce(p2002Error);

      // Mock second findUnique to return the successfully created concurrent event
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValueOnce({
        id: "concurrent-id",
        status: "RECEIVED",
      } as unknown as IncomingWebhookEvent);

      const result = await service.receiveWebhook("token", { eventId: "concurrent" }, {});

      expect(result.duplicate).toBe(true);
      expect(result.eventId).toBe("concurrent-id");
      expect(result.status).toBe("DUPLICATE");
    });

    it("should strictly preserve webhook workspaceId and ignore different workspaceId in body", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValueOnce(
        mockWebhook as unknown as IncomingWebhook,
      );
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.incomingWebhookEvent.create).mockResolvedValueOnce({
        id: "ev-1",
      } as unknown as IncomingWebhookEvent);

      await service.receiveWebhook("token", { workspaceId: "malicious-ws-id", other: "data" }, {});

      expect(prisma.incomingWebhookEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            workspaceId: "ws-1", // Stays ws-1 from webhook
          }),
        }),
      );
    });

    it("should sanitize headers, remove sensitive headers, and normalize array headers to strings", async () => {
      vi.mocked(prisma.incomingWebhook.findFirst).mockResolvedValueOnce(
        mockWebhook as unknown as IncomingWebhook,
      );
      vi.mocked(prisma.incomingWebhookEvent.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.incomingWebhookEvent.create).mockResolvedValueOnce({
        id: "ev-1",
      } as unknown as IncomingWebhookEvent);

      const rawHeaders = {
        authorization: "Bearer secret-token",
        "X-Api-Key": "secret-key",
        "content-type": "application/json",
        "accept-language": ["pt-BR", "en-US"],
      };

      await service.receiveWebhook("token", {}, rawHeaders as unknown as IncomingHttpHeaders);

      expect(prisma.incomingWebhookEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            headersJson: {
              "content-type": "application/json",
              "accept-language": "pt-BR, en-US", // normalizes array
            },
          }),
        }),
      );
    });
  });
});
