import {
  type Conversation,
  type Message,
  Prisma,
  type WhatsAppAccount,
  prisma,
} from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactsService } from "../contacts/contacts.service";
import type { ParsedInboundMessage } from "./dto/evolution-webhook.dto";
import { WebhooksService } from "./webhooks.service";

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
    whatsAppAccount: { findFirst: vi.fn() },
    $transaction: vi.fn((cb) => cb(prisma)),
    message: { findFirst: vi.fn(), create: vi.fn() },
    conversation: { upsert: vi.fn(), update: vi.fn() },
  },
}));

describe("WebhooksService", () => {
  let service: WebhooksService;
  let contactsServiceMock: { createOrUpdateContact: ReturnType<typeof vi.fn> };

  const validParsed: ParsedInboundMessage = {
    instance: "inst-1",
    providerMessageId: "msg-1",
    phone: "5511999999999",
    remoteJid: "5511999999999@s.whatsapp.net",
    content: "Hello",
    messageType: "TEXT",
    occurredAt: new Date("2026-05-27T10:00:00Z"),
    rawPayload: { event: "messages.upsert" },
    pushName: "User Name",
  };

  beforeEach(async () => {
    contactsServiceMock = {
      createOrUpdateContact: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [WebhooksService, { provide: ContactsService, useValue: contactsServiceMock }],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
    vi.clearAllMocks();
  });

  it("should ignore webhook if account not found (return 202 basically)", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce(null);

    await service.handleInboundMessage(validParsed);

    expect(prisma.whatsAppAccount.findFirst).toHaveBeenCalledWith({
      where: { evolutionInstanceId: "inst-1", provider: "EVOLUTION" },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("should skip if message already exists (idempotency by findFirst)", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      id: "existing-msg-1",
    } as unknown as Message);

    await service.handleInboundMessage(validParsed);

    expect(prisma.message.findFirst).toHaveBeenCalledWith({
      where: { whatsappAccountId: "acc-1", providerMessageId: "msg-1" },
    });
    expect(contactsServiceMock.createOrUpdateContact).not.toHaveBeenCalled();
  });

  it("should ignore concurrent duplicate webhook returning P2002 in message.create", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });
    vi.mocked(prisma.conversation.upsert).mockResolvedValueOnce({
      id: "conv-1",
      providerChatId: "old",
    } as unknown as Conversation);

    // Simulate concurrent unique constraint error on message
    vi.mocked(prisma.message.create).mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "5.0.0",
        meta: { target: ["whatsapp_account_id", "provider_message_id"] },
      }),
    );

    await expect(service.handleInboundMessage(validParsed)).resolves.not.toThrow();

    expect(prisma.conversation.update).not.toHaveBeenCalled();
  });

  it("should throw P2002 if constraint is NOT related to message.create (safeguard)", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });

    // Simulate concurrent unique constraint error on something else
    vi.mocked(prisma.conversation.upsert).mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "5.0.0",
        meta: { target: ["whatsapp_account_id", "contact_id"] },
      }),
    );

    // Should throw because it's not the message constraint
    await expect(service.handleInboundMessage(validParsed)).rejects.toThrow();
  });

  it("should process inbound message fully with conversation upsert", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);

    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
    });

    vi.mocked(prisma.conversation.upsert).mockResolvedValueOnce({
      id: "conv-1",
    } as unknown as Conversation);

    await service.handleInboundMessage(validParsed);

    expect(contactsServiceMock.createOrUpdateContact).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        name: "User Name",
        phone: "5511999999999",
      }),
      prisma,
    );

    expect(prisma.conversation.upsert).toHaveBeenCalledWith({
      where: {
        whatsappAccountId_contactId: {
          whatsappAccountId: "acc-1",
          contactId: "cont-1",
        },
      },
      create: expect.any(Object),
      update: {
        providerChatId: "5511999999999@s.whatsapp.net",
      },
    });

    expect(prisma.message.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: "ws-1",
        conversationId: "conv-1",
        direction: "INBOUND",
        content: "Hello",
      }),
    });

    expect(prisma.conversation.update).toHaveBeenCalledWith({
      where: { id: "conv-1" },
      data: {
        unreadCount: { increment: 1 },
        lastMessageAt: validParsed.occurredAt,
      },
    });
  });
});
