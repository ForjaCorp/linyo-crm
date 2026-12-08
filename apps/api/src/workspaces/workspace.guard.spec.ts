import { prisma } from "@linyo/database";
import { WorkspaceRole } from "@linyo/database";
import {
  BadRequestException,
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceGuard } from "./workspace.guard";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      workspaceMember: {
        findUnique: vi.fn(),
      },
    },
  };
});

describe("WorkspaceGuard", () => {
  let guard: WorkspaceGuard;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [WorkspaceGuard],
    }).compile();

    guard = module.get<WorkspaceGuard>(WorkspaceGuard);
    vi.clearAllMocks();
  });

  // biome-ignore lint/suspicious/noExplicitAny: mock request user and mock return
  const createMockExecutionContext = (user?: any, headers: Record<string, string> = {}) => {
    const request = {
      user,
      headers,
      workspace: null,
      membership: null,
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  };

  it("should throw UnauthorizedException if user is not authenticated", async () => {
    const context = createMockExecutionContext(undefined, { "x-workspace-id": "ws-uuid-123" });

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it("should throw BadRequestException if x-workspace-id is missing", async () => {
    const user = { id: "user-uuid-123" };
    const context = createMockExecutionContext(user, {});

    await expect(guard.canActivate(context)).rejects.toThrow(BadRequestException);
  });

  it("should throw BadRequestException if x-workspace-id format is invalid", async () => {
    const user = { id: "user-uuid-123" };
    const context = createMockExecutionContext(user, { "x-workspace-id": "invalid-uuid" });

    await expect(guard.canActivate(context)).rejects.toThrow(BadRequestException);
  });

  it("should throw ForbiddenException if user has no membership in workspace", async () => {
    const wsId = "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d";
    const user = { id: "user-uuid-123" };
    const context = createMockExecutionContext(user, { "x-workspace-id": wsId });

    vi.mocked(prisma.workspaceMember.findUnique).mockResolvedValueOnce(null);

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it("should throw ForbiddenException if membership is not active", async () => {
    const wsId = "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d";
    const user = { id: "user-uuid-123" };
    const context = createMockExecutionContext(user, { "x-workspace-id": wsId });

    const mockMembership = {
      id: "member-uuid",
      workspaceId: wsId,
      userId: user.id,
      role: WorkspaceRole.SELLER,
      status: "invited", // inactive
      workspace: {
        id: wsId,
        status: "active",
        deletedAt: null,
      },
    };

    // biome-ignore lint/suspicious/noExplicitAny: mock return
    vi.mocked(prisma.workspaceMember.findUnique).mockResolvedValueOnce(mockMembership as any);

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it("should throw ForbiddenException if workspace is soft-deleted", async () => {
    const wsId = "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d";
    const user = { id: "user-uuid-123" };
    const context = createMockExecutionContext(user, { "x-workspace-id": wsId });

    const mockMembership = {
      id: "member-uuid",
      workspaceId: wsId,
      userId: user.id,
      role: WorkspaceRole.SELLER,
      status: "active",
      workspace: {
        id: wsId,
        status: "active",
        deletedAt: new Date(), // soft-deleted
      },
    };

    // biome-ignore lint/suspicious/noExplicitAny: mock return
    vi.mocked(prisma.workspaceMember.findUnique).mockResolvedValueOnce(mockMembership as any);

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it("should reject members of a suspended workspace", async () => {
    const wsId = "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d";
    const user = { id: "user-uuid-123" };
    const context = createMockExecutionContext(user, { "x-workspace-id": wsId });

    vi.mocked(prisma.workspaceMember.findUnique).mockResolvedValueOnce({
      id: "member-uuid",
      workspaceId: wsId,
      userId: user.id,
      role: WorkspaceRole.ADMIN,
      status: "active",
      workspace: {
        id: wsId,
        status: "suspended",
        deletedAt: null,
      },
    } as never);

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it("should allow access and attach workspace/membership if member is active", async () => {
    const wsId = "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d";
    const user = { id: "user-uuid-123" };
    const context = createMockExecutionContext(user, { "x-workspace-id": wsId });

    const mockMembership = {
      id: "member-uuid",
      workspaceId: wsId,
      userId: user.id,
      role: WorkspaceRole.SELLER,
      status: "active",
      workspace: {
        id: wsId,
        name: "Linyo Workspace",
        status: "active",
        deletedAt: null,
      },
    };

    // biome-ignore lint/suspicious/noExplicitAny: mock return
    vi.mocked(prisma.workspaceMember.findUnique).mockResolvedValueOnce(mockMembership as any);

    const result = await guard.canActivate(context);
    expect(result).toBe(true);

    const request = context.switchToHttp().getRequest();
    expect(request.workspace).toEqual(mockMembership.workspace);
    expect(request.membership).toEqual(mockMembership);
  });
});
