import { type Conversation, WorkspaceRole } from "@linyo/database";
import { BadRequestException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { ConversationsController } from "./conversations.controller";
import { ConversationsService } from "./conversations.service";

describe("ConversationsController", () => {
  let controller: ConversationsController;
  let serviceMock: {
    listConversations: ReturnType<typeof vi.fn>;
    markAsRead: ReturnType<typeof vi.fn>;
    assignConversation: ReturnType<typeof vi.fn>;
    updateStatus: ReturnType<typeof vi.fn>;
  };

  const mockWorkspace = { id: "ws-1" };
  const mockUser = { id: "user-1" };
  const mockMembership = { role: WorkspaceRole.SELLER };
  const mockConversation = {
    id: "conv-1",
    workspaceId: "ws-1",
    unreadCount: 5,
    assigneeId: null,
    status: "OPEN",
  } as Conversation;

  beforeEach(async () => {
    serviceMock = {
      listConversations: vi.fn(),
      markAsRead: vi.fn(),
      assignConversation: vi.fn(),
      updateStatus: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConversationsController],
      providers: [{ provide: ConversationsService, useValue: serviceMock }],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .overrideGuard(WorkspaceGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .compile();

    controller = module.get<ConversationsController>(ConversationsController);
  });

  // ---- markAsRead ----

  describe("markAsRead", () => {
    it("should mark a conversation as read and return it", async () => {
      serviceMock.markAsRead.mockResolvedValueOnce({
        ...mockConversation,
        unreadCount: 0,
      });

      const result = await controller.markAsRead(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
      );

      expect(serviceMock.markAsRead).toHaveBeenCalledWith(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.SELLER,
      );
      expect(result.unreadCount).toBe(0);
    });
  });

  // ---- assignConversation ----

  describe("assignConversation", () => {
    it("should assign a conversation to an user and return it", async () => {
      serviceMock.assignConversation.mockResolvedValueOnce({
        ...mockConversation,
        assigneeId: "seller-1",
      });

      const result = await controller.assignConversation(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { assigneeId: "seller-1" },
      );

      expect(serviceMock.assignConversation).toHaveBeenCalledWith(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.SELLER,
        "seller-1",
      );
      expect(result.assigneeId).toBe("seller-1");
    });

    it("should assign a conversation to null (remove assignee) and return it", async () => {
      serviceMock.assignConversation.mockResolvedValueOnce({
        ...mockConversation,
        assigneeId: null,
      });

      const result = await controller.assignConversation(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { assigneeId: null },
      );

      expect(serviceMock.assignConversation).toHaveBeenCalledWith(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.SELLER,
        null,
      );
      expect(result.assigneeId).toBeNull();
    });

    it("should throw BadRequestException when assigneeId is undefined", async () => {
      await expect(
        controller.assignConversation(
          "conv-1",
          mockWorkspace as never,
          mockUser as never,
          { membership: mockMembership } as never,
          {},
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("should ignore malicious workspaceId in body and use active workspace context during assign", async () => {
      serviceMock.assignConversation.mockResolvedValueOnce({
        ...mockConversation,
        assigneeId: "seller-1",
      });

      const result = await controller.assignConversation(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { assigneeId: "seller-1", workspaceId: "malicious-ws" } as unknown as {
          assigneeId: string | null;
        },
      );

      expect(serviceMock.assignConversation).toHaveBeenCalledWith(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.SELLER,
        "seller-1",
      );
      expect(result.assigneeId).toBe("seller-1");
    });
  });

  // ---- updateStatus ----

  describe("updateStatus", () => {
    it("should update conversation status and return it", async () => {
      serviceMock.updateStatus.mockResolvedValueOnce({
        ...mockConversation,
        status: "ARCHIVED",
      });

      const result = await controller.updateStatus(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { status: "ARCHIVED" },
      );

      expect(serviceMock.updateStatus).toHaveBeenCalledWith(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.SELLER,
        "ARCHIVED",
      );
      expect(result.status).toBe("ARCHIVED");
    });

    it("should throw BadRequestException when status is missing", async () => {
      await expect(
        controller.updateStatus(
          "conv-1",
          mockWorkspace as never,
          mockUser as never,
          { membership: mockMembership } as never,
          {},
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("should ignore malicious workspaceId in body and use active workspace context during status update", async () => {
      serviceMock.updateStatus.mockResolvedValueOnce({
        ...mockConversation,
        status: "ARCHIVED",
      });

      const result = await controller.updateStatus(
        "conv-1",
        mockWorkspace as never,
        mockUser as never,
        { membership: mockMembership } as never,
        { status: "ARCHIVED", workspaceId: "malicious-ws" } as unknown as { status: string },
      );

      expect(serviceMock.updateStatus).toHaveBeenCalledWith(
        "conv-1",
        "ws-1",
        "user-1",
        WorkspaceRole.SELLER,
        "ARCHIVED",
      );
      expect(result.status).toBe("ARCHIVED");
    });
  });
});
