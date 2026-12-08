import {
  type Contact,
  type Conversation,
  ConversationStatus,
  type Deal,
  type Message,
  type PipelineStage,
  Prisma,
  type TimelineEvent,
  type WhatsAppAccount,
  type WorkspaceMember,
  WorkspaceRole,
  prisma,
} from "@linyo/database";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import type { Job } from "bullmq";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DealsService } from "../deals/deals.service";
import { LeadEventsService } from "../lead-events/lead-events.service";
import { MessagesService } from "../messages/messages.service";
import { WhatsappOutboundQueueService } from "../messages/whatsapp-outbound.queue";
import { TimelineService } from "../timeline/timeline.service";
import { CommercialWorkspaceInitializationService } from "../workspaces/commercial-workspace-initialization.service";
import { ConversationsService } from "./conversations.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      conversation: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      workspaceMember: {
        findUnique: vi.fn(),
      },
      deal: {
        findFirst: vi.fn(),
      },
      timelineEvent: {
        create: vi.fn(),
      },
      contact: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      whatsAppAccount: {
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      pipelineStage: {
        findFirst: vi.fn(),
      },
      messageTemplate: { findMany: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
      $transaction: vi.fn(async (cb) => cb(prisma)),
    },
  };
});

describe("ConversationsService", () => {
  let service: ConversationsService;
  let dealsServiceMock: { createOrTouchOpenDeal: ReturnType<typeof vi.fn> };
  let leadEventsServiceMock: { createEvent: ReturnType<typeof vi.fn> };
  let timelineServiceMock: { createEvent: ReturnType<typeof vi.fn> };
  let commWorkspaceMock: { initializeWorkspace: ReturnType<typeof vi.fn> };
  let messagesServiceMock: {
    createOutboundTextMessage: ReturnType<typeof vi.fn>;
    markMessageFailed: ReturnType<typeof vi.fn>;
  };
  let queueMock: { enqueueMessage: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    dealsServiceMock = { createOrTouchOpenDeal: vi.fn() };
    leadEventsServiceMock = { createEvent: vi.fn() };
    timelineServiceMock = { createEvent: vi.fn() };
    commWorkspaceMock = { initializeWorkspace: vi.fn() };
    messagesServiceMock = {
      createOutboundTextMessage: vi.fn(),
      markMessageFailed: vi.fn(),
    };
    queueMock = { enqueueMessage: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: DealsService, useValue: dealsServiceMock },
        { provide: LeadEventsService, useValue: leadEventsServiceMock },
        { provide: TimelineService, useValue: timelineServiceMock },
        { provide: CommercialWorkspaceInitializationService, useValue: commWorkspaceMock },
        { provide: MessagesService, useValue: messagesServiceMock },
        { provide: WhatsappOutboundQueueService, useValue: queueMock },
      ],
    }).compile();

    service = module.get<ConversationsService>(ConversationsService);
    vi.resetAllMocks();
    // biome-ignore lint/suspicious/noExplicitAny: required for mock injection
    vi.mocked(prisma.$transaction).mockImplementation(async (cb: any) => cb(prisma));
  });

  it("lists only active quick replies from the current workspace", async () => {
    vi.mocked(prisma.messageTemplate.findMany).mockResolvedValueOnce([]);
    await service.listQuickReplies("workspace-a");
    expect(prisma.messageTemplate.findMany).toHaveBeenCalledWith({
      where: { workspaceId: "workspace-a", isActive: true, deletedAt: null },
      orderBy: { name: "asc" },
    });
  });

  it("does not delete a quick reply outside the current workspace", async () => {
    vi.mocked(prisma.messageTemplate.updateMany).mockResolvedValueOnce({ count: 0 } as never);
    await expect(service.deleteQuickReply("reply-from-b", "workspace-a")).rejects.toThrow(
      "Resposta rápida não encontrada",
    );
    expect(prisma.messageTemplate.updateMany).toHaveBeenCalledWith({
      where: { id: "reply-from-b", workspaceId: "workspace-a", deletedAt: null },
      data: { isActive: false, deletedAt: expect.any(Date) },
    });
  });

  // ---- upsertConversation ----

  describe("upsertConversation", () => {
    const baseData = {
      workspaceId: "ws-1",
      whatsappAccountId: "acc-1",
      contactId: "cont-1",
      providerChatId: "5511999999999@s.whatsapp.net",
    };

    it("should return created: true when conversation did not exist", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);
      vi.mocked(prisma.conversation.create).mockResolvedValueOnce({
        id: "conv-1",
        providerChatId: baseData.providerChatId,
      } as unknown as Conversation);

      const result = await service.upsertConversation(baseData);

      expect(result.created).toBe(true);
      expect(result.conversation.id).toBe("conv-1");
      expect(vi.mocked(prisma.conversation.create)).toHaveBeenCalledOnce();
    });

    it("should return created: false when conversation already existed", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        providerChatId: baseData.providerChatId,
      } as unknown as Conversation);

      const result = await service.upsertConversation(baseData);

      expect(result.created).toBe(false);
      expect(result.conversation.id).toBe("conv-1");
      // create() must NOT be called when conversation already exists
      expect(vi.mocked(prisma.conversation.create)).not.toHaveBeenCalled();
    });

    it("should update providerChatId and return created: false when chatId changed", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        providerChatId: "old-chat-id@s.whatsapp.net",
      } as unknown as Conversation);
      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
        providerChatId: baseData.providerChatId,
      } as unknown as Conversation);

      const result = await service.upsertConversation(baseData);

      expect(result.created).toBe(false);
      expect(vi.mocked(prisma.conversation.update)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "conv-1" },
          data: { providerChatId: baseData.providerChatId },
        }),
      );
    });

    it("should recover from P2002 and return the winning conversation as created: false", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);
      const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "5.0.0",
        meta: { target: ["whatsapp_account_id", "contact_id"] },
      });
      vi.mocked(prisma.conversation.create).mockRejectedValueOnce(p2002);
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        providerChatId: baseData.providerChatId,
      } as unknown as Conversation);

      const result = await service.upsertConversation(baseData);

      expect(result.created).toBe(false);
      expect(result.conversation.id).toBe("conv-1");
      expect(vi.mocked(prisma.conversation.create)).toHaveBeenCalledOnce();
      expect(vi.mocked(prisma.conversation.findFirst)).toHaveBeenCalledTimes(2);
    });

    it("should throw BadRequestException when workspaceId is missing", async () => {
      await expect(service.upsertConversation({ ...baseData, workspaceId: "" })).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ---- updateLastMessageAt ----

  describe("updateLastMessageAt", () => {
    it("should update only lastMessageAt", async () => {
      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
      } as unknown as Conversation);

      await service.updateLastMessageAt("conv-1", new Date("2026-05-27T12:00:00Z"));

      expect(vi.mocked(prisma.conversation.update)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "conv-1" },
          data: {
            lastMessageAt: new Date("2026-05-27T12:00:00Z"),
          },
        }),
      );
    });
  });

  // ---- listConversations ----

  describe("listConversations", () => {
    it("ADMIN sees all workspace conversations", async () => {
      vi.mocked(prisma.conversation.findMany).mockResolvedValueOnce([
        { id: "conv-a", assigneeId: "user-other" } as unknown as Conversation,
        { id: "conv-b", assigneeId: null } as unknown as Conversation,
      ]);
      vi.mocked(prisma.conversation.count).mockResolvedValueOnce(2);

      const result = await service.listConversations({
        workspaceId: "ws-1",
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
      });

      expect(result.items).toHaveLength(2);
      // ADMIN filter: no OR clause
      expect(vi.mocked(prisma.conversation.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { workspaceId: "ws-1" },
        }),
      );
    });

    it("MANAGER sees all workspace conversations", async () => {
      vi.mocked(prisma.conversation.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.conversation.count).mockResolvedValueOnce(0);

      await service.listConversations({
        workspaceId: "ws-1",
        userId: "user-1",
        role: WorkspaceRole.MANAGER,
      });

      expect(vi.mocked(prisma.conversation.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { workspaceId: "ws-1" },
        }),
      );
    });

    it("SELLER sees own assigned conversations", async () => {
      vi.mocked(prisma.conversation.findMany).mockResolvedValueOnce([
        { id: "conv-mine", assigneeId: "seller-1" } as unknown as Conversation,
      ]);
      vi.mocked(prisma.conversation.count).mockResolvedValueOnce(1);

      const result = await service.listConversations({
        workspaceId: "ws-1",
        userId: "seller-1",
        role: WorkspaceRole.SELLER,
      });

      expect(result.items).toHaveLength(1);
      expect(vi.mocked(prisma.conversation.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            workspaceId: "ws-1",
            OR: [{ assigneeId: "seller-1" }, { assigneeId: null }],
          }),
        }),
      );
    });

    it("SELLER sees unassigned conversations (shared queue)", async () => {
      vi.mocked(prisma.conversation.findMany).mockResolvedValueOnce([
        { id: "conv-unassigned", assigneeId: null } as unknown as Conversation,
      ]);
      vi.mocked(prisma.conversation.count).mockResolvedValueOnce(1);

      const result = await service.listConversations({
        workspaceId: "ws-1",
        userId: "seller-1",
        role: WorkspaceRole.SELLER,
      });

      expect(result.items).toHaveLength(1);
    });

    it("SELLER does NOT see conversations assigned to another seller", async () => {
      vi.mocked(prisma.conversation.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.conversation.count).mockResolvedValueOnce(0);

      const result = await service.listConversations({
        workspaceId: "ws-1",
        userId: "seller-1",
        role: WorkspaceRole.SELLER,
      });

      expect(result.items).toHaveLength(0);
      // Verify OR clause excludes other-seller conversations
      expect(vi.mocked(prisma.conversation.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ assigneeId: "seller-1" }, { assigneeId: null }],
          }),
        }),
      );
    });

    it("should filter by contactId", async () => {
      vi.mocked(prisma.conversation.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.conversation.count).mockResolvedValueOnce(0);

      await service.listConversations({
        workspaceId: "ws-1",
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
        contactId: "contact-abc",
      });

      expect(vi.mocked(prisma.conversation.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            workspaceId: "ws-1",
            contactId: "contact-abc",
          }),
        }),
      );
    });

    it("should filter by conversationId", async () => {
      vi.mocked(prisma.conversation.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.conversation.count).mockResolvedValueOnce(0);

      await service.listConversations({
        workspaceId: "ws-1",
        userId: "user-1",
        role: WorkspaceRole.ADMIN,
        conversationId: "conv-xyz",
      });

      expect(vi.mocked(prisma.conversation.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            workspaceId: "ws-1",
            id: "conv-xyz",
          }),
        }),
      );
    });
  });

  // ---- getConversationById ----

  describe("getConversationById", () => {
    it("should return conversation for ADMIN in same workspace", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
      } as unknown as Conversation);

      const conv = await service.getConversationById(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.ADMIN,
      );
      expect(conv.id).toBe("conv-1");
    });

    it("should throw NotFoundException for conversation from another workspace", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);

      await expect(
        service.getConversationById("conv-other", "ws-1", "user-1", WorkspaceRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });

    it("SELLER cannot access conversation assigned to another seller", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);

      await expect(
        service.getConversationById("conv-other-seller", "ws-1", "seller-1", WorkspaceRole.SELLER),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ---- markAsRead ----

  describe("markAsRead", () => {
    it("read zera unreadCount for authorized user", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        unreadCount: 5,
      } as unknown as Conversation);

      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
        unreadCount: 0,
      } as unknown as Conversation);

      const result = await service.markAsRead("conv-1", "ws-1", "user-1", WorkspaceRole.ADMIN);

      expect(result.unreadCount).toBe(0);
      expect(vi.mocked(prisma.conversation.update)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "conv-1" },
          data: { unreadCount: 0 },
        }),
      );
    });

    it("read bloqueia cross-workspace and throws NotFoundException", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);

      await expect(
        service.markAsRead("conv-other", "ws-1", "user-1", WorkspaceRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
      expect(vi.mocked(prisma.conversation.update)).not.toHaveBeenCalled();
    });
  });

  // ---- assignConversation ----

  describe("assignConversation", () => {
    it("seller assume conversa sem responsável para si mesmo", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        assigneeId: null,
        contactId: "cont-1",
      } as unknown as Conversation);

      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
        assigneeId: "seller-1",
      } as unknown as Conversation);

      vi.mocked(prisma.timelineEvent.create).mockResolvedValueOnce({} as unknown as TimelineEvent);

      const result = await service.assignConversation(
        "conv-1",
        "ws-1",
        "seller-1",
        WorkspaceRole.SELLER,
        "seller-1",
      );

      expect(result.assigneeId).toBe("seller-1");
      expect(vi.mocked(prisma.conversation.update)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "conv-1" },
          data: { assigneeId: "seller-1" },
        }),
      );
      expect(vi.mocked(prisma.timelineEvent.create)).toHaveBeenCalled();
    });

    it("seller não atribui para terceiros and throws ForbiddenException", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        assigneeId: null,
      } as unknown as Conversation);

      await expect(
        service.assignConversation(
          "conv-1",
          "ws-1",
          "seller-1",
          WorkspaceRole.SELLER,
          "seller-other",
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(vi.mocked(prisma.conversation.update)).not.toHaveBeenCalled();
    });

    it("seller não remove assignee and throws ForbiddenException", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        assigneeId: null, // Even for unassigned, assigneeId must match userId (cannot be null)
      } as unknown as Conversation);

      await expect(
        service.assignConversation("conv-1", "ws-1", "seller-1", WorkspaceRole.SELLER, null),
      ).rejects.toThrow(ForbiddenException);
    });

    it("seller não altera conversa atribuída a outro seller (throws NotFoundException from guard)", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);

      await expect(
        service.assignConversation(
          "conv-other",
          "ws-1",
          "seller-1",
          WorkspaceRole.SELLER,
          "seller-1",
        ),
      ).rejects.toThrow(NotFoundException);
      expect(vi.mocked(prisma.conversation.update)).not.toHaveBeenCalled();
    });

    it("admin/manager atribui conversa a membro ativo", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        assigneeId: null,
        contactId: "cont-1",
      } as unknown as Conversation);

      vi.mocked(prisma.workspaceMember.findUnique).mockResolvedValueOnce({
        userId: "seller-active",
        status: "active",
      } as unknown as WorkspaceMember);

      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
        assigneeId: "seller-active",
      } as unknown as Conversation);

      const result = await service.assignConversation(
        "conv-1",
        "ws-1",
        "admin-1",
        WorkspaceRole.ADMIN,
        "seller-active",
      );

      expect(result.assigneeId).toBe("seller-active");
      expect(vi.mocked(prisma.workspaceMember.findUnique)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            workspaceId_userId: {
              workspaceId: "ws-1",
              userId: "seller-active",
            },
          },
        }),
      );
    });

    it("admin/manager remove atribuição", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        assigneeId: "seller-active",
        contactId: "cont-1",
      } as unknown as Conversation);

      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
        assigneeId: null,
      } as unknown as Conversation);

      const result = await service.assignConversation(
        "conv-1",
        "ws-1",
        "admin-1",
        WorkspaceRole.ADMIN,
        null,
      );

      expect(result.assigneeId).toBeNull();
      expect(vi.mocked(prisma.workspaceMember.findUnique)).not.toHaveBeenCalled();
    });
  });

  // ---- updateStatus ----

  describe("updateStatus", () => {
    it("status aceita OPEN, ARCHIVED, RESOLVED", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        status: "OPEN",
      } as unknown as Conversation);

      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
        status: "ARCHIVED",
      } as unknown as Conversation);

      const result = await service.updateStatus(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.ADMIN,
        "ARCHIVED",
      );

      expect(result.status).toBe("ARCHIVED");
      expect(vi.mocked(prisma.conversation.update)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "conv-1" },
          data: { status: "ARCHIVED" },
        }),
      );
    });

    it("status rejeita valor inválido and throws BadRequestException", async () => {
      await expect(
        service.updateStatus(
          "conv-1",
          "ws-1",
          "user-1",
          WorkspaceRole.ADMIN,
          "INVALID" as unknown as ConversationStatus,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(vi.mocked(prisma.conversation.update)).not.toHaveBeenCalled();
    });
  });

  // ---- qualifyConversation ----

  describe("qualifyConversation", () => {
    it("qualifica conversa sem deal aberto e cria LeadEvent + Deal", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        contactId: "cont-1",
      } as unknown as Conversation);

      vi.mocked(prisma.contact.findUnique).mockResolvedValueOnce({
        id: "cont-1",
        name: "User Name",
      } as unknown as Contact);

      commWorkspaceMock.initializeWorkspace.mockResolvedValueOnce({ id: "pipe-1" });

      vi.mocked(prisma.pipelineStage.findFirst).mockResolvedValueOnce({
        id: "stage-new",
      } as unknown as PipelineStage);

      leadEventsServiceMock.createEvent.mockResolvedValueOnce({ id: "leadevent-1" });

      dealsServiceMock.createOrTouchOpenDeal.mockResolvedValueOnce({
        deal: { id: "deal-1" },
        touchpoint: { touchpointType: "CREATED_FROM" },
      });

      const result = await service.qualifyConversation(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.ADMIN,
      );

      expect(result.deal.id).toBe("deal-1");
      expect(result.alreadyQualified).toBe(false);

      expect(leadEventsServiceMock.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          workspaceId: "ws-1",
          contactId: "cont-1",
          ingestionMethod: "WHATSAPP_MESSAGE",
          eventType: "whatsapp_inbox_qualified",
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
          title: "Negócio via WhatsApp (User Name)",
        }),
        prisma,
      );

      expect(timelineServiceMock.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: "deal.created",
          title: "Oportunidade qualificada",
        }),
        prisma,
      );
    });

    it("se deal aberto já existe, não cria duplicado e retorna deal existente imediatamente sem criar eventos", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
        id: "conv-1",
        workspaceId: "ws-1",
        contactId: "cont-1",
      } as unknown as Conversation);

      vi.mocked(prisma.contact.findUnique).mockResolvedValueOnce({
        id: "cont-1",
        name: "User Name",
      } as unknown as Contact);

      commWorkspaceMock.initializeWorkspace.mockResolvedValueOnce({ id: "pipe-1" });

      vi.mocked(prisma.pipelineStage.findFirst).mockResolvedValueOnce({
        id: "stage-new",
      } as unknown as PipelineStage);

      // Mocks the existing open deal
      vi.mocked(prisma.deal.findFirst).mockResolvedValueOnce({
        id: "deal-existing",
      } as unknown as Deal);

      const result = await service.qualifyConversation(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.ADMIN,
      );

      expect(result.deal.id).toBe("deal-existing");
      expect(result.alreadyQualified).toBe(true);

      // Verify no events were created
      expect(leadEventsServiceMock.createEvent).not.toHaveBeenCalled();
      expect(dealsServiceMock.createOrTouchOpenDeal).not.toHaveBeenCalled();
      expect(timelineServiceMock.createEvent).not.toHaveBeenCalled();
    });

    it("conversa inexistente ou de outro workspace retorna 404", async () => {
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);

      await expect(
        service.qualifyConversation("conv-1", "ws-2", "user-1", WorkspaceRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ---- startConversation ----

  describe("startConversation", () => {
    const startParams = {
      workspaceId: "ws-1",
      userId: "user-1",
      role: WorkspaceRole.ADMIN,
      contactId: "cont-1",
      whatsappAccountId: "acc-1",
      content: "Hello",
    };

    it("should start conversation, create outbound message and enqueue it", async () => {
      // 1. Mock Contact validation
      vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
        id: "cont-1",
        phoneE164: "+5511999999999",
      } as unknown as Contact);

      // 2. Mock WhatsAppAccount validation
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);

      // 3. Mock Upsert Conversation findFirst
      vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce(null);
      vi.mocked(prisma.conversation.create).mockResolvedValueOnce({
        id: "conv-1",
        providerChatId: "5511999999999@s.whatsapp.net",
      } as unknown as Conversation);

      // 4. Mock Outbound Message creation
      messagesServiceMock.createOutboundTextMessage.mockResolvedValueOnce({
        id: "msg-1",
        occurredAt: new Date(),
      } as unknown as Message);

      // 5. Mock updateLastMessageAt
      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({} as unknown as Conversation);

      // 6. Mock Queue
      queueMock.enqueueMessage.mockResolvedValueOnce({ id: "job-1" } as unknown as Job);

      const result = await service.startConversation(startParams);

      expect(result).toEqual({ conversationId: "conv-1", messageId: "msg-1" });
      expect(vi.mocked(prisma.contact.findFirst)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "cont-1", workspaceId: "ws-1", deletedAt: null },
        }),
      );
      expect(vi.mocked(prisma.whatsAppAccount.findFirst)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "acc-1", workspaceId: "ws-1" },
        }),
      );
      expect(messagesServiceMock.createOutboundTextMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          workspaceId: "ws-1",
          whatsappAccountId: "acc-1",
          conversationId: "conv-1",
          contactId: "cont-1",
          senderUserId: "user-1",
          content: "Hello",
        }),
      );
      expect(queueMock.enqueueMessage).toHaveBeenCalledWith({
        messageId: "msg-1",
        workspaceId: "ws-1",
      });
    });

    it("should throw NotFoundException if contact does not exist", async () => {
      vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);

      await expect(service.startConversation(startParams)).rejects.toThrow(NotFoundException);
    });

    it("prevents a seller from starting a conversation with another seller's contact", async () => {
      vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);

      await expect(
        service.startConversation({ ...startParams, role: WorkspaceRole.SELLER }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.contact.findFirst).toHaveBeenCalledWith({
        where: {
          id: "cont-1",
          workspaceId: "ws-1",
          deletedAt: null,
          ownerId: "user-1",
        },
      });
      expect(messagesServiceMock.createOutboundTextMessage).not.toHaveBeenCalled();
      expect(queueMock.enqueueMessage).not.toHaveBeenCalled();
    });

    it("should throw BadRequestException if contact has no phone", async () => {
      vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
        id: "cont-1",
        phoneE164: "",
      } as unknown as Contact);

      await expect(service.startConversation(startParams)).rejects.toThrow(BadRequestException);
    });

    it("should throw NotFoundException if whatsapp account does not exist", async () => {
      vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
        id: "cont-1",
        phoneE164: "+5511999999999",
      } as unknown as Contact);
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce(null);

      await expect(service.startConversation(startParams)).rejects.toThrow(NotFoundException);
    });

    it("should throw BadRequestException if whatsapp account is not connected", async () => {
      vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
        id: "cont-1",
        phoneE164: "+5511999999999",
      } as unknown as Contact);
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);

      await expect(service.startConversation(startParams)).rejects.toThrow(BadRequestException);
    });
  });
});
