import { prisma } from "@linyo/database";
import { UnauthorizedException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService, type SupabaseJwtPayload } from "./auth.service";

vi.mock("@linyo/database", () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
      },
    },
  };
});

describe("AuthService", () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuthService],
    }).compile();

    service = module.get<AuthService>(AuthService);
    vi.clearAllMocks();
  });

  it("should sync user if user already exists by supabaseUserId", async () => {
    const payload = {
      sub: "supabase-uuid-123",
      email: "test@example.com",
      user_metadata: {
        name: "Test User",
        avatar_url: "https://avatar.url",
      },
    };

    const mockUser = {
      id: "local-uuid-123",
      supabaseUserId: "supabase-uuid-123",
      name: "Test User",
      email: "test@example.com",
      avatarUrl: "https://avatar.url",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockUser);

    const result = await service.validateOrCreateUser(payload);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { supabaseUserId: payload.sub },
    });
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(result).toEqual(mockUser);
  });

  it("should reject a locally disabled user even when the Supabase subject matches", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: "local-uuid-123",
      supabaseUserId: "supabase-uuid-123",
      name: "Disabled User",
      email: "disabled@example.com",
      avatarUrl: null,
      status: "disabled",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.validateOrCreateUser({ sub: "supabase-uuid-123", email: "disabled@example.com" }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it("should sync user and update details if user exists only by email", async () => {
    const payload = {
      sub: "supabase-uuid-123",
      email: "test@example.com",
      user_metadata: {
        name: "Updated Name",
        avatar_url: "https://avatar.url",
      },
    };

    const mockUserByEmail = {
      id: "local-uuid-123",
      supabaseUserId: "placeholder-id-to-be-linked",
      name: "Old Name",
      email: "test@example.com",
      avatarUrl: null,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockUpdatedUser = {
      ...mockUserByEmail,
      supabaseUserId: "supabase-uuid-123",
      name: "Updated Name",
      avatarUrl: "https://avatar.url",
    };

    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(null) // by supabaseUserId
      .mockResolvedValueOnce(mockUserByEmail); // by email

    vi.mocked(prisma.user.update).mockResolvedValueOnce(mockUpdatedUser);

    const result = await service.validateOrCreateUser(payload);

    expect(prisma.user.findUnique).toHaveBeenNthCalledWith(1, {
      where: { supabaseUserId: payload.sub },
    });
    expect(prisma.user.findUnique).toHaveBeenNthCalledWith(2, {
      where: { email: payload.email },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: mockUserByEmail.id },
      data: {
        supabaseUserId: payload.sub,
        name: "Updated Name",
        avatarUrl: "https://avatar.url",
      },
    });
    expect(result).toEqual(mockUpdatedUser);
  });

  it("should create a new user locally if no user exists", async () => {
    const payload = {
      sub: "supabase-uuid-123",
      email: "newuser@example.com",
      user_metadata: {
        name: "New User",
        avatar_url: "https://avatar.url",
      },
    };

    const mockCreatedUser = {
      id: "local-uuid-456",
      supabaseUserId: "supabase-uuid-123",
      name: "New User",
      email: "newuser@example.com",
      avatarUrl: "https://avatar.url",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(null) // by supabaseUserId
      .mockResolvedValueOnce(null); // by email

    vi.mocked(prisma.user.create).mockResolvedValueOnce(mockCreatedUser);

    const result = await service.validateOrCreateUser(payload);

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        supabaseUserId: payload.sub,
        email: payload.email,
        name: "New User",
        avatarUrl: "https://avatar.url",
        status: "active",
      },
    });
    expect(result).toEqual(mockCreatedUser);
  });

  it("should throw an UnauthorizedException if sub or email is missing", async () => {
    const payloadMissingSub = {
      email: "test@example.com",
    };

    await expect(
      service.validateOrCreateUser(payloadMissingSub as unknown as SupabaseJwtPayload),
    ).rejects.toThrow(UnauthorizedException);
  });
});
