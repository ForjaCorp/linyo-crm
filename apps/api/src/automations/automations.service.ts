import { Prisma, prisma } from "@linyo/database";
import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { AutomationEventQueue } from "./automation-event.queue";

const triggers = [
  "MESSAGE_RECEIVED",
  "CONTACT_CREATED",
  "DEAL_STAGE_CHANGED",
  "DEAL_INACTIVE",
] as const;
const actionTypes = [
  "SEND_MESSAGE",
  "CREATE_TASK",
  "ADD_TAG",
  "MOVE_STAGE",
  "ASSIGN_OWNER",
  "CALL_WEBHOOK",
] as const;

type AutomationAction = { type: (typeof actionTypes)[number]; [key: string]: string };

@Injectable()
export class AutomationsService {
  private readonly logger = new Logger(AutomationsService.name);
  constructor(private readonly queue: AutomationEventQueue) {}

  list(workspaceId: string): Promise<unknown[]> {
    return prisma.automation.findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        trigger: true,
        triggerConfig: true,
        condition: true,
        actions: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async options(workspaceId: string): Promise<unknown> {
    const [tags, members, stages] = await Promise.all([
      prisma.tag.findMany({
        where: { workspaceId, deletedAt: null },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.workspaceMember.findMany({
        where: { workspaceId, status: "active" },
        select: { userId: true, user: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      }),
      prisma.pipelineStage.findMany({
        where: { workspaceId, deletedAt: null, stageType: "OPEN", pipeline: { deletedAt: null } },
        select: { id: true, key: true, name: true, pipelineId: true },
        orderBy: { position: "asc" },
      }),
    ]);
    return {
      tags,
      members: members.map(({ userId, user }) => ({ id: userId, name: user.name })),
      stages,
    };
  }

  async create(
    workspaceId: string,
    input: {
      name: string;
      trigger: string;
      triggerConfig?: unknown;
      condition?: unknown;
      actions: unknown;
    },
  ): Promise<unknown> {
    const value = this.validate(input);
    return prisma.automation.create({ data: { workspaceId, ...value, isActive: false } });
  }

  async update(
    workspaceId: string,
    id: string,
    input: {
      name?: string;
      trigger?: string;
      triggerConfig?: unknown;
      condition?: unknown;
      actions?: unknown;
      isActive?: boolean;
    },
  ): Promise<unknown> {
    const current = await prisma.automation.findFirst({
      where: { id, workspaceId, deletedAt: null },
    });
    if (!current) throw new NotFoundException("Automação não encontrada");
    const value =
      input.trigger ||
      input.triggerConfig !== undefined ||
      input.actions ||
      input.name !== undefined ||
      input.condition !== undefined
        ? this.validate({
            name: input.name ?? current.name,
            trigger: input.trigger ?? current.trigger,
            triggerConfig: input.triggerConfig ?? current.triggerConfig,
            condition: input.condition !== undefined ? input.condition : current.condition,
            actions: input.actions ?? current.actions,
          })
        : {};
    if (typeof input.isActive === "boolean" && input.isActive) {
      const count = await prisma.automation.count({
        where: { workspaceId, isActive: true, deletedAt: null },
      });
      if (!current.isActive && count >= 20)
        throw new BadRequestException("Este workspace já tem o limite de 20 automações ativas");
    }
    return prisma.automation.update({
      where: { id },
      data: {
        ...value,
        ...(typeof input.isActive === "boolean" ? { isActive: input.isActive } : {}),
      },
    });
  }

  async remove(workspaceId: string, id: string) {
    const result = await prisma.automation.updateMany({
      where: { id, workspaceId, deletedAt: null },
      data: { deletedAt: new Date(), isActive: false },
    });
    if (!result.count) throw new NotFoundException("Automação não encontrada");
    return { deleted: true };
  }

  async executions(workspaceId: string, automationId: string): Promise<unknown[]> {
    const automation = await prisma.automation.findFirst({
      where: { id: automationId, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!automation) throw new NotFoundException("Automação não encontrada");
    return prisma.automationExecution.findMany({
      where: { workspaceId, automationId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        eventType: true,
        status: true,
        errorMessage: true,
        startedAt: true,
        finishedAt: true,
        createdAt: true,
      },
    });
  }

  async emit(event: Parameters<AutomationEventQueue["enqueue"]>[0]) {
    try {
      if (event.eventType === "MESSAGE_RECEIVED" && event.contactId) {
        await prisma.automationExecution.updateMany({
          where: { workspaceId: event.workspaceId, contactId: event.contactId, status: "WAITING" },
          data: {
            status: "CANCELLED",
            errorMessage: "Follow-up cancelado porque o cliente respondeu.",
            finishedAt: new Date(),
          },
        });
      }
      return await this.queue.enqueue(event);
    } catch (error) {
      this.logger.error(
        `Could not enqueue automation event ${event.eventId}: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }

  private validate(input: {
    name: string;
    trigger: string;
    triggerConfig?: unknown;
    condition?: unknown;
    actions: unknown;
  }) {
    const name = input.name?.trim();
    if (!name || name.length > 80)
      throw new BadRequestException("Dê um nome de até 80 caracteres para a automação");
    if (!triggers.includes(input.trigger as (typeof triggers)[number]))
      throw new BadRequestException("Gatilho inválido");
    if (!Array.isArray(input.actions) || input.actions.length < 1 || input.actions.length > 5)
      throw new BadRequestException("Escolha de 1 a 5 ações");
    for (const [index, action] of (input.actions as AutomationAction[]).entries()) {
      if (!action || !actionTypes.includes(action.type))
        throw new BadRequestException("Uma das ações é inválida");
      if (
        (action.type === "SEND_MESSAGE" &&
          (!action.message?.trim() || action.message.length > 1000)) ||
        (action.type === "CREATE_TASK" && (!action.title?.trim() || action.title.length > 120)) ||
        (action.waitMinutes !== undefined &&
          (!Number.isInteger(Number(action.waitMinutes)) ||
            Number(action.waitMinutes) < 1 ||
            Number(action.waitMinutes) > 10080 ||
            index === input.actions.length - 1)) ||
        (["ADD_TAG", "MOVE_STAGE", "ASSIGN_OWNER"].includes(action.type) && !action.id)
      ) {
        throw new BadRequestException("Preencha os dados obrigatórios de cada ação");
      }
    }
    if (input.condition !== undefined && input.condition !== null) {
      const condition = input.condition;
      const conditions = Array.isArray(condition) ? condition : [condition];
      if (conditions.some((item) => !item || typeof item !== "object" || Array.isArray(item)))
        throw new BadRequestException("Condição inválida");
      const supported = ["contains", "stageId", "pipelineId", "source", "tagId", "ownerId"];
      if (
        conditions.some((item) => {
          const value = item as Record<string, unknown>;
          const keys = Object.keys(value);
          return (
            !keys.length ||
            keys.some((key) => !supported.includes(key)) ||
            ("contains" in value &&
              (typeof value.contains !== "string" || value.contains.length > 100)) ||
            ["stageId", "pipelineId", "source", "tagId", "ownerId"].some(
              (key) => key in value && (typeof value[key] !== "string" || !value[key]),
            )
          );
        })
      )
        throw new BadRequestException("Condição inválida");
    }
    const triggerConfig = input.triggerConfig;
    if (
      input.trigger === "DEAL_INACTIVE" &&
      (!triggerConfig ||
        typeof triggerConfig !== "object" ||
        !Number.isInteger((triggerConfig as { days?: number }).days) ||
        (triggerConfig as { days: number }).days < 1 ||
        (triggerConfig as { days: number }).days > 365)
    )
      throw new BadRequestException("Informe um prazo de inatividade entre 1 e 365 dias");
    return {
      name,
      trigger: input.trigger,
      triggerConfig: input.trigger === "DEAL_INACTIVE" ? (triggerConfig as object) : Prisma.DbNull,
      condition: input.condition === null ? Prisma.DbNull : (input.condition as object | undefined),
      actions: input.actions as object[],
    };
  }
}
