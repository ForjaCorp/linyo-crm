import { Prisma, WorkspaceRole, prisma } from "@linyo/database";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

type LinkInput = { contactId?: string; dealId?: string; conversationId?: string };
type Actor = { workspaceId: string; userId: string; role: WorkspaceRole };
export const NOTE_ATTACHMENT_MAX_SIZE = 5 * 1024 * 1024;
export const NOTE_ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
] as const;
type AttachmentFile = { originalname: string; mimetype: string; buffer: Buffer };

@Injectable()
export class TasksNotesService {
  async listMembers(workspaceId: string) {
    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId, status: "active" },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    });
    return members.map(({ user }) => user);
  }

  async listTimeline(
    actor: Actor,
    query: LinkInput & { category?: string; page?: number; pageSize?: number },
  ) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? Math.min(query.pageSize, 100) : 30;
    const categoryTypes: Record<string, string[]> = {
      notes: ["note.created", "note.updated"],
      tasks: ["task.created", "task.updated", "task.completed"],
      whatsapp: [
        "message.received",
        "message.sent",
        "message.failed",
        "conversation.created",
        "conversation.assigned",
        "conversation.status_changed",
      ],
    };
    const eventTypes =
      query.category && query.category !== "all" ? categoryTypes[query.category] : undefined;
    if (query.category && query.category !== "all" && !eventTypes && query.category !== "system") {
      throw new BadRequestException("Filtro de timeline inválido");
    }
    const link = await this.validateLink(actor, query);
    const where: Prisma.TimelineEventWhereInput = {
      workspaceId: actor.workspaceId,
      ...link,
      ...(eventTypes ? { eventType: { in: eventTypes } } : {}),
      ...(query.category === "system"
        ? {
            eventType: {
              notIn: [...categoryTypes.notes, ...categoryTypes.tasks, ...categoryTypes.whatsapp],
            },
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.timelineEvent.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { actor: { select: { id: true, name: true } } },
      }),
      prisma.timelineEvent.count({ where }),
    ]);
    const noteIds = items
      .map((event) => (event.metadata as { noteId?: string } | null)?.noteId)
      .filter((id): id is string => Boolean(id));
    const attachments = noteIds.length
      ? await prisma.noteAttachment.findMany({
          where: { workspaceId: actor.workspaceId, noteId: { in: noteIds } },
          select: { id: true, noteId: true, fileName: true, mimeType: true, size: true },
          orderBy: { createdAt: "asc" },
        })
      : [];
    return {
      items: items.map((event) => ({
        ...event,
        attachments: attachments.filter(
          (attachment) =>
            attachment.noteId === (event.metadata as { noteId?: string } | null)?.noteId,
        ),
      })),
      total,
      page,
      pageSize,
    };
  }

  async addNoteAttachment(actor: Actor, noteId: string, file: AttachmentFile | undefined) {
    if (!file) throw new BadRequestException("Selecione um arquivo.");
    if (file.buffer.byteLength > NOTE_ATTACHMENT_MAX_SIZE)
      throw new BadRequestException("O arquivo deve ter no máximo 5 MB.");
    if (!(NOTE_ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.mimetype))
      throw new BadRequestException("Tipo de arquivo não permitido.");
    const note = await prisma.note.findFirst({
      where: { id: noteId, workspaceId: actor.workspaceId, deletedAt: null },
      select: { id: true, createdByUserId: true },
    });
    if (!note) throw new NotFoundException("Nota não encontrada");
    if (note.createdByUserId !== actor.userId && actor.role !== WorkspaceRole.ADMIN)
      throw new ForbiddenException("Somente o autor ou um administrador pode anexar arquivos");
    return prisma.noteAttachment.create({
      data: {
        workspaceId: actor.workspaceId,
        noteId: note.id,
        fileName: safeAttachmentName(file.originalname),
        mimeType: file.mimetype,
        size: file.buffer.byteLength,
        data: Uint8Array.from(file.buffer),
      },
      select: { id: true, noteId: true, fileName: true, mimeType: true, size: true },
    });
  }

  async getNoteAttachment(workspaceId: string, id: string) {
    const attachment = await prisma.noteAttachment.findFirst({
      where: { id, workspaceId },
      select: { fileName: true, mimeType: true, data: true },
    });
    if (!attachment) throw new NotFoundException("Anexo não encontrado");
    return attachment;
  }

  async deleteNoteAttachment(actor: Actor, id: string) {
    const attachment = await prisma.noteAttachment.findFirst({
      where: { id, workspaceId: actor.workspaceId },
      select: { id: true, note: { select: { createdByUserId: true } } },
    });
    if (!attachment) throw new NotFoundException("Anexo não encontrado");
    if (attachment.note.createdByUserId !== actor.userId && actor.role !== WorkspaceRole.ADMIN)
      throw new ForbiddenException("Somente o autor ou um administrador pode remover este anexo");
    await prisma.noteAttachment.deleteMany({ where: { id, workspaceId: actor.workspaceId } });
    return { deleted: true };
  }

  async listTasks(actor: Actor, status?: string, contactId?: string) {
    if (status && !["pending", "completed", "cancelled"].includes(status))
      throw new BadRequestException("Status de tarefa inválido");
    return prisma.task.findMany({
      where: {
        workspaceId: actor.workspaceId,
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(contactId ? { contactId } : {}),
        ...(actor.role === WorkspaceRole.SELLER ? { assignedToUserId: actor.userId } : {}),
      },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      include: {
        contact: { select: { id: true, name: true } },
        deal: { select: { id: true, title: true } },
        assignee: { select: { id: true, name: true } },
      },
    });
  }

  async createNote(actor: Actor, input: LinkInput & { content: string }) {
    const content = input.content?.trim();
    if (!content) throw new BadRequestException("O conteúdo da nota é obrigatório");
    const link = await this.validateLink(actor, input);
    return prisma.$transaction(async (tx) => {
      const note = await tx.note.create({
        data: { workspaceId: actor.workspaceId, createdByUserId: actor.userId, content, ...link },
      });
      await tx.timelineEvent.create({
        data: {
          workspaceId: actor.workspaceId,
          ...link,
          actorType: "user",
          actorUserId: actor.userId,
          eventType: "note.created",
          title: "Nota adicionada",
          description: content,
          metadata: { noteId: note.id },
        },
      });
      return note;
    });
  }

  async updateNote(actor: Actor, id: string, content: string) {
    const note = await prisma.note.findFirst({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null },
    });
    if (!note) throw new NotFoundException("Nota não encontrada");
    if (note.createdByUserId !== actor.userId && actor.role !== WorkspaceRole.ADMIN)
      throw new ForbiddenException("Somente o autor ou um administrador pode editar esta nota");
    const value = content?.trim();
    if (!value) throw new BadRequestException("O conteúdo da nota é obrigatório");
    return prisma.$transaction(async (tx) => {
      const updated = await tx.note.update({ where: { id }, data: { content: value } });
      await tx.timelineEvent.create({
        data: {
          workspaceId: actor.workspaceId,
          contactId: note.contactId,
          dealId: note.dealId,
          conversationId: note.conversationId,
          actorType: "user",
          actorUserId: actor.userId,
          eventType: "note.updated",
          title: "Nota atualizada",
          description: value,
          metadata: { noteId: note.id },
        },
      });
      return updated;
    });
  }

  async deleteNote(actor: Actor, id: string) {
    const note = await prisma.note.findFirst({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null },
    });
    if (!note) throw new NotFoundException("Nota não encontrada");
    if (note.createdByUserId !== actor.userId && actor.role !== WorkspaceRole.ADMIN)
      throw new ForbiddenException("Somente o autor ou um administrador pode remover esta nota");
    await prisma.$transaction([
      prisma.note.update({ where: { id }, data: { deletedAt: new Date() } }),
      prisma.noteAttachment.deleteMany({ where: { workspaceId: actor.workspaceId, noteId: id } }),
    ]);
    return { deleted: true };
  }

  async createTask(
    actor: Actor,
    input: LinkInput & {
      title: string;
      description?: string;
      dueAt?: string;
      assignedToUserId?: string;
    },
  ) {
    const title = input.title?.trim();
    if (!title) throw new BadRequestException("O título da tarefa é obrigatório");
    const link = await this.validateLink(actor, input);
    const dueAt = input.dueAt ? new Date(input.dueAt) : undefined;
    if (dueAt && Number.isNaN(dueAt.getTime()))
      throw new BadRequestException("Data de vencimento inválida");
    if (input.assignedToUserId !== undefined) {
      if (!input.assignedToUserId)
        throw new BadRequestException("O responsável informado é inválido");
      const member = await prisma.workspaceMember.findFirst({
        where: { workspaceId: actor.workspaceId, userId: input.assignedToUserId, status: "active" },
      });
      if (!member) throw new BadRequestException("O responsável não pertence a este workspace");
    }
    return prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          workspaceId: actor.workspaceId,
          createdByUserId: actor.userId,
          title,
          description: input.description?.trim() || null,
          dueAt,
          assignedToUserId: input.assignedToUserId ?? actor.userId,
          ...link,
        },
      });
      await tx.timelineEvent.create({
        data: {
          workspaceId: actor.workspaceId,
          ...link,
          actorType: "user",
          actorUserId: actor.userId,
          eventType: "task.created",
          title: "Tarefa criada",
          description: title,
        },
      });
      return task;
    });
  }

  async updateTask(
    actor: Actor,
    id: string,
    input: {
      title?: string;
      description?: string | null;
      dueAt?: string | null;
      assignedToUserId?: string | null;
      status?: string;
    },
  ) {
    const task = await prisma.task.findFirst({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null },
    });
    if (!task) throw new NotFoundException("Tarefa não encontrada");
    if (actor.role === WorkspaceRole.SELLER && task.assignedToUserId !== actor.userId)
      throw new ForbiddenException("Você não é responsável por esta tarefa");
    if (input.status && !["pending", "completed", "cancelled"].includes(input.status))
      throw new BadRequestException("Status de tarefa inválido");
    if (input.assignedToUserId !== undefined && input.assignedToUserId !== null) {
      if (!input.assignedToUserId)
        throw new BadRequestException("O responsável informado é inválido");
      const member = await prisma.workspaceMember.findFirst({
        where: { workspaceId: actor.workspaceId, userId: input.assignedToUserId, status: "active" },
      });
      if (!member) throw new BadRequestException("O responsável não pertence a este workspace");
    }
    const dueAt =
      input.dueAt === undefined ? undefined : input.dueAt === null ? null : new Date(input.dueAt);
    if (dueAt && Number.isNaN(dueAt.getTime()))
      throw new BadRequestException("Data de vencimento inválida");
    const completed = input.status === "completed";
    const data = {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.dueAt !== undefined ? { dueAt } : {}),
      ...(input.assignedToUserId !== undefined ? { assignedToUserId: input.assignedToUserId } : {}),
      ...(input.status ? { status: input.status, completedAt: completed ? new Date() : null } : {}),
    };
    if (input.title !== undefined && !input.title.trim())
      throw new BadRequestException("O título da tarefa é obrigatório");
    return prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({ where: { id }, data });
      await tx.timelineEvent.create({
        data: {
          workspaceId: actor.workspaceId,
          contactId: task.contactId,
          dealId: task.dealId,
          conversationId: task.conversationId,
          actorType: "user",
          actorUserId: actor.userId,
          eventType: completed ? "task.completed" : "task.updated",
          title: completed ? "Tarefa concluída" : "Tarefa atualizada",
          description: task.title,
        },
      });
      return updated;
    });
  }

  async deleteTask(actor: Actor, id: string) {
    const task = await prisma.task.findFirst({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null },
      select: { assignedToUserId: true },
    });
    if (!task) throw new NotFoundException("Tarefa não encontrada");
    if (actor.role === WorkspaceRole.SELLER && task.assignedToUserId !== actor.userId)
      throw new ForbiddenException("Você não é responsável por esta tarefa");
    const result = await prisma.task.updateMany({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException("Tarefa não encontrada");
    return { deleted: true };
  }

  private async validateLink(actor: Actor, input: LinkInput) {
    if (!input.contactId && !input.dealId && !input.conversationId)
      throw new BadRequestException(
        "Vincule a nota ou tarefa a um contato, oportunidade ou conversa",
      );
    const link: { contactId?: string; dealId?: string; conversationId?: string } = {};
    if (input.contactId) {
      const contact = await prisma.contact.findFirst({
        where: {
          id: input.contactId,
          workspaceId: actor.workspaceId,
          deletedAt: null,
          ...(actor.role === WorkspaceRole.SELLER ? { ownerId: actor.userId } : {}),
        },
        select: { id: true },
      });
      if (!contact) throw new NotFoundException("Contato não encontrado");
      link.contactId = contact.id;
    }
    if (input.dealId) {
      const deal = await prisma.deal.findFirst({
        where: {
          id: input.dealId,
          workspaceId: actor.workspaceId,
          deletedAt: null,
          ...(actor.role === WorkspaceRole.SELLER ? { ownerId: actor.userId } : {}),
        },
        select: { id: true, contactId: true },
      });
      if (!deal) throw new NotFoundException("Oportunidade não encontrada");
      if (link.contactId && deal.contactId !== link.contactId)
        throw new BadRequestException("A oportunidade não pertence ao contato informado");
      link.dealId = deal.id;
      link.contactId ??= deal.contactId;
    }
    if (input.conversationId) {
      const conversation = await prisma.conversation.findFirst({
        where: {
          id: input.conversationId,
          workspaceId: actor.workspaceId,
          ...(actor.role === WorkspaceRole.SELLER ? { contact: { ownerId: actor.userId } } : {}),
        },
        select: { id: true, contactId: true },
      });
      if (!conversation) throw new NotFoundException("Conversa não encontrada");
      if (link.contactId && conversation.contactId !== link.contactId)
        throw new BadRequestException("A conversa não pertence ao contato informado");
      link.conversationId = conversation.id;
      link.contactId ??= conversation.contactId;
    }
    return link;
  }
}

function safeAttachmentName(name: string) {
  const value = name
    .replace(/\\/g, "/")
    .split("/")
    .at(-1)
    ?.replace(/\p{Cc}/gu, "")
    .replace(/["']/g, "")
    .trim()
    .slice(0, 180);
  return value && value !== "." && value !== ".." ? value : "anexo";
}
