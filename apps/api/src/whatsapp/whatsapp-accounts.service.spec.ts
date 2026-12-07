import { type WhatsAppAccount, prisma } from "@linyo/database";
import { WHATSAPP_PROVIDER, type WhatsAppProvider } from "@linyo/whatsapp-provider";
import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WebhooksService } from "./webhooks.service";
import { WhatsappAccountsService } from "./whatsapp-accounts.service";

vi.mock("@linyo/database", () => ({
  prisma: {
    whatsAppAccount: {
      findMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe("WhatsappAccountsService", () => {
  let service: WhatsappAccountsService;
  // biome-ignore lint/suspicious/noExplicitAny: mock
  let providerMock: any;
  let webhooksMock: { handleInboundMessage: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.clearAllMocks();
    providerMock = {
      createOrConnectInstance: vi.fn(),
      getConnectionStatus: vi.fn(),
      getQRCode: vi.fn(),
      disconnectInstance: vi.fn(),
      resetInstance: vi.fn(),
      getRecentMessages: vi.fn(),
    };
    webhooksMock = { handleInboundMessage: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WhatsappAccountsService,
        { provide: WHATSAPP_PROVIDER, useValue: providerMock },
        { provide: WebhooksService, useValue: webhooksMock },
      ],
    }).compile();

    service = module.get<WhatsappAccountsService>(WhatsappAccountsService);
  });

  describe("listAccounts", () => {
    it("should return accounts for a workspace", async () => {
      vi.mocked(prisma.whatsAppAccount.findMany).mockResolvedValueOnce([
        { id: "1" },
      ] as unknown as WhatsAppAccount[]);
      const result = await service.listAccounts("ws-1");
      expect(prisma.whatsAppAccount.findMany).toHaveBeenCalledWith({
        where: { workspaceId: "ws-1" },
        orderBy: { createdAt: "desc" },
      });
      expect(result).toEqual([{ id: "1" }]);
    });
  });

  describe("createOrConnectInstance", () => {
    it("should call provider and save account", async () => {
      providerMock.createOrConnectInstance.mockResolvedValue({
        instanceId: "inst-1",
        status: "CONNECTING",
      });
      vi.mocked(prisma.whatsAppAccount.create).mockResolvedValueOnce({
        id: "acc-1",
      } as unknown as WhatsAppAccount);

      const result = await service.createOrConnectInstance("ws-1", { name: "Test" });

      expect(providerMock.createOrConnectInstance).toHaveBeenCalled();
      expect(prisma.whatsAppAccount.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            workspaceId: "ws-1",
            name: "Test",
            evolutionInstanceId: "inst-1",
            status: "CONNECTING",
          }),
        }),
      );
      expect(result).toEqual({ id: "acc-1" });
    });

    it("should return a user-safe unavailable error when Evolution cannot be reached", async () => {
      const networkError = Object.assign(new TypeError("fetch failed"), {
        cause: Object.assign(new Error("getaddrinfo EAI_AGAIN linyo-evolution"), {
          code: "EAI_AGAIN",
        }),
      });
      providerMock.createOrConnectInstance.mockRejectedValueOnce(networkError);

      await expect(service.createOrConnectInstance("ws-1", { name: "Test" })).rejects.toMatchObject(
        {
          status: 503,
          response: {
            message:
              "O serviço de conexão do WhatsApp está temporariamente indisponível. Tente novamente em alguns instantes.",
          },
        },
      );
      expect(prisma.whatsAppAccount.create).not.toHaveBeenCalled();
    });
  });

  describe("checkStatus", () => {
    it("should return 404 if account not in workspace", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce(
        null as unknown as WhatsAppAccount,
      );
      await expect(service.checkStatus("ws-1", "acc-1")).rejects.toThrow(NotFoundException);
    });

    it("should update and return account if status changed", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTING",
      } as unknown as WhatsAppAccount);
      providerMock.getConnectionStatus.mockResolvedValue({ status: "CONNECTED" });
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);

      const result = await service.checkStatus("ws-1", "acc-1");

      expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
        where: { id: "acc-1" },
        data: { status: "CONNECTED" },
      });
      expect(result.status).toBe("CONNECTED");
    });

    it("should preserve CONNECTED when provider reports CONNECTING", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.getConnectionStatus.mockResolvedValue({ status: "CONNECTING" });

      const result = await service.checkStatus("ws-1", "acc-1");

      expect(prisma.whatsAppAccount.update).not.toHaveBeenCalled();
      expect(result.status).toBe("CONNECTED");
    });

    it("should preserve CONNECTED when provider reports DISCONNECTED", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.getConnectionStatus.mockResolvedValue({ status: "DISCONNECTED" });

      const result = await service.checkStatus("ws-1", "acc-1");

      expect(prisma.whatsAppAccount.update).not.toHaveBeenCalled();
      expect(result.status).toBe("CONNECTED");
    });

    it("should still update CONNECTED accounts when provider reports ERROR", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.getConnectionStatus.mockResolvedValue({ status: "ERROR" });
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "ERROR",
      } as unknown as WhatsAppAccount);

      const result = await service.checkStatus("ws-1", "acc-1");

      expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
        where: { id: "acc-1" },
        data: { status: "ERROR" },
      });
      expect(result.status).toBe("ERROR");
    });

    it("should not promote DISCONNECTED accounts to CONNECTED just because provider reports CONNECTED", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.getConnectionStatus.mockResolvedValue({ status: "CONNECTED" });

      const result = await service.checkStatus("ws-1", "acc-1");

      expect(prisma.whatsAppAccount.update).not.toHaveBeenCalled();
      expect(result.status).toBe("DISCONNECTED");
    });

    it("should allow DISCONNECTED accounts to move to ERROR when provider reports ERROR", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.getConnectionStatus.mockResolvedValue({ status: "ERROR" });
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "ERROR",
      } as unknown as WhatsAppAccount);

      const result = await service.checkStatus("ws-1", "acc-1");

      expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
        where: { id: "acc-1" },
        data: { status: "ERROR" },
      });
      expect(result.status).toBe("ERROR");
    });
  });

  describe("getQRCode", () => {
    it("should mark account CONNECTING before requesting qr code when not connected", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "CONNECTING",
      } as unknown as WhatsAppAccount);
      providerMock.getQRCode.mockResolvedValue({ qrCode: "base64qr", pairingCode: null });

      const result = await service.getQRCode("ws-1", "acc-1");

      expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
        where: { id: "acc-1" },
        data: { status: "CONNECTING" },
      });
      expect(result).toEqual({ qrCode: "base64qr", pairingCode: null });
    });

    it("should revert to DISCONNECTED if qr retrieval fails after setting CONNECTING", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);
      vi.mocked(prisma.whatsAppAccount.update)
        .mockResolvedValueOnce({
          id: "acc-1",
          status: "CONNECTING",
        } as unknown as WhatsAppAccount)
        .mockResolvedValueOnce({
          id: "acc-1",
          status: "DISCONNECTED",
        } as unknown as WhatsAppAccount);
      providerMock.getQRCode.mockRejectedValueOnce(new Error("QR unavailable"));

      await expect(service.getQRCode("ws-1", "acc-1")).rejects.toThrow("QR unavailable");

      expect(prisma.whatsAppAccount.update).toHaveBeenNthCalledWith(1, {
        where: { id: "acc-1" },
        data: { status: "CONNECTING" },
      });
      expect(prisma.whatsAppAccount.update).toHaveBeenNthCalledWith(2, {
        where: { id: "acc-1" },
        data: { status: "DISCONNECTED" },
      });
    });
  });

  describe("disconnectAccount", () => {
    it("should return 404 if account not in workspace", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce(
        null as unknown as WhatsAppAccount,
      );

      await expect(service.disconnectAccount("ws-1", "acc-1")).rejects.toThrow(NotFoundException);
    });

    it("should disconnect account and update local status", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.disconnectInstance.mockResolvedValueOnce(undefined);
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);

      const result = await service.disconnectAccount("ws-1", "acc-1");

      expect(providerMock.disconnectInstance).toHaveBeenCalledWith("inst-1");
      expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
        where: { id: "acc-1" },
        data: { status: "DISCONNECTED" },
      });
      expect(result.status).toBe("DISCONNECTED");
    });

    it("should be idempotent when the account is already disconnected", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);

      const result = await service.disconnectAccount("ws-1", "acc-1");

      expect(providerMock.disconnectInstance).not.toHaveBeenCalled();
      expect(prisma.whatsAppAccount.update).not.toHaveBeenCalled();
      expect(result.status).toBe("DISCONNECTED");
    });

    it("should treat not connected errors as idempotent success", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.disconnectInstance.mockRejectedValueOnce(new Error("instance is not connected"));
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);

      const result = await service.disconnectAccount("ws-1", "acc-1");

      expect(providerMock.disconnectInstance).toHaveBeenCalledWith("inst-1");
      expect(result.status).toBe("DISCONNECTED");
    });

    it("should treat connection closed errors as idempotent success", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.disconnectInstance.mockRejectedValueOnce(new Error("Connection Closed"));
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "DISCONNECTED",
      } as unknown as WhatsAppAccount);

      const result = await service.disconnectAccount("ws-1", "acc-1");

      expect(providerMock.disconnectInstance).toHaveBeenCalledWith("inst-1");
      expect(result.status).toBe("DISCONNECTED");
    });

    it("should propagate unknown disconnect errors without changing status", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
        status: "CONNECTED",
      } as unknown as WhatsAppAccount);
      providerMock.disconnectInstance.mockRejectedValueOnce(new Error("boom"));

      await expect(service.disconnectAccount("ws-1", "acc-1")).rejects.toThrow("boom");
      expect(prisma.whatsAppAccount.update).not.toHaveBeenCalled();
    });
  });

  describe("resetAccount", () => {
    it("does not reset an account outside the active workspace", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce(
        null as unknown as WhatsAppAccount,
      );
      await expect(service.resetAccount("ws-1", "acc-other")).rejects.toThrow(NotFoundException);
      expect(providerMock.resetInstance).not.toHaveBeenCalled();
    });

    it("recreates the provider session while retaining the account record", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
      } as unknown as WhatsAppAccount);
      providerMock.resetInstance.mockResolvedValueOnce({
        instanceId: "inst-1",
        status: "CONNECTING",
      });
      vi.mocked(prisma.whatsAppAccount.update).mockResolvedValueOnce({
        id: "acc-1",
        status: "CONNECTING",
      } as unknown as WhatsAppAccount);
      await service.resetAccount("ws-1", "acc-1");
      expect(providerMock.resetInstance).toHaveBeenCalledWith("inst-1");
      expect(prisma.whatsAppAccount.update).toHaveBeenCalledWith({
        where: { id: "acc-1", workspaceId: "ws-1" },
        data: { status: "CONNECTING" },
      });
    });
  });

  describe("backfillRecentMessages", () => {
    it("scopes account lookup to workspace and routes recent data through webhook processing", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
      } as unknown as WhatsAppAccount);
      providerMock.getRecentMessages.mockResolvedValueOnce([]);
      await expect(service.backfillRecentMessages("ws-1", "acc-1")).resolves.toMatchObject({
        fetched: 0,
        processed: 0,
        windowHours: 24,
      });
      expect(prisma.whatsAppAccount.findFirst).toHaveBeenCalledWith({
        where: { id: "acc-1", workspaceId: "ws-1" },
      });
      expect(providerMock.getRecentMessages).toHaveBeenCalledWith("inst-1", 100);
    });

    it("passes recent messages through the existing handler including fromMe history", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce({
        id: "acc-1",
        workspaceId: "ws-1",
        evolutionInstanceId: "inst-1",
      } as unknown as WhatsAppAccount);
      providerMock.getRecentMessages.mockResolvedValueOnce([
        {
          key: { id: "msg-1", remoteJid: "5511999999999@s.whatsapp.net", fromMe: true },
          message: { conversation: "sent" },
          messageTimestamp: Math.floor(Date.now() / 1000),
        },
      ]);
      await service.backfillRecentMessages("ws-1", "acc-1");
      expect(webhooksMock.handleInboundMessage).toHaveBeenCalledWith(
        expect.objectContaining({ providerMessageId: "msg-1", fromMe: true, content: "sent" }),
      );
    });

    it("rejects an account from another workspace without querying provider history", async () => {
      vi.mocked(prisma.whatsAppAccount.findFirst).mockResolvedValueOnce(
        null as unknown as WhatsAppAccount,
      );
      await expect(service.backfillRecentMessages("ws-1", "acc-other")).rejects.toThrow(
        NotFoundException,
      );
      expect(providerMock.getRecentMessages).not.toHaveBeenCalled();
    });
  });
});
