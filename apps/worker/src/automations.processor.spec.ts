import { prisma } from "@linyo/database";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AutomationsProcessor } from "./automations.processor";

vi.mock("@linyo/database", async (load) => {
  const actual = await load<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      automation: { findMany: vi.fn() },
      automationExecution: { upsert: vi.fn(), update: vi.fn() },
      contact: { findFirst: vi.fn(), update: vi.fn() },
      workspaceMember: { findFirst: vi.fn() },
      conversation: { findFirst: vi.fn() },
      tag: { findFirst: vi.fn() },
      contactTag: { upsert: vi.fn() },
      pipelineStage: { findFirst: vi.fn() },
      deal: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
      message: { findFirst: vi.fn(), count: vi.fn(), create: vi.fn() },
      task: { findFirst: vi.fn(), create: vi.fn() },
      timelineEvent: { create: vi.fn(), findFirst: vi.fn() },
      $transaction: vi.fn(),
    },
  };
});
vi.mock("bullmq", () => ({
  Queue: vi.fn(() => ({ add: vi.fn(), close: vi.fn() })),
  Worker: vi.fn(),
}));

describe("AutomationsProcessor", () => {
  const processor = new AutomationsProcessor();
  beforeEach(() => vi.clearAllMocks());

  it("queries only active rules in the event workspace and skips a completed event idempotently", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      {
        id: "rule-a",
        workspaceId: "workspace-a",
        condition: null,
        actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "COMPLETED",
    } as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "message-a",
      eventType: "MESSAGE_RECEIVED",
      contactId: "contact-a",
      text: "Olá",
    });
    expect(prisma.automation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: "workspace-a",
          trigger: "MESSAGE_RECEIVED",
          isActive: true,
          deletedAt: null,
        },
      }),
    );
    expect(prisma.automationExecution.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { automationId_eventId: { automationId: "rule-a", eventId: "message-a" } },
      }),
    );
    expect(prisma.contact.findFirst).not.toHaveBeenCalled();
    expect(prisma.automationExecution.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: {} }),
    );
  });

  it("records a skipped execution and its reason when a tag condition does not match", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      {
        id: "rule-a",
        condition: { tagId: "tag-a" },
        actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      tags: [{ tagId: "tag-b" }],
    } as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);

    await processor.process({
      workspaceId: "workspace-a",
      eventId: "contact-a",
      eventType: "CONTACT_CREATED",
      contactId: "contact-a",
    });

    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: { id: "contact-a", workspaceId: "workspace-a", deletedAt: null },
      include: { tags: { select: { tagId: true } } },
    });
    expect(prisma.automationExecution.update).toHaveBeenCalledWith({
      where: { id: "run-a" },
      data: {
        status: "SKIPPED",
        errorMessage: "O contato não possui a etiqueta selecionada.",
        finishedAt: expect.any(Date),
      },
    });
  });

  it("emits an idempotent timeline event for subscribed outgoing webhooks", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      { id: "rule-a", condition: null, actions: [{ type: "CALL_WEBHOOK" }] },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      ownerId: null,
    } as never);
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValueOnce({
      userId: "admin-a",
    } as never);
    vi.mocked(prisma.timelineEvent.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.timelineEvent.create).mockResolvedValueOnce({} as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);

    await processor.process({
      workspaceId: "workspace-a",
      eventId: "contact-a",
      eventType: "CONTACT_CREATED",
      contactId: "contact-a",
    });

    expect(prisma.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: "workspace-a",
        contactId: "contact-a",
        actorType: "automation",
        eventType: "automation.webhook_called",
      }),
    });
  });

  it("does not create an automated message after the per-contact 24-hour cap", async () => {
    process.env.REDIS_URL = "redis://127.0.0.1:6379";
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      {
        id: "rule-a",
        condition: null,
        actions: [{ type: "SEND_MESSAGE", message: "Olá {{nome}}" }],
      },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      name: "João Silva",
      optOut: false,
      ownerId: null,
    } as never);
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValueOnce({
      userId: "admin-a",
    } as never);
    vi.mocked(prisma.conversation.findFirst).mockResolvedValueOnce({
      id: "conversation-a",
      whatsappAccountId: "account-a",
      whatsappAccount: { status: "CONNECTED" },
    } as never);
    const tx = {
      $executeRaw: vi.fn(),
      message: {
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(3),
        create: vi.fn(),
      },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (
      callback: (client: unknown) => unknown,
    ) => callback(tx)) as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await expect(
      processor.process({
        workspaceId: "workspace-a",
        eventId: "message-a",
        eventType: "MESSAGE_RECEIVED",
        contactId: "contact-a",
        conversationId: "conversation-a",
        text: "Olá",
      }),
    ).rejects.toThrow("Limite de 3 mensagens automáticas");
    expect(tx.message.create).not.toHaveBeenCalled();
    expect(tx.message.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        isAutomated: true,
        status: { not: "FAILED" },
      }),
    });
    expect(prisma.automationExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "FAILED",
          errorMessage: expect.stringContaining("Limite de 3"),
        }),
      }),
    );
  });

  it("records a readable failure when the referenced contact is outside the workspace", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      { id: "rule-a", condition: null, actions: [{ type: "CREATE_TASK", title: "Ligar" }] },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await expect(
      processor.process({
        workspaceId: "workspace-a",
        eventId: "new-contact-a",
        eventType: "CONTACT_CREATED",
        contactId: "foreign-contact",
      }),
    ).rejects.toThrow("não foi encontrado");
    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign-contact", workspaceId: "workspace-a", deletedAt: null },
    });
    expect(prisma.automationExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "FAILED",
          errorMessage: "O contato desta automação não foi encontrado.",
        }),
      }),
    );
  });

  it("ignores empty messages and records a skipped word condition", async () => {
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "empty",
      eventType: "MESSAGE_RECEIVED",
      text: "",
    });
    expect(prisma.automation.findMany).not.toHaveBeenCalled();
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      { id: "rule-a", condition: { contains: "preço" }, actions: [] },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "other",
      eventType: "MESSAGE_RECEIVED",
      text: "Oi",
    });
    expect(prisma.automationExecution.update).toHaveBeenCalledWith({
      where: { id: "run-a" },
      data: {
        status: "SKIPPED",
        errorMessage: "Mensagem não contém “preço”.",
        finishedAt: expect.any(Date),
      },
    });
  });

  it("creates the task and timeline as an automation actor", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      { id: "rule-a", condition: null, actions: [{ type: "CREATE_TASK", title: "Retornar" }] },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      name: "João",
      optOut: false,
      ownerId: "seller-a",
    } as never);
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValueOnce({
      userId: "admin-a",
    } as never);
    const tx = {
      task: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn() },
      deal: { update: vi.fn() },
      timelineEvent: { create: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (
      callback: (client: unknown) => unknown,
    ) => callback(tx)) as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "created",
      eventType: "CONTACT_CREATED",
      contactId: "contact-a",
    });
    expect(tx.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ assignedToUserId: "seller-a", title: "Retornar" }),
      }),
    );
    expect(tx.timelineEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ actorType: "automation", eventType: "task.created" }),
      }),
    );
    expect(prisma.automationExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "COMPLETED" }) }),
    );
  });

  it("adds a workspace tag idempotently", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      { id: "rule-a", condition: null, actions: [{ type: "ADD_TAG", id: "tag-a" }] },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      name: "João",
      optOut: false,
    } as never);
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValueOnce({
      userId: "admin-a",
    } as never);
    vi.mocked(prisma.tag.findFirst).mockResolvedValueOnce({ id: "tag-a" } as never);
    vi.mocked(prisma.contactTag.upsert).mockResolvedValueOnce({} as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "created",
      eventType: "CONTACT_CREATED",
      contactId: "contact-a",
    });
    expect(prisma.tag.findFirst).toHaveBeenCalledWith({
      where: { id: "tag-a", workspaceId: "workspace-a", deletedAt: null },
    });
    expect(prisma.contactTag.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { contactId_tagId: { contactId: "contact-a", tagId: "tag-a" } },
      }),
    );
  });

  it("moves a deal only to an open stage from its own pipeline", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      { id: "rule-a", condition: null, actions: [{ type: "MOVE_STAGE", id: "stage-b" }] },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      name: "João",
      optOut: false,
    } as never);
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValueOnce({
      userId: "admin-a",
    } as never);
    vi.mocked(prisma.pipelineStage.findFirst).mockResolvedValueOnce({
      id: "stage-b",
      pipelineId: "pipeline-a",
      stageType: "OPEN",
    } as never);
    vi.mocked(prisma.deal.findFirst).mockResolvedValueOnce({
      id: "deal-a",
      pipelineId: "pipeline-a",
    } as never);
    const tx = { deal: { update: vi.fn() }, timelineEvent: { create: vi.fn() } };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (
      callback: (client: unknown) => unknown,
    ) => callback(tx)) as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "stage-change",
      eventType: "DEAL_STAGE_CHANGED",
      contactId: "contact-a",
      dealId: "deal-a",
      stageId: "stage-a",
    });
    expect(prisma.deal.findFirst).toHaveBeenCalledWith({
      where: { id: "deal-a", workspaceId: "workspace-a", deletedAt: null },
    });
    expect(tx.deal.update).toHaveBeenCalledWith({
      where: { id: "deal-a" },
      data: { pipelineStageId: "stage-b" },
    });
    expect(tx.timelineEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ actorType: "automation", eventType: "deal.stage_changed" }),
      }),
    );
  });

  it("assigns contact and deal to an active member of the same workspace", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      { id: "rule-a", condition: null, actions: [{ type: "ASSIGN_OWNER", id: "seller-b" }] },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      name: "João",
      optOut: false,
    } as never);
    vi.mocked(prisma.workspaceMember.findFirst)
      .mockResolvedValueOnce({ userId: "admin-a" } as never)
      .mockResolvedValueOnce({ userId: "seller-b" } as never);
    vi.mocked(prisma.contact.update).mockResolvedValueOnce({} as never);
    vi.mocked(prisma.deal.updateMany).mockResolvedValueOnce({ count: 1 } as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "created",
      eventType: "CONTACT_CREATED",
      contactId: "contact-a",
      dealId: "deal-a",
    });
    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: "contact-a" },
      data: { ownerId: "seller-b" },
    });
    expect(prisma.deal.updateMany).toHaveBeenCalledWith({
      where: { id: "deal-a", workspaceId: "workspace-a" },
      data: { ownerId: "seller-b" },
    });
  });
});
