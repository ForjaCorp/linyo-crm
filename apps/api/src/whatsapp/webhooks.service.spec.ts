import {
  type Contact,
  type Conversation,
  type Message,
  type PipelineStage,
  Prisma,
  type WhatsAppAccount,
  prisma,
} from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AutomationsService } from "../automations/automations.service";
import { ContactsService } from "../contacts/contacts.service";
import { ConversationsService } from "../conversations/conversations.service";
import { MessagesService } from "../messages/messages.service";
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
    whatsAppAccount: { findFirst: vi.fn(), update: vi.fn() },
    $transaction: vi.fn((cb) => cb(prisma)),
    pipelineStage: { findFirst: vi.fn() },
    conversation: { update: vi.fn() },
  },
}));

describe("WebhooksService", () => {
  let service: WebhooksService;
  let contactsServiceMock: { createOrUpdateContact: ReturnType<typeof vi.fn> };
  let conversationsServiceMock: {
    upsertConversation: ReturnType<typeof vi.fn>;
    updateUnreadCount: ReturnType<typeof vi.fn>;
    updateLastMessageAt: ReturnType<typeof vi.fn>;
  };
  let messagesServiceMock: {
    findByProviderId: ReturnType<typeof vi.fn>;
    createInboundMessage: ReturnType<typeof vi.fn>;
  };
  let whatsappAccountUpdateMock: ReturnType<typeof vi.fn>;
  let automationsMock: { emit: ReturnType<typeof vi.fn> };

  const validParsed: ParsedInboundMessage = {
    event: "messages.upsert",
    instance: "inst-1",
    providerMessageId: "msg-1",
    phone: "5511999999999",
    whatsappLid: null,
    remoteJid: "5511999999999@s.whatsapp.net",
    content: "Hello",
    messageType: "TEXT",
    occurredAt: new Date("2026-05-27T10:00:00Z"),
    rawPayload: { event: "messages.upsert" },
    pushName: "User Name",
    fromMe: false,
  };

  const fromMeParsed: ParsedInboundMessage = {
    ...validParsed,
    providerMessageId: "msg-from-me-1",
    content: "Oi, tudo bem?",
    fromMe: true,
    pushName: "Vinícius Varjão",
    occurredAt: new Date("2026-05-27T10:05:00Z"),
  };

  const connectionUpdateParsed = {
    event: "connection.update" as const,
    instance: "inst-1",
    state: "open",
    statusReason: 200,
    rawPayload: { event: "connection.update" },
  };

  beforeEach(async () => {
    contactsServiceMock = { createOrUpdateContact: vi.fn() };
    conversationsServiceMock = {
      upsertConversation: vi.fn(),
      updateUnreadCount: vi.fn(),
      updateLastMessageAt: vi.fn(),
    };
    messagesServiceMock = {
      findByProviderId: vi.fn(),
      createInboundMessage: vi.fn(),
    };
    whatsappAccountUpdateMock = vi.mocked(prisma.whatsAppAccount.update);
    automationsMock = { emit: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: ContactsService, useValue: contactsServiceMock },
        { provide: ConversationsService, useValue: conversationsServiceMock },
        { provide: MessagesService, useValue: messagesServiceMock },
        { provide: AutomationsService, useValue: automationsMock },
      ],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
    vi.clearAllMocks();
  });

  it("should process inbound message fully, without creating CRM effects, for new conversation+message", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    // Pre-flight: message does not exist
    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
      name: "User Name",
    });

    // Conversation was created now (new interaction)
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: true,
    });

    // Message was created now
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-1-db" } as Message,
      created: true,
    });

    await service.handleInboundMessage(validParsed);
    expect(contactsServiceMock.createOrUpdateContact).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "User Name",
      }),
      undefined,
      expect.objectContaining({ emitAutomation: false, onCreated: expect.any(Function) }),
    );
    expect(conversationsServiceMock.updateUnreadCount).toHaveBeenCalledWith(
      "conv-1",
      validParsed.occurredAt,
      prisma,
    );
    expect(automationsMock.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        eventType: "MESSAGE_RECEIVED",
        contactId: "cont-1",
        conversationId: "conv-1",
        text: "Hello",
      }),
    );
  });

  it("creates an unnumbered contact and an LID-addressed conversation within the account workspace", async () => {
    const parsedLid: ParsedInboundMessage = {
      ...validParsed,
      phone: null,
      whatsappLid: "123456789012345",
      remoteJid: "123456789012345@lid",
      providerMessageId: "msg-lid-1",
    };
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-a",
      workspaceId: "workspace-a",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);
    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "contact-lid" });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conversation-lid" } as Conversation,
      created: true,
    });
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "message-lid" } as Message,
      created: true,
    });

    await service.handleInboundMessage(parsedLid);

    expect(contactsServiceMock.createOrUpdateContact).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace-a",
        phone: null,
        whatsappLid: "123456789012345",
        name: "User Name",
      }),
      undefined,
      expect.objectContaining({ emitAutomation: false, onCreated: expect.any(Function) }),
    );
    expect(conversationsServiceMock.upsertConversation).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace-a",
        providerChatId: "123456789012345@lid",
      }),
    );
  });

  it("should persist fromMe webhook messages as outbound SENT history without unread or CRM effects", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
      name: "User Name",
    });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: false,
    });
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-from-me-db" } as Message,
      created: true,
    });
    conversationsServiceMock.updateLastMessageAt.mockResolvedValueOnce(undefined);

    await service.handleInboundMessage(fromMeParsed);
    expect(automationsMock.emit).not.toHaveBeenCalled();

    expect(messagesServiceMock.createInboundMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        providerMessageId: "msg-from-me-1",
        direction: "OUTBOUND",
        status: "SENT",
      }),
      prisma,
    );
    expect(conversationsServiceMock.updateLastMessageAt).toHaveBeenCalledWith(
      "conv-1",
      fromMeParsed.occurredAt,
      prisma,
    );
    expect(contactsServiceMock.createOrUpdateContact).toHaveBeenCalledWith(
      expect.objectContaining({
        name: fromMeParsed.phone,
      }),
      undefined,
      expect.objectContaining({ emitAutomation: false, onCreated: expect.any(Function) }),
    );
    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });

  it("should update whatsapp account status when receiving connection updates", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: "DISCONNECTED",
    } as unknown as WhatsAppAccount);
    whatsappAccountUpdateMock.mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    await service.handleConnectionUpdate(connectionUpdateParsed);

    expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
      where: { id: "acc-1" },
      data: { status: "CONNECTED" },
    });
    expect(contactsServiceMock.createOrUpdateContact).not.toHaveBeenCalled();
    expect(messagesServiceMock.createInboundMessage).not.toHaveBeenCalled();
    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });

  it.each([
    ["connecting", "CONNECTING"],
    ["close", "DISCONNECTED"],
    ["refused", "ERROR"],
  ] as const)("should map connection update state %s to %s", async (state, expectedStatus) => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: state === "close" ? "CONNECTED" : "DISCONNECTED",
    } as unknown as WhatsAppAccount);
    whatsappAccountUpdateMock.mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: expectedStatus,
    } as unknown as WhatsAppAccount);

    await service.handleConnectionUpdate({
      ...connectionUpdateParsed,
      state,
    });

    expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
      where: { id: "acc-1" },
      data: { status: expectedStatus },
    });
  });

  it("should fallback to ERROR when connection state is unknown but statusReason exists", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: "DISCONNECTED",
    } as unknown as WhatsAppAccount);
    whatsappAccountUpdateMock.mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: "ERROR",
    } as unknown as WhatsAppAccount);

    await service.handleConnectionUpdate({
      ...connectionUpdateParsed,
      state: "unexpected-state",
      statusReason: 401,
    });

    expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
      where: { id: "acc-1" },
      data: { status: "ERROR" },
    });
  });

  it("should ignore connection updates when the account cannot be found", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce(null);

    await service.handleConnectionUpdate(connectionUpdateParsed);

    expect(prisma.whatsAppAccount.update).not.toHaveBeenCalled();
    expect(contactsServiceMock.createOrUpdateContact).not.toHaveBeenCalled();
    expect(messagesServiceMock.createInboundMessage).not.toHaveBeenCalled();
    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });

  it("should promote a stale DISCONNECTED account to CONNECTED when a valid inbound message arrives", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "DISCONNECTED",
    } as unknown as WhatsAppAccount);
    vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
      id: "acc-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
      name: "User Name",
    });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: false,
    });
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-1-db" } as Message,
      created: true,
    });

    await service.handleInboundMessage(validParsed);

    expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
      where: { id: "acc-1" },
      data: { status: "CONNECTED" },
    });
    expect(messagesServiceMock.createInboundMessage).toHaveBeenCalled();
    expect(conversationsServiceMock.updateUnreadCount).toHaveBeenCalledWith(
      "conv-1",
      validParsed.occurredAt,
      prisma,
    );
  });

  it("should not update a CONNECTED account when a valid inbound message arrives", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
      name: "User Name",
    });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: false,
    });
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-1-db" } as Message,
      created: true,
    });

    await service.handleInboundMessage(validParsed);

    expect(prisma.whatsAppAccount.update).not.toHaveBeenCalled();
    expect(messagesServiceMock.createInboundMessage).toHaveBeenCalled();
  });

  it("should use the phone as fallback name when inbound message has no pushName", async () => {
    const parsedWithoutPushName: ParsedInboundMessage = {
      ...validParsed,
      pushName: undefined,
    };

    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
      name: parsedWithoutPushName.phone,
    });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: false,
    });
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-1-db" } as Message,
      created: true,
    });

    await service.handleInboundMessage(parsedWithoutPushName);

    expect(contactsServiceMock.createOrUpdateContact).toHaveBeenCalledWith(
      expect.objectContaining({
        name: parsedWithoutPushName.phone,
      }),
      undefined,
      expect.objectContaining({ emitAutomation: false, onCreated: expect.any(Function) }),
    );
    expect(conversationsServiceMock.updateUnreadCount).toHaveBeenCalledWith(
      "conv-1",
      parsedWithoutPushName.occurredAt,
      prisma,
    );
  });

  it("emits CONTACT_CREATED once for a new inbound WhatsApp contact after its conversation exists", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      evolutionInstanceId: "inst-1",
      status: "CONNECTED",
    } as WhatsAppAccount);
    contactsServiceMock.createOrUpdateContact.mockImplementationOnce(
      async (_data, _tx, options) => {
        options?.onCreated?.({ id: "cont-1" } as Contact);
        return { id: "cont-1" } as Contact;
      },
    );
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" },
      created: true,
    });
    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-1" } as Message,
      created: true,
    });
    await service.handleInboundMessage(validParsed);
    expect(automationsMock.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "contact-cont-1",
        eventType: "CONTACT_CREATED",
        contactId: "cont-1",
        conversationId: "conv-1",
      }),
    );
    expect(conversationsServiceMock.upsertConversation.mock.invocationCallOrder[0]).toBeLessThan(
      automationsMock.emit.mock.invocationCallOrder[0],
    );
  });

  it("should skip fromMe duplicates by providerMessageId without changing unread or history", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce({ id: "existing" } as Message);

    await service.handleInboundMessage(fromMeParsed);

    expect(contactsServiceMock.createOrUpdateContact).not.toHaveBeenCalled();
    expect(conversationsServiceMock.upsertConversation).not.toHaveBeenCalled();
    expect(messagesServiceMock.createInboundMessage).not.toHaveBeenCalled();
    expect(conversationsServiceMock.updateLastMessageAt).not.toHaveBeenCalled();
    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });

  it("should NOT create CRM effects if conversation already existed (existing conversation, new message)", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });

    // Conversation already existed
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: false,
    });
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-1-db" } as Message,
      created: true,
    });

    await service.handleInboundMessage(validParsed);

    // Still increments unreadCount since message was new
    expect(conversationsServiceMock.updateUnreadCount).toHaveBeenCalledWith(
      "conv-1",
      validParsed.occurredAt,
      prisma,
    );
  });

  it("should still persist the message and skip CRM effects when conversationResult.created is false", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: false,
    });
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: { id: "msg-1-db" } as Message,
      created: true,
    });

    await service.handleInboundMessage(validParsed);

    expect(messagesServiceMock.createInboundMessage).toHaveBeenCalled();
    expect(conversationsServiceMock.updateUnreadCount).toHaveBeenCalledWith(
      "conv-1",
      validParsed.occurredAt,
      prisma,
    );
  });

  it("should NOT create CRM effects and NOT increment unreadCount if message was duplicate (created: false)", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: true,
    });

    // Message was a duplicate (P2002 handled inside MessagesService)
    messagesServiceMock.createInboundMessage.mockResolvedValueOnce({
      message: null,
      created: false,
    });

    await service.handleInboundMessage(validParsed);

    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });

  it("should NOT create commercial effects if message.create fails by P2002 at transaction level", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    messagesServiceMock.findByProviderId.mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });
    conversationsServiceMock.upsertConversation.mockResolvedValueOnce({
      conversation: { id: "conv-1" } as Conversation,
      created: true,
    });

    messagesServiceMock.createInboundMessage.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "5.0.0",
        meta: { target: ["whatsapp_account_id", "provider_message_id"] },
      }),
    );

    await expect(service.handleInboundMessage(validParsed)).resolves.not.toThrow();

    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });

  it("should skip if message already exists (idempotency by findByProviderId) and do nothing", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
      status: "CONNECTED",
    } as unknown as WhatsAppAccount);

    // Pre-flight finds existing message
    messagesServiceMock.findByProviderId.mockResolvedValueOnce({ id: "existing" } as Message);

    await service.handleInboundMessage(validParsed);

    expect(contactsServiceMock.createOrUpdateContact).not.toHaveBeenCalled();
    expect(conversationsServiceMock.upsertConversation).not.toHaveBeenCalled();
    expect(messagesServiceMock.createInboundMessage).not.toHaveBeenCalled();
    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });
});
