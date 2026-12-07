import { WorkspaceRole, prisma } from "@linyo/database";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MembersService } from "./members.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      workspaceMember: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
        upsert: vi.fn(),
      },
      workspaceInvite: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        updateMany: vi.fn(),
        create: vi.fn(),
      },
      user: { findFirst: vi.fn() },
      $transaction: vi.fn((callback) => callback(prisma)),
    },
  };
});

describe("MembersService", () => {
  const service = new MembersService();
  const workspaceId = "workspace-a";

  beforeEach(() => vi.clearAllMocks());

  it("scopes member and pending invite lists to the active workspace", async () => {
    vi.mocked(prisma.workspaceMember.findMany).mockResolvedValue([]);
    vi.mocked(prisma.workspaceInvite.findMany).mockResolvedValue([]);

    await service.list(workspaceId);

    expect(prisma.workspaceMember.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId } }),
    );
    expect(prisma.workspaceInvite.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ workspaceId }) }),
    );
  });

  it("creates a one-time hashed invitation and normalizes the email", async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.workspaceInvite.updateMany).mockResolvedValue({ count: 0 });
    vi.mocked(prisma.workspaceInvite.create).mockResolvedValue({} as never);

    const result = await service.invite(
      workspaceId,
      "admin-id",
      "  Seller@Example.com ",
      WorkspaceRole.SELLER,
    );
    const stored = vi.mocked(prisma.workspaceInvite.create).mock.calls[0][0].data;

    expect(result.email).toBe("seller@example.com");
    expect(result.token).toHaveLength(43);
    expect(stored.workspaceId).toBe(workspaceId);
    expect(stored.email).toBe("seller@example.com");
    expect(stored.tokenHash).not.toBe(result.token);
    expect(new Date(stored.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("rejects malformed email and invalid role before creating an invitation", async () => {
    await expect(
      service.invite(workspaceId, "admin-id", "invalid", WorkspaceRole.SELLER),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.invite(workspaceId, "admin-id", "a@example.com", "OWNER" as WorkspaceRole),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.workspaceInvite.create).not.toHaveBeenCalled();
  });

  it("rejects an email that already has active membership in this workspace", async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValue({ id: "existing-user" } as never);
    vi.mocked(prisma.workspaceMember.findUnique).mockResolvedValue({ status: "active" } as never);

    await expect(
      service.invite(workspaceId, "admin-id", "member@example.com", WorkspaceRole.SELLER),
    ).rejects.toThrow(ConflictException);
    expect(prisma.workspaceInvite.create).not.toHaveBeenCalled();
  });

  it("rejects accepting an invite from another workspace email", async () => {
    vi.mocked(prisma.workspaceInvite.findUnique).mockResolvedValue({
      id: "invite-id",
      workspaceId,
      email: "target@example.com",
      role: WorkspaceRole.SELLER,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      revokedAt: null,
    } as never);

    await expect(service.accept("token", "user-id", "other@example.com")).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("consumes the invite and creates membership only in its workspace", async () => {
    vi.mocked(prisma.workspaceInvite.findUnique).mockResolvedValue({
      id: "invite-id",
      workspaceId,
      email: "target@example.com",
      role: WorkspaceRole.MANAGER,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      revokedAt: null,
    } as never);
    vi.mocked(prisma.workspaceInvite.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.workspaceMember.upsert).mockResolvedValue({} as never);

    await expect(service.accept("token", "user-id", "TARGET@example.com")).resolves.toEqual({
      workspaceId,
    });
    expect(prisma.workspaceInvite.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: "invite-id" }) }),
    );
    expect(prisma.workspaceMember.upsert).toHaveBeenCalledWith({
      where: { workspaceId_userId: { workspaceId, userId: "user-id" } },
      create: { workspaceId, userId: "user-id", role: WorkspaceRole.MANAGER, status: "active" },
      update: { role: WorkspaceRole.MANAGER, status: "active" },
    });
  });

  it("rejects missing and unknown invitation tokens", async () => {
    await expect(service.accept("", "user-id", "target@example.com")).rejects.toThrow(
      BadRequestException,
    );
    vi.mocked(prisma.workspaceInvite.findUnique).mockResolvedValue(null);
    await expect(service.accept("unknown-token", "user-id", "target@example.com")).rejects.toThrow(
      ConflictException,
    );
  });

  it("rejects expired invitations", async () => {
    vi.mocked(prisma.workspaceInvite.findUnique).mockResolvedValue({
      id: "expired-invite",
      workspaceId,
      email: "target@example.com",
      role: WorkspaceRole.SELLER,
      expiresAt: new Date(Date.now() - 1),
      acceptedAt: null,
      revokedAt: null,
    } as never);

    await expect(service.accept("expired-token", "user-id", "target@example.com")).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects an already consumed invitation without granting membership", async () => {
    vi.mocked(prisma.workspaceInvite.findUnique).mockResolvedValue({
      id: "invite-id",
      workspaceId,
      email: "target@example.com",
      role: WorkspaceRole.SELLER,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      revokedAt: null,
    } as never);
    vi.mocked(prisma.workspaceInvite.updateMany).mockResolvedValue({ count: 0 });

    await expect(service.accept("token", "user-id", "target@example.com")).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.workspaceMember.upsert).not.toHaveBeenCalled();
  });

  it("does not change a member from a different workspace", async () => {
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null);

    await expect(service.remove(workspaceId, "foreign-member")).rejects.toThrow(NotFoundException);
    expect(prisma.workspaceMember.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign-member", workspaceId, status: "active" },
    });
    expect(prisma.workspaceMember.update).not.toHaveBeenCalled();
  });

  it("changes the role of a member scoped to the workspace", async () => {
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValue({
      id: "member-id",
      role: WorkspaceRole.SELLER,
    } as never);
    vi.mocked(prisma.workspaceMember.update).mockResolvedValue({
      role: WorkspaceRole.MANAGER,
    } as never);

    await service.changeRole(workspaceId, "member-id", WorkspaceRole.MANAGER);

    expect(prisma.workspaceMember.findFirst).toHaveBeenCalledWith({
      where: { id: "member-id", workspaceId, status: "active" },
    });
    expect(prisma.workspaceMember.update).toHaveBeenCalledWith({
      where: { id: "member-id" },
      data: { role: WorkspaceRole.MANAGER },
    });
  });

  it("protects the last admin from removal or demotion", async () => {
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValue({
      id: "last-admin",
      role: WorkspaceRole.ADMIN,
    } as never);
    vi.mocked(prisma.workspaceMember.count).mockResolvedValue(1);

    await expect(service.remove(workspaceId, "last-admin")).rejects.toThrow(ConflictException);
    await expect(
      service.changeRole(workspaceId, "last-admin", WorkspaceRole.MANAGER),
    ).rejects.toThrow(ConflictException);
    expect(prisma.workspaceMember.update).not.toHaveBeenCalled();
  });
});
