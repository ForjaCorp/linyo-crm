import { prisma } from "@linyo/database";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AutomationsProcessor } from "./automations.processor";

vi.mock("@linyo/database", async (load) => {
  const actual = await load<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      automation: { findMany: vi.fn() },
      automationExecution: {
        upsert: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      contact: { findFirst: vi.fn(), update: vi.fn() },
      workspaceMember: { findFirst: vi.fn() },
      conversation: { findFirst: vi.fn() },
      tag: { findFirst: vi.fn() },
      contactTag: { upsert: vi.fn() },
      pipelineStage: { findFirst: vi.fn() },
      deal: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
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
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (processor as unknown as { automationQueue: null }).automationQueue = null;
  });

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

  it("cancels pending follow-ups in the same workspace when a customer replies", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([]);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "reply-1",
      eventType: "MESSAGE_RECEIVED",
      contactId: "contact-a",
      text: "Oi",
    });
    expect(prisma.automationExecution.updateMany).toHaveBeenCalledWith({
      where: { workspaceId: "workspace-a", contactId: "contact-a", status: "WAITING" },
      data: expect.objectContaining({ status: "CANCELLED" }),
    });
  });

  it("evaluates all conditions and skips when any one does not match", async () => {
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      {
        id: "rule-a",
        condition: [{ source: "referral" }, { tagId: "tag-a" }],
        actions: [{ type: "CREATE_TASK", title: "Ligar" }],
      },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({
      id: "contact-a",
      lastSource: "referral",
      ownerId: null,
      tags: [],
    } as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "contact-a",
      eventType: "CONTACT_CREATED",
      contactId: "contact-a",
    });
    expect(prisma.automationExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "SKIPPED" }) }),
    );
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it("persists the next action and schedules continuation with a BullMQ delay", async () => {
    const add = vi.fn().mockResolvedValue(undefined);
    (processor as unknown as { automationQueue: { add: typeof add } }).automationQueue = { add };
    vi.spyOn(processor as never, "runAction").mockResolvedValue(undefined);
    vi.mocked(prisma.automation.findMany).mockResolvedValueOnce([
      {
        id: "rule-a",
        condition: null,
        actions: [
          { type: "CREATE_TASK", title: "Primeiro", waitMinutes: 15 },
          { type: "CREATE_TASK", title: "Segundo" },
        ],
      },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await processor.process({
      workspaceId: "workspace-a",
      eventId: "deal-event",
      eventType: "DEAL_STAGE_CHANGED",
      contactId: "contact-a",
    });
    expect(prisma.automationExecution.update).toHaveBeenCalledWith({
      where: { id: "run-a" },
      data: { status: "WAITING", nextActionIndex: 1, finishedAt: null },
    });
    expect(add).toHaveBeenCalledWith(
      "resume-actions",
      expect.objectContaining({ eventId: "deal-event" }),
      expect.objectContaining({ delay: 900_000 }),
    );
  });

  it("resumes from the persisted action cursor after a worker restart", async () => {
    const runAction = vi.spyOn(processor as never, "runAction").mockResolvedValue(undefined);
    vi.mocked(prisma.automationExecution.findFirst).mockResolvedValueOnce({
      id: "run-a",
      nextActionIndex: 1,
      automation: { actions: [{ type: "CREATE_TASK" }, { type: "CALL_WEBHOOK" }] },
    } as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await (
      processor as unknown as {
        resumeActions: (event: import("@linyo/shared").AutomationEvent) => Promise<void>;
      }
    ).resumeActions({
      workspaceId: "workspace-a",
      eventId: "event-a",
      eventType: "CONTACT_CREATED",
      contactId: "contact-a",
    });
    expect(runAction).toHaveBeenCalledOnce();
    expect(runAction).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: "event-a" }),
      "run-a",
      1,
      { type: "CALL_WEBHOOK" },
    );
    expect(prisma.automationExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "run-a" },
        data: expect.objectContaining({ status: "COMPLETED" }),
      }),
    );
  });

  it("requeues persisted waiting executions if a delayed BullMQ job is missing after restart", async () => {
    const add = vi.fn().mockResolvedValue(undefined);
    (
      processor as unknown as { automationQueue: { add: typeof add; getJob: () => Promise<null> } }
    ).automationQueue = {
      add,
      getJob: vi.fn().mockResolvedValue(null),
    };
    vi.mocked(prisma.automationExecution.findMany).mockResolvedValueOnce([
      {
        id: "run-a",
        workspaceId: "workspace-a",
        eventId: "event-a",
        eventType: "DEAL_INACTIVE",
        contactId: "contact-a",
        dealId: "deal-a",
        nextActionIndex: 2,
      },
    ] as never);
    await (
      processor as unknown as { restorePendingActions: () => Promise<void> }
    ).restorePendingActions();
    expect(add).toHaveBeenCalledWith(
      "resume-actions",
      expect.objectContaining({ eventId: "event-a" }),
      expect.objectContaining({ jobId: "resume-run-a-2", attempts: 4 }),
    );
  });

  it("scans only stale open deals in each rule workspace and emits an inactivity event", async () => {
    const rule = { id: "rule-a", workspaceId: "workspace-a", triggerConfig: { days: 5 } };
    vi.mocked(prisma.automation.findMany)
      .mockResolvedValueOnce([rule] as never)
      .mockResolvedValueOnce([{ ...rule, condition: null, actions: [] }] as never);
    vi.mocked(prisma.deal.findMany).mockResolvedValueOnce([
      {
        id: "deal-a",
        contactId: "contact-a",
        updatedAt: new Date("2026-01-01T00:00:00Z"),
        contact: { conversations: [] },
      },
    ] as never);
    vi.mocked(prisma.automationExecution.upsert).mockResolvedValueOnce({
      id: "run-a",
      status: "RUNNING",
    } as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValueOnce({} as never);
    await (processor as unknown as { scanInactiveDeals: () => Promise<void> }).scanInactiveDeals();
    expect(prisma.deal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: "workspace-a",
          status: "OPEN",
          contact: expect.any(Object),
        }),
      }),
    );
    expect(prisma.automationExecution.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          automationId_eventId: {
            automationId: "rule-a",
            eventId: expect.stringContaining("inactive-deal-a-"),
          },
        },
        create: expect.objectContaining({
          eventType: "DEAL_INACTIVE",
          workspaceId: "workspace-a",
          dealId: "deal-a",
        }),
      }),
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
      deal: { findFirst: vi.fn(), update: vi.fn() },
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

  it("does not link an automated task to a deal from another workspace", async () => {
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
      deal: { findFirst: vi.fn().mockResolvedValue(null) },
      timelineEvent: { create: vi.fn() },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (
      callback: (client: unknown) => unknown,
    ) => callback(tx)) as never);
    vi.mocked(prisma.automationExecution.update).mockResolvedValue({} as never);

    await expect(
      processor.process({
        workspaceId: "workspace-a",
        eventId: "created",
        eventType: "CONTACT_CREATED",
        contactId: "contact-a",
        dealId: "deal-from-b",
      }),
    ).rejects.toThrow("não pertence a este contato/workspace");

    expect(tx.deal.findFirst).toHaveBeenCalledWith({
      where: {
        id: "deal-from-b",
        workspaceId: "workspace-a",
        contactId: "contact-a",
        deletedAt: null,
      },
      select: { id: true },
    });
    expect(tx.task.create).not.toHaveBeenCalled();
    expect(tx.timelineEvent.create).not.toHaveBeenCalled();
    expect(prisma.automationExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "FAILED" }) }),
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
