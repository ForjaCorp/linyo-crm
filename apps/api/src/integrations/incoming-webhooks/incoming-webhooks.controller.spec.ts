import { User, Workspace } from "@linyo/database";
import { Test, TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IncomingWebhooksController } from "./incoming-webhooks.controller";
import { IncomingWebhooksService, SafeIncomingWebhook } from "./incoming-webhooks.service";

describe("IncomingWebhooksController", () => {
  let controller: IncomingWebhooksController;
  let service: IncomingWebhooksService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IncomingWebhooksController],
      providers: [
        {
          provide: IncomingWebhooksService,
          useValue: {
            list: vi.fn(),
            create: vi.fn(),
            getById: vi.fn(),
            update: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<IncomingWebhooksController>(IncomingWebhooksController);
    service = module.get<IncomingWebhooksService>(IncomingWebhooksService);
    vi.clearAllMocks();
  });

  const mockWorkspace = { id: "ws-1" } as unknown as Workspace;
  const mockUser = { id: "user-1" } as unknown as User;

  it("should call service.list with correct workspace", async () => {
    vi.mocked(service.list).mockResolvedValue([]);
    await controller.list(mockWorkspace);
    expect(service.list).toHaveBeenCalledWith("ws-1");
  });

  it("should call service.create with workspace, user and dto", async () => {
    const dto = { name: "Hook" };
    vi.mocked(service.create).mockResolvedValue({
      webhook: {} as unknown as SafeIncomingWebhook,
      token: "tok",
    });
    const result = await controller.create(mockWorkspace, mockUser, dto);
    expect(service.create).toHaveBeenCalledWith("ws-1", "user-1", dto);
    expect(result.token).toBe("tok");
  });

  it("should call service.getById with workspace and id", async () => {
    vi.mocked(service.getById).mockResolvedValue({} as unknown as SafeIncomingWebhook);
    await controller.getById(mockWorkspace, "hook-1");
    expect(service.getById).toHaveBeenCalledWith("ws-1", "hook-1");
  });

  it("should call service.update with workspace, user, id and dto", async () => {
    const dto = { name: "Hook2" };
    vi.mocked(service.update).mockResolvedValue({} as unknown as SafeIncomingWebhook);
    await controller.update(mockWorkspace, mockUser, "hook-1", dto);
    expect(service.update).toHaveBeenCalledWith("ws-1", "hook-1", "user-1", dto);
  });
});
