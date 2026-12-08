import { Prisma, prisma } from "@linyo/database";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AutomationsService } from "./automations.service";

vi.mock("@linyo/database", async (load) => {
  const actual = await load<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      automation: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      automationExecution: { findMany: vi.fn(), updateMany: vi.fn() },
      tag: { findMany: vi.fn() },
      workspaceMember: { findMany: vi.fn() },
      pipelineStage: { findMany: vi.fn() },
    },
  };
});

describe("AutomationsService", () => {
  const queue = { enqueue: vi.fn() };
  const service = new AutomationsService(queue as never);
  beforeEach(() => vi.clearAllMocks());

  it("rejects unsupported triggers and invalid action payloads", async () => {
    await expect(
      service.create("workspace-a", {
        name: "Inválida",
        trigger: "WEBHOOK",
        actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.create("workspace-a", {
        name: "Inválida",
        trigger: "MESSAGE_RECEIVED",
        actions: [{ type: "SEND_MESSAGE", message: " " }],
      }),
    ).rejects.toThrow("dados obrigatórios");
    expect(prisma.automation.create).not.toHaveBeenCalled();
  });

  it("always scopes the execution history and rejects an automation from another workspace", async () => {
    vi.mocked(prisma.automation.findFirst).mockResolvedValueOnce(null);
    await expect(service.executions("workspace-a", "foreign-automation")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.automation.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign-automation", workspaceId: "workspace-a", deletedAt: null },
      select: { id: true },
    });
    expect(prisma.automationExecution.findMany).not.toHaveBeenCalled();
  });

  it("cancels waiting executions before queueing an inbound customer reply", async () => {
    vi.mocked(prisma.automationExecution.updateMany).mockResolvedValueOnce({ count: 1 } as never);
    queue.enqueue.mockResolvedValueOnce(undefined);
    await service.emit({
      workspaceId: "workspace-a",
      eventId: "message-a",
      eventType: "MESSAGE_RECEIVED",
      contactId: "contact-a",
    });
    expect(prisma.automationExecution.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId: "workspace-a", contactId: "contact-a", status: "WAITING" },
        data: expect.objectContaining({ status: "CANCELLED" }),
      }),
    );
    expect(queue.enqueue).toHaveBeenCalledOnce();
  });

  it("scopes builder options to the active workspace", async () => {
    vi.mocked(prisma.tag.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.workspaceMember.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.pipelineStage.findMany).mockResolvedValueOnce([]);
    await service.options("workspace-a");
    expect(prisma.tag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: "workspace-a", deletedAt: null } }),
    );
    expect(prisma.workspaceMember.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: "workspace-a", status: "active" } }),
    );
    expect(prisma.pipelineStage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ workspaceId: "workspace-a" }) }),
    );
  });

  it("creates a disabled rule after validating all ordered actions", async () => {
    vi.mocked(prisma.automation.create).mockResolvedValueOnce({ id: "rule-a" } as never);
    await service.create("workspace-a", {
      name: "Boas-vindas",
      trigger: "CONTACT_CREATED",
      actions: [
        { type: "SEND_MESSAGE", message: "Olá {{nome}}" },
        { type: "CREATE_TASK", title: "Retornar" },
      ],
    });
    expect(prisma.automation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workspaceId: "workspace-a",
          isActive: false,
          name: "Boas-vindas",
        }),
      }),
    );
  });

  it("accepts multiple AND conditions and validates inactive-deal trigger configuration", async () => {
    vi.mocked(prisma.automation.create).mockResolvedValueOnce({ id: "rule-a" } as never);
    await service.create("workspace-a", {
      name: "Oportunidade parada",
      trigger: "DEAL_INACTIVE",
      triggerConfig: { days: 5 },
      condition: [{ pipelineId: "pipeline-a" }, { ownerId: "user-a" }],
      actions: [
        { type: "SEND_MESSAGE", message: "Posso ajudar?", waitMinutes: 30 },
        { type: "CREATE_TASK", title: "Acompanhar" },
      ],
    });
    expect(prisma.automation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          triggerConfig: { days: 5 },
          condition: [{ pipelineId: "pipeline-a" }, { ownerId: "user-a" }],
        }),
      }),
    );
    await expect(
      service.create("workspace-a", {
        name: "Sem prazo",
        trigger: "DEAL_INACTIVE",
        triggerConfig: { days: 0 },
        actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      }),
    ).rejects.toThrow("prazo de inatividade");
  });

  it("rejects activation past the per-workspace active-rule limit", async () => {
    vi.mocked(prisma.automation.findFirst).mockResolvedValueOnce({
      id: "rule-a",
      name: "Regra",
      trigger: "CONTACT_CREATED",
      condition: null,
      actions: [],
      isActive: false,
    } as never);
    vi.mocked(prisma.automation.count).mockResolvedValueOnce(20);
    await expect(service.update("workspace-a", "rule-a", { isActive: true })).rejects.toThrow(
      "limite de 20 automações ativas",
    );
    expect(prisma.automation.update).not.toHaveBeenCalled();
  });

  it("clears a condition explicitly with JSON null and validates supported conditions", async () => {
    vi.mocked(prisma.automation.findFirst).mockResolvedValueOnce({
      id: "rule-a",
      name: "Regra",
      trigger: "MESSAGE_RECEIVED",
      condition: { contains: "preço" },
      actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      isActive: false,
    } as never);
    vi.mocked(prisma.automation.update).mockResolvedValueOnce({} as never);
    await service.update("workspace-a", "rule-a", { condition: null });
    expect(prisma.automation.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ condition: Prisma.DbNull }) }),
    );
    await expect(
      service.create("workspace-a", {
        name: "Regra",
        trigger: "MESSAGE_RECEIVED",
        condition: { contains: "x".repeat(101) },
        actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      }),
    ).rejects.toThrow("Condição inválida");
    await expect(
      service.create("workspace-a", {
        name: "Regra",
        trigger: "DEAL_STAGE_CHANGED",
        condition: { stageId: 5 },
        actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      }),
    ).rejects.toThrow("Condição inválida");
  });

  it("logs and absorbs queue failures after the business write", async () => {
    queue.enqueue.mockRejectedValueOnce(new Error("Redis indisponível"));
    await expect(
      service.emit({
        workspaceId: "workspace-a",
        eventId: "contact-a",
        eventType: "CONTACT_CREATED",
        contactId: "contact-a",
      }),
    ).resolves.toBeUndefined();
  });

  it("soft-deletes only a rule belonging to the requested workspace", async () => {
    vi.mocked(prisma.automation.updateMany).mockResolvedValueOnce({ count: 0 } as never);
    await expect(service.remove("workspace-a", "foreign-rule")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.automation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "foreign-rule", workspaceId: "workspace-a", deletedAt: null },
      }),
    );
  });

  it("returns workspace-scoped execution history for an owned rule", async () => {
    vi.mocked(prisma.automation.findFirst).mockResolvedValueOnce({ id: "rule-a" } as never);
    vi.mocked(prisma.automationExecution.findMany).mockResolvedValueOnce([]);
    await service.executions("workspace-a", "rule-a");
    expect(prisma.automationExecution.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId: "workspace-a", automationId: "rule-a" },
        take: 50,
      }),
    );
  });
});
