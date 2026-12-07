import { type Conversation, type Message, Prisma, prisma } from "@linyo/database";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MessagesService } from "./messages.service";

vi.mock("@linyo/database", () => ({
  Prisma: {
    PrismaClientKnownRequestError: class extends Error {
      code: string;
      meta?: Record<string, unknown>;
      constructor(
        message: string,
        options: { code: string; clientVersion?: string; meta?: Record<string, unknown> },
      ) {
        super(message);
        this.code = options.code;
        this.meta = options.meta;
        this.name = "PrismaClientKnownRequestError";
      }
    },
  },
  prisma: {
    message: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    conversation: {
      findFirst: vi.fn(),
    },
    timelineEvent: {
      create: vi.fn(),
    },
  },
}));

describe("MessagesService", () => {
  let service: MessagesService;

  const baseData = {
    workspaceId: "ws-1",
    whatsappAccountId: "acc-1",
    conversationId: "conv-1",
    contactId: "cont-1",
    providerMessageId: "msg-provider-1",
    messageType: "TEXT" as Message["messageType"],
    content: "Hello",
    rawPayload: { event: "messages.upsert" } as Prisma.InputJsonObject,
    occurredAt: new Date("2026-05-27T10:00:00Z"),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MessagesService],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
    vi.clearAllMocks();
  });

  // ---- createInboundMessage ----

  describe("createInboundMessage", () => {
    it("should create message and return created: true", async () => {
      vi.mocked(prisma.message.create).mockResolvedValueOnce({
        id: "msg-db-1",
      } as unknown as Message);

      const result = await service.createInboundMessage(baseData);

      expect(result.created).toBe(true);
      if (!result.message) {
        throw new Error("Expected created message");
      }
      expect(result.message.id).toBe("msg-db-1");
      expect(vi.mocked(prisma.timelineEvent.create)).toHaveBeenCalledWith({
        data: expect.objectContaining({
          workspaceId: "ws-1",
          contactId: "cont-1",
          conversationId: "conv-1",
          eventType: "message.received",
          title: "Mensagem recebida",
          description: "Hello",
          metadata: { messageId: "msg-db-1" },
        }),
      });
    });

    it("should persist custom direction and status when provided", async () => {
      vi.mocked(prisma.message.create).mockResolvedValueOnce({
        id: "msg-db-2",
        direction: "OUTBOUND",
        status: "SENT",
      } as unknown as Message);

      await service.createInboundMessage({
        ...baseData,
        providerMessageId: "msg-provider-2",
        direction: "OUTBOUND",
        status: "SENT",
      });

      expect(vi.mocked(prisma.message.create)).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            providerMessageId: "msg-provider-2",
            direction: "OUTBOUND",
            status: "SENT",
          }),
        }),
      );
      expect(vi.mocked(prisma.timelineEvent.create)).toHaveBeenCalledWith({
        data: expect.objectContaining({
          eventType: "message.sent",
          title: "Mensagem enviada",
          actorType: "user",
        }),
      });
    });

    it("should return created: false when P2002 on providerMessageId (idempotency)", async () => {
      vi.mocked(prisma.message.create).mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "5.0.0",
          meta: { target: ["whatsapp_account_id", "provider_message_id"] },
        }),
      );

      vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
        id: "existing-msg",
      } as unknown as Message);

      const result = await service.createInboundMessage(baseData);

      expect(result.created).toBe(false);
      if (!result.message) {
        throw new Error("Expected existing message");
      }
      expect(result.message.id).toBe("existing-msg");
    });

    it("should return created: false and message: null when P2002 occurs and the existing message cannot be re-read", async () => {
      vi.mocked(prisma.message.create).mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "5.0.0",
          meta: { target: ["whatsapp_account_id", "provider_message_id"] },
        }),
      );

      vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);

      const result = await service.createInboundMessage(baseData);

      expect(result.created).toBe(false);
      expect(result.message).toBeNull();
    });

    it("should re-throw P2002 on a non-providerMessageId constraint", async () => {
      vi.mocked(prisma.message.create).mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "5.0.0",
          meta: { target: ["some_other_unique_field"] },
        }),
      );

      await expect(service.createInboundMessage(baseData)).rejects.toThrow(
        Prisma.PrismaClientKnownRequestError,
      );
    });

    it("should throw BadRequestException when workspaceId is missing", async () => {
      await expect(service.createInboundMessage({ ...baseData, workspaceId: "" })).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ---- createOutboundTextMessage ----

  describe("createOutboundTextMessage", () => {
    it("should create an outbound PENDING message", async () => {
      vi.mocked(prisma.message.create).mockResolvedValueOnce({
        id: "outbound-1",
        status: "PENDING",
        direction: "OUTBOUND",
      } as unknown as Message);

      const result = await service.createOutboundTextMessage({
        workspaceId: "ws-1",
        whatsappAccountId: "acc-1",
        conversationId: "conv-1",
        contactId: "cont-1",
        senderUserId: "user-1",
        content: "Olá!",
        occurredAt: new Date("2026-05-27T11:00:00Z"),
      });

      expect(result.id).toBe("outbound-1");
      expect(vi.mocked(prisma.message.create)).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            workspaceId: "ws-1",
            whatsappAccountId: "acc-1",
            conversationId: "conv-1",
            contactId: "cont-1",
            senderUserId: "user-1",
            direction: "OUTBOUND",
            messageType: "TEXT",
            content: "Olá!",
            status: "PENDING",
          }),
        }),
      );
    });
  });

  // ---- markMessageSent ----

  describe("markMessageSent", () => {
    it("should mark a message as SENT", async () => {
      vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
        id: "msg-1",
        workspaceId: "ws-1",
        contactId: "cont-1",
        conversationId: "conv-1",
        content: "Olá!",
        providerMessageId: null,
        rawPayload: null,
      } as unknown as Message);
      vi.mocked(prisma.message.update).mockResolvedValueOnce({
        id: "msg-1",
        status: "SENT",
      } as unknown as Message);

      const result = await service.markMessageSent("ws-1", "msg-1", "provider-1", {
        key: { id: "provider-1" },
      } as Prisma.InputJsonValue);

      expect(vi.mocked(prisma.message.update)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "msg-1" },
          data: expect.objectContaining({
            status: "SENT",
            providerMessageId: "provider-1",
            failureReason: null,
          }),
        }),
      );
      expect(result.status).toBe("SENT");
      expect(vi.mocked(prisma.timelineEvent.create)).toHaveBeenCalledWith({
        data: expect.objectContaining({
          workspaceId: "ws-1",
          contactId: "cont-1",
          conversationId: "conv-1",
          eventType: "message.sent",
          actorType: "system",
        }),
      });
    });
  });

  // ---- markMessageFailed ----

  describe("markMessageFailed", () => {
    it("should mark a message as FAILED", async () => {
      vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
        id: "msg-1",
        workspaceId: "ws-1",
        contactId: "cont-1",
        conversationId: "conv-1",
        content: "Olá!",
        rawPayload: null,
      } as unknown as Message);
      vi.mocked(prisma.message.update).mockResolvedValueOnce({
        id: "msg-1",
        status: "FAILED",
      } as unknown as Message);

      const result = await service.markMessageFailed("ws-1", "msg-1", "Falha no envio");

      expect(vi.mocked(prisma.message.update)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "msg-1" },
          data: expect.objectContaining({
            status: "FAILED",
            failureReason: "Falha no envio",
          }),
        }),
      );
      expect(result.status).toBe("FAILED");
      expect(vi.mocked(prisma.timelineEvent.create)).toHaveBeenCalledWith({
        data: expect.objectContaining({
          workspaceId: "ws-1",
          contactId: "cont-1",
          conversationId: "conv-1",
          eventType: "message.failed",
          title: "Falha no envio da mensagem",
          description: "Falha no envio",
        }),
      });
    });
  });

  // ---- listMessages ----

  describe("listMessages", () => {
    it("should list messages for a valid workspace+conversation", async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValueOnce([
        { id: "m1" } as unknown as Message,
        { id: "m2" } as unknown as Message,
      ]);
      vi.mocked(prisma.message.count).mockResolvedValueOnce(2);

      const result = await service.listMessages({
        workspaceId: "ws-1",
        conversationId: "conv-1",
      });

      expect(result.items).toHaveLength(2);
      expect(vi.mocked(prisma.message.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            workspaceId: "ws-1",
            conversationId: "conv-1",
          }),
          orderBy: { occurredAt: "desc" },
        }),
      );
    });

    it("should reverse descending database order back to ascending output order", async () => {
      vi.mocked(prisma.message.findMany).mockResolvedValueOnce([
        { id: "m2" } as unknown as Message,
        { id: "m1" } as unknown as Message,
      ]);
      vi.mocked(prisma.message.count).mockResolvedValueOnce(2);

      const result = await service.listMessages({
        workspaceId: "ws-1",
        conversationId: "conv-1",
      });

      expect(result.items.map((message) => message.id)).toEqual(["m1", "m2"]);
    });

    it("should throw BadRequestException when workspaceId is missing", async () => {
      await expect(
        service.listMessages({ workspaceId: "", conversationId: "conv-1" }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ---- assertConversationBelongsToWorkspace ----

  describe("assertConversationBelongsToWorkspace", () => {
    it("should pass when conversation belongs to workspace", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
      } as unknown as Conversation);

      await expect(
        service.assertConversationBelongsToWorkspace("conv-1", "ws-1"),
      ).resolves.not.toThrow();
    });

    it("should throw NotFoundException when conversation belongs to another workspace", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);

      await expect(
        service.assertConversationBelongsToWorkspace("conv-1", "ws-other"),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
