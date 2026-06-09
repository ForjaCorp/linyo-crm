import type { IncomingWebhookEvent, User, Workspace } from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IncomingWebhooksController } from "./incoming-webhooks.controller";
import { IncomingWebhooksService, type SafeIncomingWebhook } from "./incoming-webhooks.service";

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
            delete: vi.fn(),
            listEvents: vi.fn(),
            getEventDetail: vi.fn(),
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
    const dto = {
      name: "Hook",
      fieldMappingJson: { contact: { phone: "phone" } },
    };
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

  it("should call service.delete with workspace, user, and id", async () => {
    vi.mocked(service.delete).mockResolvedValue({} as unknown as SafeIncomingWebhook);
    await controller.delete(mockWorkspace, mockUser, "hook-1");
    expect(service.delete).toHaveBeenCalledWith("ws-1", "hook-1", "user-1");
  });

  it("should call service.listEvents with workspace, id, and parsed pagination parameters", async () => {
    vi.mocked(service.listEvents).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 10,
    });
    await controller.listEvents(mockWorkspace, "hook-1", "2", "20");
    expect(service.listEvents).toHaveBeenCalledWith("ws-1", "hook-1", 2, 20);
  });

  it("should call service.getEventDetail with workspace and eventId", async () => {
    vi.mocked(service.getEventDetail).mockResolvedValue({} as unknown as IncomingWebhookEvent);
    await controller.getEventDetail(mockWorkspace, "event-1");
    expect(service.getEventDetail).toHaveBeenCalledWith("ws-1", "event-1");
  });
});
