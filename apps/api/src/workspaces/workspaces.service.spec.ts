import { prisma } from "@linyo/database";
import { WorkspaceRole } from "@linyo/database";
import { ConflictException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommercialWorkspaceInitializationService } from "./commercial-workspace-initialization.service";
import { WorkspacesService } from "./workspaces.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      workspace: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      workspaceMember: {
        findMany: vi.fn(),
        create: vi.fn(),
      },
      $transaction: vi.fn((cb) => cb(prisma)),
    },
  };
});

describe("WorkspacesService", () => {
  let service: WorkspacesService;
  let initService: CommercialWorkspaceInitializationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspacesService,
        {
          provide: CommercialWorkspaceInitializationService,
          useValue: {
            initializeWorkspace: vi.fn().mockResolvedValue({ id: "pipe-uuid-1" }),
          },
        },
      ],
    }).compile();

    service = module.get<WorkspacesService>(WorkspacesService);
    initService = module.get<CommercialWorkspaceInitializationService>(
      CommercialWorkspaceInitializationService,
    );
    vi.clearAllMocks();
  });

  describe("getUserWorkspaces", () => {
    it("should return workspaces user is a member of with their role", async () => {
      const userId = "user-uuid-123";
      const mockMemberships = [
        {
          id: "member-uuid-1",
          workspaceId: "ws-uuid-1",
          userId,
          role: WorkspaceRole.ADMIN,
          status: "active",
          workspace: {
            id: "ws-uuid-1",
            name: "Workspace A",
            slug: "ws-a",
            status: "active",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
      ];

      // biome-ignore lint/suspicious/noExplicitAny: mock return
      vi.mocked(prisma.workspaceMember.findMany).mockResolvedValueOnce(mockMemberships as any);

      const result = await service.getUserWorkspaces(userId);

      expect(prisma.workspaceMember.findMany).toHaveBeenCalledWith({
        where: {
          userId,
          status: "active",
        },
        include: {
          workspace: true,
        },
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: "ws-uuid-1",
        name: "Workspace A",
        slug: "ws-a",
        status: "active",
        createdAt: mockMemberships[0].workspace.createdAt,
        updatedAt: mockMemberships[0].workspace.updatedAt,
        role: WorkspaceRole.ADMIN,
      });
    });
  });

  describe("createWorkspace", () => {
    it("should create workspace and admin membership in transaction", async () => {
      const userId = "user-uuid-123";
      const name = "New Workspace";
      const slug = "new-ws";

      const mockWorkspace = {
        id: "ws-uuid-2",
        name,
        slug,
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockMembership = {
        id: "member-uuid-2",
        workspaceId: "ws-uuid-2",
        userId,
        role: WorkspaceRole.ADMIN,
        status: "active",
      };

      vi.mocked(prisma.workspace.findUnique).mockResolvedValueOnce(null);
      // biome-ignore lint/suspicious/noExplicitAny: mock return
      vi.mocked(prisma.workspace.create).mockResolvedValueOnce(mockWorkspace as any);
      // biome-ignore lint/suspicious/noExplicitAny: mock return
      vi.mocked(prisma.workspaceMember.create).mockResolvedValueOnce(mockMembership as any);

      const result = await service.createWorkspace(userId, name, slug);

      expect(prisma.workspace.findUnique).toHaveBeenCalledWith({
        where: { slug },
      });
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(result).toEqual({
        ...mockWorkspace,
        role: WorkspaceRole.ADMIN,
      });
    });

    it("should throw ConflictException if workspace slug already exists", async () => {
      const userId = "user-uuid-123";
      const name = "New Workspace";
      const slug = "existing-ws";

      const existingWorkspace = {
        id: "ws-uuid-existing",
        name: "Existing Workspace",
        slug,
        status: "active",
      };

      // biome-ignore lint/suspicious/noExplicitAny: mock return
      vi.mocked(prisma.workspace.findUnique).mockResolvedValueOnce(existingWorkspace as any);

      await expect(service.createWorkspace(userId, name, slug)).rejects.toThrow(ConflictException);

      expect(prisma.workspace.create).not.toHaveBeenCalled();
    });
  });
});
