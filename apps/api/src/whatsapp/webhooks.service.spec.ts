import {
  type Conversation,
  type Message,
  type PipelineStage,
  Prisma,
  type WhatsAppAccount,
  prisma,
} from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactsService } from "../contacts/contacts.service";
import { ConversationsService } from "../conversations/conversations.service";
import { DealsService } from "../deals/deals.service";
import { LeadEventsService } from "../lead-events/lead-events.service";
import { MessagesService } from "../messages/messages.service";
import { TimelineService } from "../timeline/timeline.service";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";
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
  let leadEventsServiceMock: { createEvent: ReturnType<typeof vi.fn> };
  let dealsServiceMock: { createOrTouchOpenDeal: ReturnType<typeof vi.fn> };
  let timelineServiceMock: { createEvent: ReturnType<typeof vi.fn> };
  let commWorkspaceMock: { initializeWorkspace: ReturnType<typeof vi.fn> };

  const validParsed: ParsedInboundMessage = {
    event: "messages.upsert",
    instance: "inst-1",
    providerMessageId: "msg-1",
    phone: "5511999999999",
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
    leadEventsServiceMock = { createEvent: vi.fn() };
    dealsServiceMock = { createOrTouchOpenDeal: vi.fn() };
    timelineServiceMock = { createEvent: vi.fn() };
    commWorkspaceMock = { initializeWorkspace: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: ContactsService, useValue: contactsServiceMock },
        { provide: ConversationsService, useValue: conversationsServiceMock },
        { provide: MessagesService, useValue: messagesServiceMock },
        { provide: LeadEventsService, useValue: leadEventsServiceMock },
        { provide: DealsService, useValue: dealsServiceMock },
        { provide: TimelineService, useValue: timelineServiceMock },
        { provide: CommercialWorkspaceInitializationService, useValue: commWorkspaceMock },
      ],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
    vi.clearAllMocks();
  });

  it("should process inbound message fully, creating commercial CRM effects for new conversation+message", async () => {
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

    commWorkspaceMock.initializeWorkspace.mockResolvedValueOnce({ id: "pipe-1" });
    vi.mocked(prisma.pipelineStage.findFirst).mockResolvedValueOnce({
      id: "stage-new",
    } as unknown as PipelineStage);

    leadEventsServiceMock.createEvent.mockResolvedValueOnce({ id: "leadevent-1" });
    dealsServiceMock.createOrTouchOpenDeal.mockResolvedValueOnce({
      deal: { id: "deal-1" },
      touchpoint: { touchpointType: "CREATED_FROM" },
    });

    await service.handleInboundMessage(validParsed);

    expect(commWorkspaceMock.initializeWorkspace).toHaveBeenCalledWith("ws-1", prisma);
    expect(leadEventsServiceMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        contactId: "cont-1",
        ingestionMethod: "WHATSAPP_MESSAGE",
        eventType: "whatsapp_inbound",
      }),
      prisma,
    );
    expect(dealsServiceMock.createOrTouchOpenDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        contactId: "cont-1",
        pipelineId: "pipe-1",
        pipelineStageId: "stage-new",
        leadEventId: "leadevent-1",
      }),
      prisma,
    );
    expect(timelineServiceMock.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        dealId: "deal-1",
        conversationId: "conv-1",
        eventType: "deal.created",
        metadata: expect.objectContaining({ messageId: "msg-1-db" }),
      }),
      prisma,
    );
    expect(contactsServiceMock.createOrUpdateContact).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "User Name",
      }),
    );
    expect(conversationsServiceMock.updateUnreadCount).toHaveBeenCalledWith(
      "conv-1",
      validParsed.occurredAt,
      prisma,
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
    );
    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(timelineServiceMock.createEvent).not.toHaveBeenCalled();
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
    );
    expect(conversationsServiceMock.updateUnreadCount).toHaveBeenCalledWith(
      "conv-1",
      parsedWithoutPushName.occurredAt,
      prisma,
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
    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(timelineServiceMock.createEvent).not.toHaveBeenCalled();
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

    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(timelineServiceMock.createEvent).not.toHaveBeenCalled();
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
    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(timelineServiceMock.createEvent).not.toHaveBeenCalled();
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

    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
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

    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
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
    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(conversationsServiceMock.updateUnreadCount).not.toHaveBeenCalled();
  });
});
