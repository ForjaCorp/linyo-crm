import { prisma } from "@linyo/database";
import { WHATSAPP_PROVIDER } from "@linyo/whatsapp-provider";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WhatsappStatusReconciliationService } from "./whatsapp-status-reconciliation.service";

vi.mock("@linyo/database", () => ({
  prisma: {
    workspace: { findMany: vi.fn() },
    whatsAppAccount: { findMany: vi.fn(), updateMany: vi.fn() },
  },
}));

describe("WhatsappStatusReconciliationService", () => {
  let service: WhatsappStatusReconciliationService;
  const provider = { getConnectionStatus: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(prisma.workspace.findMany).mockResolvedValue([
      { id: "ws-1" },
      { id: "ws-2" },
    ] as never);
    const module = await Test.createTestingModule({
      providers: [
        WhatsappStatusReconciliationService,
        { provide: WHATSAPP_PROVIDER, useValue: provider },
      ],
    }).compile();
    service = module.get(WhatsappStatusReconciliationService);
  });

  it("updates only confirmed status differences and keeps a connected account during transient reports", async () => {
    vi.mocked(prisma.whatsAppAccount.findMany)
      .mockResolvedValueOnce([
        { id: "a1", status: "CONNECTED", evolutionInstanceId: "i1" },
      ] as never)
      .mockResolvedValueOnce([
        { id: "a2", status: "CONNECTING", evolutionInstanceId: "i2" },
      ] as never);
    provider.getConnectionStatus
      .mockResolvedValueOnce({ status: "DISCONNECTED" })
      .mockResolvedValueOnce({ status: "CONNECTED" });
    await service.reconcile();
    expect(prisma.whatsAppAccount.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.whatsAppAccount.updateMany).toHaveBeenCalledWith({
      where: { id: "a2", workspaceId: "ws-2" },
      data: { status: "CONNECTED" },
    });
  });

  it("scopes each account query and update to its workspace", async () => {
    vi.mocked(prisma.whatsAppAccount.findMany)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([
        { id: "account-ws-2", status: "CONNECTING", evolutionInstanceId: "i2" },
      ] as never);
    provider.getConnectionStatus.mockResolvedValueOnce({ status: "CONNECTED" });
    await service.reconcile();
    expect(prisma.whatsAppAccount.findMany).toHaveBeenNthCalledWith(1, {
      where: { workspaceId: "ws-1" },
      orderBy: { updatedAt: "asc" },
    });
    expect(prisma.whatsAppAccount.findMany).toHaveBeenNthCalledWith(2, {
      where: { workspaceId: "ws-2" },
      orderBy: { updatedAt: "asc" },
    });
    expect(prisma.whatsAppAccount.updateMany).toHaveBeenCalledWith({
      where: { id: "account-ws-2", workspaceId: "ws-2" },
      data: { status: "CONNECTED" },
    });
  });
});
