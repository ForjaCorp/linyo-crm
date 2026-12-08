import type { Workspace } from "@linyo/database";
import { Test, type TestingModule } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RolesGuard } from "../auth/roles.guard";
import { SupabaseAuthGuard } from "../auth/supabase.guard";
import { WorkspaceGuard } from "../workspaces/workspace.guard";
import { WhatsappAccountsController } from "./whatsapp-accounts.controller";
import { WhatsappAccountsService } from "./whatsapp-accounts.service";

describe("WhatsappAccountsController", () => {
  let controller: WhatsappAccountsController;
  // biome-ignore lint/suspicious/noExplicitAny: mock
  let serviceMock: any;

  const mockWorkspace = { id: "ws-1" } as Workspace;

  beforeEach(async () => {
    serviceMock = {
      listAccounts: vi.fn(),
      createOrConnectInstance: vi.fn(),
      checkStatus: vi.fn(),
      getQRCode: vi.fn(),
      disconnectAccount: vi.fn(),
      resetAccount: vi.fn(),
      backfillRecentMessages: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [WhatsappAccountsController],
      providers: [{ provide: WhatsappAccountsService, useValue: serviceMock }],
    })
      .overrideGuard(SupabaseAuthGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .overrideGuard(WorkspaceGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: vi.fn(() => true) })
      .compile();

    controller = module.get<WhatsappAccountsController>(WhatsappAccountsController);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });

  describe("listAccounts", () => {
    it("should call listAccounts with workspace id", async () => {
      serviceMock.listAccounts.mockResolvedValue([{ id: "1" }]);
      const result = await controller.listAccounts(mockWorkspace);
      expect(serviceMock.listAccounts).toHaveBeenCalledWith("ws-1");
      expect(result).toEqual([{ id: "1" }]);
    });
  });

  describe("createAccount", () => {
    it("should call createOrConnectInstance", async () => {
      const dto = { name: "Test" };
      serviceMock.createOrConnectInstance.mockResolvedValue({ id: "acc-1" });
      const result = await controller.createAccount(mockWorkspace, dto);
      expect(serviceMock.createOrConnectInstance).toHaveBeenCalledWith("ws-1", dto);
      expect(result).toEqual({ id: "acc-1" });
    });
  });

  describe("checkStatus", () => {
    it("should call checkStatus", async () => {
      serviceMock.checkStatus.mockResolvedValue({ id: "acc-1", status: "CONNECTED" });
      const result = await controller.checkStatus(mockWorkspace, "acc-1");
      expect(serviceMock.checkStatus).toHaveBeenCalledWith("ws-1", "acc-1");
      expect(result).toEqual({ id: "acc-1", status: "CONNECTED" });
    });
  });

  describe("getQRCode", () => {
    it("should call getQRCode", async () => {
      serviceMock.getQRCode.mockResolvedValue({ qrCode: "base64qr", pairingCode: null });
      const result = await controller.getQRCode(mockWorkspace, "acc-1");
      expect(serviceMock.getQRCode).toHaveBeenCalledWith("ws-1", "acc-1");
      expect(result).toEqual({ qrCode: "base64qr", pairingCode: null });
    });
  });

  describe("disconnectAccount", () => {
    it("should call disconnectAccount", async () => {
      serviceMock.disconnectAccount.mockResolvedValue({ id: "acc-1", status: "DISCONNECTED" });

      const result = await controller.disconnectAccount(mockWorkspace, "acc-1");

      expect(serviceMock.disconnectAccount).toHaveBeenCalledWith("ws-1", "acc-1");
      expect(result).toEqual({ id: "acc-1", status: "DISCONNECTED" });
    });
  });
});
