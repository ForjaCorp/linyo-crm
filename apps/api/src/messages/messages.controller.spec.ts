import { type Conversation, WorkspaceRole } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { ConversationsService } from "../conversations/conversations.service";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { MessagesController } from "./messages.controller";
import { MessagesService } from "./messages.service";
import { WhatsappOutboundQueueService } from "./whatsapp-outbound.queue";

describe("MessagesController", () => {
  let controller: MessagesController;
  let messagesServiceMock: {
    listMessages: ReturnType<typeof vi.fn>;
    createOutboundTextMessage: ReturnType<typeof vi.fn>;
    markMessageFailed: ReturnType<typeof vi.fn>;
  };
  let conversationsServiceMock: {
    getConversationById: ReturnType<typeof vi.fn>;
    assignConversation: ReturnType<typeof vi.fn>;
  };
  let queueServiceMock: {
    enqueueMessage: ReturnType<typeof vi.fn>;
  };

  const mockWorkspace = { id: "ws-1" };
  const mockUser = { id: "user-1" };
  const mockMembership = { role: WorkspaceRole.SELLER };
  const mockConversation = {
    id: "conv-1",
    workspaceId: "ws-1",
    whatsappAccountId: "acc-1",
    contactId: "cont-1",
    assigneeId: null,
  } as Conversation;

  beforeEach(async () => {
    messagesServiceMock = {
      listMessages: vi.fn(),
      createOutboundTextMessage: vi.fn(),
      markMessageFailed: vi.fn(),
    };
    conversationsServiceMock = {
      getConversationById: vi.fn(),
      assignConversation: vi.fn(),
    };
    queueServiceMock = {
      enqueueMessage: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MessagesController],
      providers: [
        { provide: MessagesService, useValue: messagesServiceMock },
        { provide: ConversationsService, useValue: conversationsServiceMock },
        { provide: WhatsappOutboundQueueService, useValue: queueServiceMock },
      ],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .overrideGuard(WorkspaceGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .compile();

    controller = module.get<MessagesController>(MessagesController);
  });

  it("should create an outbound PENDING message and enqueue a job", async () => {
    messagesServiceMock.createOutboundTextMessage.mockResolvedValueOnce({
      id: "msg-1",
      status: "PENDING",
    });
    queueServiceMock.enqueueMessage.mockResolvedValueOnce({ id: "job-1" });
    conversationsServiceMock.getConversationById.mockResolvedValueOnce(mockConversation);

    const result = await controller.createOutboundMessage(
      "conv-1",
      mockWorkspace as never,
      mockUser as never,
      { membership: mockMembership } as never,
      { text: "Olá, cliente!" },
    );

    expect(conversationsServiceMock.getConversationById).toHaveBeenCalledWith(
      "conv-1",
      "ws-1",
      "user-1",
      WorkspaceRole.SELLER,
    );
    expect(messagesServiceMock.createOutboundTextMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        whatsappAccountId: "acc-1",
        conversationId: "conv-1",
        contactId: "cont-1",
        senderUserId: "user-1",
        content: "Olá, cliente!",
      }),
    );
    expect(conversationsServiceMock.assignConversation).toHaveBeenCalledWith(
      "conv-1",
      "ws-1",
      "user-1",
      WorkspaceRole.SELLER,
      "user-1",
    );
    expect(queueServiceMock.enqueueMessage).toHaveBeenCalledWith({
      messageId: "msg-1",
      workspaceId: "ws-1",
    });
    expect(result.id).toBe("msg-1");
  });

  it("should reject empty text", async () => {
    await expect(
      controller.createOutboundMessage(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { text: "   " },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("should block a conversation without access", async () => {
    conversationsServiceMock.getConversationById.mockRejectedValueOnce(
      new BadRequestException("Conversa não encontrada"),
    );

    await expect(
      controller.createOutboundMessage(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { text: "Olá" },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("should mark message as failed when enqueueing the job fails", async () => {
    messagesServiceMock.createOutboundTextMessage.mockResolvedValueOnce({
      id: "msg-1",
      status: "PENDING",
    });
    conversationsServiceMock.getConversationById.mockResolvedValueOnce(mockConversation);
    queueServiceMock.enqueueMessage.mockRejectedValueOnce(new Error("Redis down"));
    messagesServiceMock.markMessageFailed.mockResolvedValueOnce({
      id: "msg-1",
      status: "FAILED",
    });

    await expect(
      controller.createOutboundMessage(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { text: "Olá" },
      ),
    ).rejects.toThrow("Redis down");

    expect(messagesServiceMock.markMessageFailed).toHaveBeenCalledWith(
      "ws-1",
      "msg-1",
      "Não foi possível enfileirar a mensagem para envio no WhatsApp",
    );
  });
});
