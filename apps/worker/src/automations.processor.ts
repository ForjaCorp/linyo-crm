import { Prisma, prisma } from "@linyo/database";
import { AUTOMATION_QUEUE, type AutomationEvent } from "@linyo/shared";
import { WHATSAPP_OUTBOUND_JOB_NAME, WHATSAPP_OUTBOUND_QUEUE_NAME } from "@linyo/whatsapp-provider";
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { type Job, Queue, Worker } from "bullmq";
import { setWorkerReady } from "./worker-readiness";

type Action = { type: string; id?: string; message?: string; title?: string };
function redisUrl() {
  if (!process.env.REDIS_URL) throw new Error("REDIS_URL is missing.");
  return process.env.REDIS_URL;
}

@Injectable()
export class AutomationsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AutomationsProcessor.name);
  private worker: Worker<AutomationEvent> | null = null;
  private outboundQueue: Queue | null = null;

  onModuleInit() {
    this.worker = new Worker<AutomationEvent>(AUTOMATION_QUEUE, (job) => this.process(job.data), {
      connection: { url: redisUrl() },
    });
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
    this.worker = null;
    this.outboundQueue = null;
    setWorkerReady(AUTOMATION_QUEUE, false);
  }

  async process(event: AutomationEvent) {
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
      const condition = automation.condition as { contains?: string; stageId?: string } | null;
      if (
        condition?.contains &&
        !event.text
          ?.toLocaleLowerCase("pt-BR")
          .includes(condition.contains.toLocaleLowerCase("pt-BR"))
      )
        continue;
      if (condition?.stageId && condition.stageId !== event.stageId) continue;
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
      if (execution.status === "COMPLETED") continue;
      try {
        for (const [index, action] of (automation.actions as Action[]).entries())
          await this.runAction(event, execution.id, index, action);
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
      default:
        throw new Error("Ação de automação desconhecida.");
    }
  }
}
