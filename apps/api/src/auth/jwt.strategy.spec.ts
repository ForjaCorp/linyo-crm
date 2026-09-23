import type { User } from "@linyo/database";
import { InternalServerErrorException, UnauthorizedException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "./auth.service";
import { JwtStrategy } from "./jwt.strategy";

describe("JwtStrategy", () => {
  let strategy: JwtStrategy;
  let authService: AuthService;

  beforeEach(() => {
    // Clear env variables before each test to guarantee isolated initialization tests
    // biome-ignore lint/performance/noDelete: standard node.js environment variable cleanup
    delete process.env.SUPABASE_JWKS_URL;
    // biome-ignore lint/performance/noDelete: standard node.js environment variable cleanup
    delete process.env.SUPABASE_JWT_SECRET;
    // biome-ignore lint/performance/noDelete: standard node.js environment variable cleanup
    delete process.env.JWT_SECRET;
  });

  const createStrategyInstance = async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: AuthService,
          useValue: {
            validateOrCreateUser: vi.fn(),
          },
        },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
    authService = module.get<AuthService>(AuthService);
  };

  it("should instantiate successfully with SUPABASE_JWKS_URL", async () => {
    process.env.SUPABASE_JWKS_URL = "https://example.com/auth/v1/.well-known/jwks.json";
    await expect(createStrategyInstance()).resolves.not.toThrow();
  });

  it("should instantiate successfully with legacy SUPABASE_JWT_SECRET", async () => {
    process.env.SUPABASE_JWT_SECRET = "test-jwt-secret-min-32-characters-value-here";
    await expect(createStrategyInstance()).resolves.not.toThrow();
  });

  it("should throw an error during instantiation if no key/secret is defined", async () => {
    await expect(createStrategyInstance()).rejects.toThrow(
      "Either SUPABASE_JWKS_URL or SUPABASE_JWT_SECRET/JWT_SECRET must be defined in environment variables",
    );
  });

  describe("Validation", () => {
    beforeEach(async () => {
      process.env.SUPABASE_JWKS_URL = "https://example.com/auth/v1/.well-known/jwks.json";
      await createStrategyInstance();
    });

    it("should validate and return a user from payload", async () => {
      const payload = { sub: "supabase-uuid-123", email: "test@example.com" };
      const mockUser: User = {
        id: "local-uuid-123",
        email: "test@example.com",
        name: "Test User",
        supabaseUserId: "supabase-uuid-123",
        avatarUrl: null,
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(authService.validateOrCreateUser).mockResolvedValueOnce(mockUser);

      const result = await strategy.validate(payload);

      expect(authService.validateOrCreateUser).toHaveBeenCalledWith(payload);
      expect(result).toEqual(mockUser);
    });

    it("should preserve authentication errors from user validation", async () => {
      const payload = { sub: "supabase-uuid-123", email: "test@example.com" };
      const error = new UnauthorizedException("Invalid Supabase JWT payload");
      vi.mocked(authService.validateOrCreateUser).mockRejectedValueOnce(error);
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

      try {
        await expect(strategy.validate(payload)).rejects.toBe(error);
        expect(consoleError).not.toHaveBeenCalled();
      } finally {
        consoleError.mockRestore();
      }
    });

    it("should log sanitized synchronization details and return an internal error", async () => {
      const payload = { sub: "supabase-uuid-123", email: "test@example.com" };
      const error = Object.assign(new Error("sensitive database connection details"), {
        code: "P2002",
        meta: { target: ["email"] },
      });

      vi.mocked(authService.validateOrCreateUser).mockRejectedValueOnce(error);
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

      try {
        await expect(strategy.validate(payload)).rejects.toThrow(InternalServerErrorException);
        expect(consoleError).toHaveBeenCalledWith("[JwtStrategy] User sync failed", {
          errorType: "Error",
          code: "P2002",
          metaTarget: ["email"],
        });
        expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
          "sensitive database connection details",
        );
      } finally {
        consoleError.mockRestore();
      }
    });
  });
});
