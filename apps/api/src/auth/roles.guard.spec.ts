import { WorkspaceRole } from "@linyo/database";
import { type ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RolesGuard } from "./roles.guard";

describe("RolesGuard", () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: vi.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<RolesGuard>(RolesGuard);
    reflector = module.get<Reflector>(Reflector);
    vi.clearAllMocks();
  });

  // biome-ignore lint/suspicious/noExplicitAny: mock membership payload
  const createMockExecutionContext = (membership?: any) => {
    const request = {
      membership,
    };

    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  };

  it("should allow access if no roles are required", () => {
    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce(undefined);

    const context = createMockExecutionContext();
    const result = guard.canActivate(context);

    expect(result).toBe(true);
  });

  it("should throw ForbiddenException if workspace membership is missing in request", () => {
    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce([WorkspaceRole.ADMIN]);

    const context = createMockExecutionContext(undefined);

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it("should throw ForbiddenException if user role is not allowed", () => {
    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce([WorkspaceRole.ADMIN]);

    const context = createMockExecutionContext({
      role: WorkspaceRole.SELLER,
    });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it("should allow access if user role is allowed", () => {
    vi.mocked(reflector.getAllAndOverride).mockReturnValueOnce([
      WorkspaceRole.ADMIN,
      WorkspaceRole.MANAGER,
    ]);

    const context = createMockExecutionContext({
      role: WorkspaceRole.MANAGER,
    });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
  });
});
