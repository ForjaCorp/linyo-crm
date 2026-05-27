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
import { DealsService } from "../deals/deals.service";
import { LeadEventsService } from "../lead-events/lead-events.service";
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
    whatsAppAccount: { findFirst: vi.fn() },
    $transaction: vi.fn((cb) => cb(prisma)),
    message: { findFirst: vi.fn(), create: vi.fn() },
    conversation: { findFirst: vi.fn(), upsert: vi.fn(), update: vi.fn() },
    pipelineStage: { findFirst: vi.fn() },
  },
}));

describe("WebhooksService", () => {
  let service: WebhooksService;
  let contactsServiceMock: { createOrUpdateContact: ReturnType<typeof vi.fn> };
  let leadEventsServiceMock: { createEvent: ReturnType<typeof vi.fn> };
  let dealsServiceMock: { createOrTouchOpenDeal: ReturnType<typeof vi.fn> };
  let timelineServiceMock: { createEvent: ReturnType<typeof vi.fn> };
  let commWorkspaceMock: { initializeWorkspace: ReturnType<typeof vi.fn> };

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
    contactsServiceMock = { createOrUpdateContact: vi.fn() };
    leadEventsServiceMock = { createEvent: vi.fn() };
    dealsServiceMock = { createOrTouchOpenDeal: vi.fn() };
    timelineServiceMock = { createEvent: vi.fn() };
    commWorkspaceMock = { initializeWorkspace: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: ContactsService, useValue: contactsServiceMock },
        { provide: LeadEventsService, useValue: leadEventsServiceMock },
        { provide: DealsService, useValue: dealsServiceMock },
        { provide: TimelineService, useValue: timelineServiceMock },
        { provide: CommercialWorkspaceInitializationService, useValue: commWorkspaceMock },
      ],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
    vi.clearAllMocks();
  });

  it("should process inbound message fully, creating commercial CRM effects for new interaction", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
      name: "User Name",
    });

    // Simulate new interaction (conversation didn't exist)
    vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);

    vi.mocked(prisma.conversation.upsert).mockResolvedValueOnce({
      id: "conv-1",
      unreadCount: 0,
    } as unknown as Conversation);

    vi.mocked(prisma.message.create).mockResolvedValueOnce({
      id: "msg-1-db",
    } as unknown as Message);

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

    // Assert commercial logic
    expect(commWorkspaceMock.initializeWorkspace).toHaveBeenCalledWith("ws-1", prisma);
    expect(prisma.pipelineStage.findFirst).toHaveBeenCalledWith({
      where: { workspaceId: "ws-1", pipelineId: "pipe-1", key: "new_lead", deletedAt: null },
    });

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

    // And conversation update
    expect(prisma.conversation.update).toHaveBeenCalledWith({
      where: { id: "conv-1" },
      data: { unreadCount: { increment: 1 }, lastMessageAt: validParsed.occurredAt },
    });
  });

  it("should NOT create CRM effects if conversation already existed (even if unreadCount is 0, reentry handled in future phase)", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({
      id: "cont-1",
      name: "User Name",
    });

    // Simulate existing conversation
    vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
      id: "conv-1",
      unreadCount: 0,
    } as unknown as Conversation);

    vi.mocked(prisma.conversation.upsert).mockResolvedValueOnce({
      id: "conv-1",
    } as unknown as Conversation);
    vi.mocked(prisma.message.create).mockResolvedValueOnce({
      id: "msg-1-db",
    } as unknown as Message);

    await service.handleInboundMessage(validParsed);

    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(timelineServiceMock.createEvent).not.toHaveBeenCalled();
  });

  it("should NOT create CRM effects if conversation already existed (subsequent messages in same session)", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });

    // Unread count is 2 -> seller hasn't answered yet -> don't spam lead events
    vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
      id: "conv-1",
      unreadCount: 2,
    } as unknown as Conversation);

    vi.mocked(prisma.conversation.upsert).mockResolvedValueOnce({
      id: "conv-1",
    } as unknown as Conversation);
    vi.mocked(prisma.message.create).mockResolvedValueOnce({
      id: "msg-1-db",
    } as unknown as Message);

    await service.handleInboundMessage(validParsed);

    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(timelineServiceMock.createEvent).not.toHaveBeenCalled();

    // Still updates conversation unreadCount
    expect(prisma.conversation.update).toHaveBeenCalledWith({
      where: { id: "conv-1" },
      data: { unreadCount: { increment: 1 }, lastMessageAt: validParsed.occurredAt },
    });
  });

  it("should NOT create commercial effects if message.create fails by P2002", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
      workspaceId: "ws-1",
    } as unknown as WhatsAppAccount);

    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce(null);
    contactsServiceMock.createOrUpdateContact.mockResolvedValueOnce({ id: "cont-1" });
    vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.conversation.upsert).mockResolvedValueOnce({
      id: "conv-1",
    } as unknown as Conversation);

    vi.mocked(prisma.message.create).mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "5.0.0",
        meta: { target: ["whatsapp_account_id", "provider_message_id"] },
      }),
    );

    await expect(service.handleInboundMessage(validParsed)).resolves.not.toThrow();

    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
    expect(prisma.conversation.update).not.toHaveBeenCalled();
  });

  it("should skip if message already exists (idempotency by findFirst) and do nothing", async () => {
    vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
      id: "acc-1",
    } as unknown as WhatsAppAccount);
    vi.mocked(prisma.message.findFirst).mockResolvedValueOnce({
      id: "existing",
    } as unknown as Message);

    await service.handleInboundMessage(validParsed);

    expect(contactsServiceMock.createOrUpdateContact).not.toHaveBeenCalled();
    expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
    expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
  });
});
