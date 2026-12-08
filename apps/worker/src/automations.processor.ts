import { createHash } from "node:crypto";
import { Prisma, prisma } from "@linyo/database";
import { AUTOMATION_QUEUE, type AutomationEvent } from "@linyo/shared";
import { WHATSAPP_OUTBOUND_JOB_NAME, WHATSAPP_OUTBOUND_QUEUE_NAME } from "@linyo/whatsapp-provider";
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { type Job, Queue, Worker } from "bullmq";
import { setWorkerReady } from "./worker-readiness";

type Action = { type: string; id?: string; message?: string; title?: string; waitMinutes?: number };
type Condition = {
  contains?: string;
  stageId?: string;
  pipelineId?: string;
  source?: string;
  tagId?: string;
  ownerId?: string;
};
function redisUrl() {
  if (!process.env.REDIS_URL) throw new Error("REDIS_URL is missing.");
  return process.env.REDIS_URL;
}

@Injectable()
export class AutomationsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AutomationsProcessor.name);
  private worker: Worker<AutomationEvent> | null = null;
  private outboundQueue: Queue | null = null;
  private automationQueue: Queue<AutomationEvent> | null = null;

  onModuleInit() {
    this.automationQueue = new Queue<AutomationEvent>(AUTOMATION_QUEUE, {
      connection: { url: redisUrl() },
    });
    void Promise.resolve(
      this.automationQueue.add("scan-inactive", {} as AutomationEvent, {
        repeat: { every: 60_000 },
        attempts: 4,
        backoff: { type: "exponential", delay: 1_000 },
        jobId: "scan-inactive-deals",
        removeOnComplete: true,
      }),
    ).catch((error: unknown) =>
      this.logger.error(
        `Could not schedule inactive deal scan: ${error instanceof Error ? error.message : "unknown error"}`,
      ),
    );
    this.worker = new Worker<AutomationEvent>(
      AUTOMATION_QUEUE,
      async (job) => {
        if (job.name === "scan-inactive") return this.scanInactiveDeals();
        if (job.name === "resume-actions") return this.resumeActions(job.data);
        return this.process(job.data);
      },
      {
        connection: { url: redisUrl() },
      },
    );
    this.worker.on("ready", () => setWorkerReady(AUTOMATION_QUEUE, true));
    this.worker.on("error", (error) => {
      setWorkerReady(AUTOMATION_QUEUE, false);
      this.logger.error(error.message);
    });
    this.worker.on("failed", (job, error) =>
      this.logger.error(`Automation event ${job?.id ?? "unknown"} failed: ${error.message}`),
    );
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.outboundQueue?.close();
    await this.automationQueue?.close();
    this.worker = null;
    this.outboundQueue = null;
    this.automationQueue = null;
    setWorkerReady(AUTOMATION_QUEUE, false);
  }

  async process(event: AutomationEvent) {
    if (event.eventType === "MESSAGE_RECEIVED") await this.cancelPendingFollowUps(event);
    if (event.eventType === "MESSAGE_RECEIVED" && !event.text) return;
    const automations = await prisma.automation.findMany({
      where: {
        workspaceId: event.workspaceId,
        trigger: event.eventType,
        isActive: true,
        deletedAt: null,
      },
    });
    for (const automation of automations) {
      if (
        event.eventType === "DEAL_INACTIVE" &&
        (automation.triggerConfig as { days?: number } | null)?.days !== event.inactivityDays
      )
        continue;
      const condition = automation.condition as Condition | Condition[] | null;
      const execution = await prisma.automationExecution.upsert({
        where: { automationId_eventId: { automationId: automation.id, eventId: event.eventId } },
        create: {
          workspaceId: event.workspaceId,
          automationId: automation.id,
          eventId: event.eventId,
          eventType: event.eventType,
          contactId: event.contactId,
          dealId: event.dealId,
          status: "RUNNING",
          startedAt: new Date(),
        },
        update: {},
      });
      if (["COMPLETED", "SKIPPED", "CANCELLED"].includes(execution.status)) continue;
      if (execution.status === "WAITING") continue;
      if (execution.nextActionIndex > 0) {
        await this.resumeActions(event);
        continue;
      }
      try {
        const skipReason = await this.conditionSkipReason(event, condition);
        if (skipReason) {
          await prisma.automationExecution.update({
            where: { id: execution.id },
            data: { status: "SKIPPED", errorMessage: skipReason, finishedAt: new Date() },
          });
          continue;
        }
        const actions = automation.actions as Action[];
        let waiting = false;
        for (const [index, action] of actions.entries()) {
          await this.runAction(event, execution.id, index, action);
          if (action.waitMinutes && index < actions.length - 1) {
            const nextActionIndex = index + 1;
            const delay = action.waitMinutes * 60_000;
            await prisma.automationExecution.update({
              where: { id: execution.id },
              data: { status: "WAITING", nextActionIndex, finishedAt: null },
            });
            if (!this.automationQueue) throw new Error("A fila de automações não está disponível.");
            await this.automationQueue.add("resume-actions", event, {
              jobId: `resume-${execution.id}-${nextActionIndex}`,
              delay,
              attempts: 4,
              backoff: { type: "exponential", delay: 1_000 },
              removeOnComplete: true,
            });
            waiting = true;
            break;
          }
        }
        if (waiting) continue;
        await prisma.automationExecution.update({
          where: { id: execution.id },
          data: { status: "COMPLETED", errorMessage: null, finishedAt: new Date() },
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Não foi possível concluir a automação";
        await prisma.automationExecution.update({
          where: { id: execution.id },
          data: { status: "FAILED", errorMessage: message.slice(0, 500), finishedAt: new Date() },
        });
        throw error;
      }
    }
  }

  private async conditionSkipReason(
    event: AutomationEvent,
    condition: Condition | Condition[] | null,
  ) {
    if (!condition) return null;
    const conditions = Array.isArray(condition) ? condition : [condition];
    for (const item of conditions) {
      const reason = await this.singleConditionSkipReason(event, item);
      if (reason) return reason;
    }
    return null;
  }

  private async singleConditionSkipReason(event: AutomationEvent, condition: Condition) {
    if (
      condition.contains &&
      !event.text
        ?.toLocaleLowerCase("pt-BR")
        .includes(condition.contains.toLocaleLowerCase("pt-BR"))
    )
      return `Mensagem não contém “${condition.contains}”.`;
    if (!event.contactId) return "O evento não tem contato para avaliar as condições.";
    const contact = await prisma.contact.findFirst({
      where: { id: event.contactId, workspaceId: event.workspaceId, deletedAt: null },
      include: { tags: { select: { tagId: true } } },
    });
    if (!contact) return "O contato do evento não foi encontrado neste workspace.";
    if (condition.source && contact.lastSource !== condition.source)
      return "A origem do contato não corresponde à condição.";
    if (condition.ownerId && contact.ownerId !== condition.ownerId)
      return "O responsável do contato não corresponde à condição.";
    if (condition.tagId && !contact.tags.some(({ tagId }) => tagId === condition.tagId))
      return "O contato não possui a etiqueta selecionada.";
    if (condition.stageId || condition.pipelineId) {
      const deal = event.dealId
        ? await prisma.deal.findFirst({
            where: { id: event.dealId, workspaceId: event.workspaceId, deletedAt: null },
            select: { pipelineStageId: true, pipelineId: true },
          })
        : null;
      if (!deal) return "O evento não está ligado a uma oportunidade para avaliar funil ou etapa.";
      if (condition.stageId && deal.pipelineStageId !== condition.stageId)
        return "A etapa da oportunidade não corresponde à condição.";
      if (condition.pipelineId && deal.pipelineId !== condition.pipelineId)
        return "O funil da oportunidade não corresponde à condição.";
    }
    return null;
  }

  private async scanInactiveDeals() {
    await this.restorePendingActions();
    const rules = await prisma.automation.findMany({
      where: { trigger: "DEAL_INACTIVE", isActive: true, deletedAt: null },
      select: { workspaceId: true, id: true, triggerConfig: true },
    });
    const now = Date.now();
    for (const rule of rules) {
      const days = Number((rule.triggerConfig as { days?: number } | null)?.days);
      if (!Number.isInteger(days) || days < 1) continue;
      const cutoff = new Date(now - days * 86_400_000);
      const deals = await prisma.deal.findMany({
        where: {
          workspaceId: rule.workspaceId,
          status: "OPEN",
          deletedAt: null,
          updatedAt: { lte: cutoff },
          contact: {
            conversations: {
              none: { workspaceId: rule.workspaceId, lastMessageAt: { gt: cutoff } },
            },
          },
        },
        select: {
          id: true,
          contactId: true,
          updatedAt: true,
          contact: {
            select: {
              conversations: {
                where: { workspaceId: rule.workspaceId, lastMessageAt: { not: null } },
                orderBy: { lastMessageAt: "desc" },
                take: 1,
                select: { lastMessageAt: true },
              },
            },
          },
        },
      });
      for (const deal of deals) {
        const lastMessageAt = deal.contact.conversations[0]?.lastMessageAt;
        const inactiveSince =
          lastMessageAt && lastMessageAt > deal.updatedAt ? lastMessageAt : deal.updatedAt;
        await this.process({
          workspaceId: rule.workspaceId,
          eventId: `inactive-${deal.id}-${inactiveSince.toISOString()}-${days}`,
          eventType: "DEAL_INACTIVE",
          dealId: deal.id,
          contactId: deal.contactId,
          inactivityDays: days,
        });
      }
    }
  }

  private async restorePendingActions() {
    if (!this.automationQueue) return;
    const pending = await prisma.automationExecution.findMany({
      where: { status: "WAITING" },
      select: {
        id: true,
        workspaceId: true,
        eventId: true,
        eventType: true,
        contactId: true,
        dealId: true,
        nextActionIndex: true,
      },
    });
    for (const execution of pending) {
      const jobId = `resume-${execution.id}-${execution.nextActionIndex}`;
      if (await this.automationQueue.getJob(jobId)) continue;
      await this.automationQueue.add(
        "resume-actions",
        {
          workspaceId: execution.workspaceId,
          eventId: execution.eventId,
          eventType: execution.eventType as AutomationEvent["eventType"],
          contactId: execution.contactId ?? undefined,
          dealId: execution.dealId ?? undefined,
        },
        {
          jobId,
          attempts: 4,
          backoff: { type: "exponential", delay: 1_000 },
          removeOnComplete: true,
        },
      );
    }
  }

  private async cancelPendingFollowUps(event: AutomationEvent) {
    if (!event.contactId) return;
    await prisma.automationExecution.updateMany({
      where: { workspaceId: event.workspaceId, contactId: event.contactId, status: "WAITING" },
      data: {
        status: "CANCELLED",
        errorMessage: "Follow-up cancelado porque o cliente respondeu.",
        finishedAt: new Date(),
      },
    });
  }

  private async resumeActions(event: AutomationEvent) {
    const execution = await prisma.automationExecution.findFirst({
      where: {
        workspaceId: event.workspaceId,
        eventId: event.eventId,
        status: { in: ["WAITING", "FAILED"] },
      },
      include: { automation: true },
    });
    if (!execution) return;
    await prisma.automationExecution.update({
      where: { id: execution.id },
      data: { status: "RUNNING" },
    });
    const actions = execution.automation.actions as Action[];
    try {
      for (let index = execution.nextActionIndex; index < actions.length; index++) {
        const action = actions[index];
        await this.runAction(event, execution.id, index, action);
        if (action.waitMinutes && index < actions.length - 1) {
          const nextActionIndex = index + 1;
          await prisma.automationExecution.update({
            where: { id: execution.id },
            data: { nextActionIndex, status: "WAITING" },
          });
          if (!this.automationQueue) throw new Error("A fila de automações não está disponível.");
          await this.automationQueue.add("resume-actions", event, {
            jobId: `resume-${execution.id}-${nextActionIndex}`,
            delay: action.waitMinutes * 60_000,
            attempts: 4,
            backoff: { type: "exponential", delay: 1_000 },
            removeOnComplete: true,
          });
          return;
        }
      }
      await prisma.automationExecution.update({
        where: { id: execution.id },
        data: { status: "COMPLETED", finishedAt: new Date() },
      });
    } catch (error) {
      await prisma.automationExecution.update({
        where: { id: execution.id },
        data: {
          status: "FAILED",
          errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Falha na automação",
          finishedAt: new Date(),
        },
      });
      throw error;
    }
  }

  private async runAction(
    event: AutomationEvent,
    executionId: string,
    actionIndex: number,
    action: Action,
  ) {
    if (!event.contactId) throw new Error("Este evento não está ligado a um contato.");
    const contact = await prisma.contact.findFirst({
      where: { id: event.contactId, workspaceId: event.workspaceId, deletedAt: null },
    });
    if (!contact) throw new Error("O contato desta automação não foi encontrado.");
    const admin = await prisma.workspaceMember.findFirst({
      where: { workspaceId: event.workspaceId, role: "ADMIN", status: "active" },
      select: { userId: true },
    });
    if (!admin) throw new Error("Não há administrador ativo para registrar a ação.");

    switch (action.type) {
      case "SEND_MESSAGE": {
        if (contact.optOut) throw new Error("O contato pediu para não receber mensagens.");
        if (!event.conversationId)
          throw new Error("Não há conversa de WhatsApp para enviar a mensagem.");
        const conversation = await prisma.conversation.findFirst({
          where: {
            id: event.conversationId,
            workspaceId: event.workspaceId,
            contactId: contact.id,
          },
          include: { whatsappAccount: true },
        });
        if (!conversation || conversation.whatsappAccount.status !== "CONNECTED")
          throw new Error("O WhatsApp não está conectado para esta conversa.");
        if (!action.message) throw new Error("A mensagem automática está vazia.");
        const messageText = action.message;
        const messageId = `${executionId.slice(0, 33)}${(actionIndex + 1).toString(16).padStart(3, "0")}`;
        await prisma.$transaction(
          async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${contact.id}))`;
            const existing = await tx.message.findFirst({ where: { id: messageId } });
            if (existing) return;
            const sentRecently = await tx.message.count({
              where: {
                workspaceId: event.workspaceId,
                contactId: contact.id,
                direction: "OUTBOUND",
                isAutomated: true,
                status: { not: "FAILED" },
                occurredAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
              },
            });
            if (sentRecently >= 3)
              throw new Error(
                "Limite de 3 mensagens automáticas por contato em 24 horas atingido.",
              );
            const content = messageText.replaceAll("{{nome}}", contact.name);
            await tx.message.create({
              data: {
                id: messageId,
                workspaceId: event.workspaceId,
                whatsappAccountId: conversation.whatsappAccountId,
                conversationId: conversation.id,
                contactId: contact.id,
                direction: "OUTBOUND",
                isAutomated: true,
                messageType: "TEXT",
                content,
                status: "PENDING",
                occurredAt: new Date(),
              },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
        );
        this.outboundQueue ??= new Queue(WHATSAPP_OUTBOUND_QUEUE_NAME, {
          connection: { url: redisUrl() },
        });
        await this.outboundQueue.add(
          WHATSAPP_OUTBOUND_JOB_NAME,
          { messageId, workspaceId: event.workspaceId },
          { jobId: messageId, attempts: 3, removeOnComplete: true, removeOnFail: false },
        );
        return;
      }
      case "CREATE_TASK": {
        if (!action.title) throw new Error("O título da tarefa está vazio.");
        const taskTitle = action.title;
        await prisma.$transaction(async (tx) => {
          const taskId = `${executionId.slice(0, 33)}${(actionIndex + 1).toString(16).padStart(3, "0")}`;
          const existing = await tx.task.findFirst({ where: { id: taskId } });
          if (existing) return;
          const deal = event.dealId
            ? await tx.deal.findFirst({
                where: {
                  id: event.dealId,
                  workspaceId: event.workspaceId,
                  contactId: contact.id,
                  deletedAt: null,
                },
                select: { id: true },
              })
            : null;
          if (event.dealId && !deal)
            throw new Error("A oportunidade do evento não pertence a este contato/workspace.");
          await tx.task.create({
            data: {
              id: taskId,
              workspaceId: event.workspaceId,
              contactId: contact.id,
              dealId: deal?.id,
              createdByUserId: admin.userId,
              title: taskTitle,
              assignedToUserId: contact.ownerId ?? admin.userId,
            },
          });
          await tx.timelineEvent.create({
            data: {
              workspaceId: event.workspaceId,
              contactId: contact.id,
              dealId: deal?.id,
              actorType: "automation",
              eventType: "task.created",
              title: "Tarefa criada pela automação",
              description: action.title,
            },
          });
        });
        return;
      }
      case "ADD_TAG": {
        const tag = await prisma.tag.findFirst({
          where: { id: action.id, workspaceId: event.workspaceId, deletedAt: null },
        });
        if (!tag) throw new Error("A etiqueta selecionada não existe mais.");
        await prisma.contactTag.upsert({
          where: { contactId_tagId: { contactId: contact.id, tagId: tag.id } },
          create: { workspaceId: event.workspaceId, contactId: contact.id, tagId: tag.id },
          update: {},
        });
        return;
      }
      case "MOVE_STAGE": {
        if (!event.dealId) throw new Error("O evento não está ligado a uma oportunidade.");
        const stage = await prisma.pipelineStage.findFirst({
          where: { id: action.id, workspaceId: event.workspaceId, deletedAt: null },
        });
        if (!stage) throw new Error("A etapa selecionada não existe mais.");
        const deal = await prisma.deal.findFirst({
          where: { id: event.dealId, workspaceId: event.workspaceId, deletedAt: null },
        });
        if (!deal || stage.pipelineId !== deal.pipelineId || stage.stageType !== "OPEN")
          throw new Error("A oportunidade não pode ser movida para essa etapa.");
        await prisma.$transaction(async (tx) => {
          await tx.deal.update({ where: { id: deal.id }, data: { pipelineStageId: stage.id } });
          await tx.timelineEvent.create({
            data: {
              workspaceId: event.workspaceId,
              contactId: contact.id,
              dealId: deal.id,
              actorType: "automation",
              eventType: "deal.stage_changed",
              title: "Oportunidade movida pela automação",
              metadata: { fromStageId: deal.pipelineStageId, toStageId: stage.id },
            },
          });
        });
        return;
      }
      case "ASSIGN_OWNER": {
        const member = await prisma.workspaceMember.findFirst({
          where: { workspaceId: event.workspaceId, userId: action.id, status: "active" },
          select: { userId: true },
        });
        if (!member) throw new Error("O responsável selecionado não pertence a esta empresa.");
        await prisma.contact.update({
          where: { id: contact.id },
          data: { ownerId: member.userId },
        });
        if (event.dealId)
          await prisma.deal.updateMany({
            where: { id: event.dealId, workspaceId: event.workspaceId },
            data: { ownerId: member.userId },
          });
        return;
      }
      case "CALL_WEBHOOK": {
        const digest = createHash("sha256")
          .update(`${executionId}:${actionIndex}`)
          .digest("hex")
          .slice(0, 32);
        const eventId = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-5${digest.slice(13, 16)}-a${digest.slice(17, 20)}-${digest.slice(20)}`;
        const existing = await prisma.timelineEvent.findFirst({
          where: { id: eventId, workspaceId: event.workspaceId },
          select: { id: true },
        });
        if (!existing)
          await prisma.timelineEvent.create({
            data: {
              id: eventId,
              workspaceId: event.workspaceId,
              contactId: contact.id,
              dealId: event.dealId,
              actorType: "automation",
              eventType: "automation.webhook_called",
              title: "Webhook chamado pela automação",
              metadata: { executionId },
            },
          });
        return;
      }
      default:
        throw new Error("Ação de automação desconhecida.");
    }
  }
}
