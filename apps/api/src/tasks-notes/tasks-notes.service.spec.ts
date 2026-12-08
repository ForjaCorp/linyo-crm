import { WorkspaceRole, prisma } from "@linyo/database";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TasksNotesService } from "./tasks-notes.service";

vi.mock("@linyo/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@linyo/database")>();
  return {
    ...actual,
    prisma: {
      contact: { findFirst: vi.fn() },
      deal: { findFirst: vi.fn() },
      conversation: { findFirst: vi.fn() },
      task: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      note: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
      noteAttachment: {
        create: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        deleteMany: vi.fn(),
      },
      workspaceMember: { findFirst: vi.fn(), findMany: vi.fn() },
      timelineEvent: { findMany: vi.fn(), count: vi.fn() },
      $transaction: vi.fn(),
    },
  };
});

describe("TasksNotesService", () => {
  const service = new TasksNotesService();
  const actor = { workspaceId: "workspace-a", userId: "user-a", role: WorkspaceRole.SELLER };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.noteAttachment.findMany).mockResolvedValue([] as never);
  });

  it("scopes task lists to the active workspace and seller assignee", async () => {
    vi.mocked(prisma.task.findMany).mockResolvedValueOnce([]);
    await service.listTasks(actor);
    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: "workspace-a",
          assignedToUserId: "user-a",
          deletedAt: null,
        }),
      }),
    );
  });

  it("rejects a contact from another workspace before creating a note", async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce(null);
    await expect(
      service.createNote(
        { ...actor, role: WorkspaceRole.MANAGER },
        { contactId: "foreign-contact", content: "Anotação" },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.contact.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign-contact", workspaceId: "workspace-a", deletedAt: null },
      select: { id: true },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("requires a target for notes and tasks", async () => {
    await expect(service.createNote(actor, { content: "Sem vínculo" })).rejects.toThrow("Vincule");
    await expect(service.createTask(actor, { title: "Ligar" })).rejects.toThrow("Vincule");
  });

  it("returns active workspace members only", async () => {
    vi.mocked(prisma.workspaceMember.findMany).mockResolvedValueOnce([
      { user: { id: "user-a", name: "João" } },
    ] as never);
    await expect(service.listMembers(actor.workspaceId)).resolves.toEqual([
      { id: "user-a", name: "João" },
    ]);
    expect(prisma.workspaceMember.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: actor.workspaceId, status: "active" } }),
    );
  });

  it("rejects invalid timeline filters and scopes valid timeline queries", async () => {
    await expect(
      service.listTimeline(actor, { contactId: "contact-a", category: "unknown" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({ id: "contact-a" } as never);
    vi.mocked(prisma.timelineEvent.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.timelineEvent.count).mockResolvedValueOnce(0);
    await service.listTimeline(actor, { contactId: "contact-a", category: "notes", page: 2 });
    expect(prisma.timelineEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          workspaceId: actor.workspaceId,
          contactId: "contact-a",
          eventType: { in: ["note.created", "note.updated"] },
        }),
        skip: 30,
      }),
    );
  });

  it("creates a linked note and its timeline event in one transaction", async () => {
    const tx = {
      note: { create: vi.fn().mockResolvedValue({ id: "note-a" }) },
      timelineEvent: { create: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({ id: "contact-a" } as never);
    vi.mocked(prisma.$transaction).mockImplementation((callback) => {
      if (typeof callback === "function") return callback(tx as never) as never;
      return Promise.resolve([]) as never;
    });
    await expect(
      service.createNote(actor, { contactId: "contact-a", content: " Retornar amanhã " }),
    ).resolves.toEqual({ id: "note-a" });
    expect(tx.note.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: actor.workspaceId,
        content: "Retornar amanhã",
        contactId: "contact-a",
      }),
    });
    expect(tx.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ eventType: "note.created", actorUserId: actor.userId }),
    });
  });

  it("limits note edits to their author or a workspace administrator", async () => {
    vi.mocked(prisma.note.findFirst).mockResolvedValueOnce({ createdByUserId: "user-b" } as never);
    await expect(service.updateNote(actor, "note-a", "Texto")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    vi.mocked(prisma.note.findFirst).mockResolvedValueOnce({
      createdByUserId: actor.userId,
    } as never);
    await expect(service.updateNote(actor, "note-a", "  ")).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("lets an administrator edit another author's note and keeps deletion scoped", async () => {
    const tx = {
      note: { update: vi.fn().mockResolvedValue({ id: "note-a" }) },
      timelineEvent: { create: vi.fn() },
    };
    vi.mocked(prisma.note.findFirst).mockResolvedValueOnce({
      createdByUserId: "user-b",
      contactId: "contact-a",
      dealId: null,
      conversationId: null,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation((callback) =>
      typeof callback === "function"
        ? (callback(tx as never) as never)
        : (Promise.resolve([]) as never),
    );
    await service.updateNote({ ...actor, role: WorkspaceRole.ADMIN }, "note-a", "Atualizada");
    expect(tx.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ eventType: "note.updated", description: "Atualizada" }),
    });
    vi.mocked(prisma.note.findFirst).mockResolvedValueOnce({
      createdByUserId: actor.userId,
    } as never);
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([] as never);
    await expect(service.deleteNote(actor, "note-a")).resolves.toEqual({ deleted: true });
    expect(prisma.note.update).toHaveBeenCalledWith({
      where: { id: "note-a" },
      data: { deletedAt: expect.any(Date) },
    });
    expect(prisma.noteAttachment.deleteMany).toHaveBeenCalledWith({
      where: { workspaceId: actor.workspaceId, noteId: "note-a" },
    });
  });

  it("validates note attachment size and MIME type", async () => {
    await expect(
      service.addNoteAttachment(actor, "note-a", {
        originalname: "large.pdf",
        mimetype: "application/pdf",
        buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.addNoteAttachment(actor, "note-a", {
        originalname: "script.html",
        mimetype: "text/html",
        buffer: Buffer.from("<script>"),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.note.findFirst).not.toHaveBeenCalled();
  });

  it("stores allowed note attachments with sanitized filenames", async () => {
    vi.mocked(prisma.note.findFirst).mockResolvedValueOnce({
      id: "note-a",
      createdByUserId: actor.userId,
    } as never);
    vi.mocked(prisma.noteAttachment.create).mockResolvedValueOnce({ id: "attachment-a" } as never);
    await service.addNoteAttachment(actor, "note-a", {
      originalname: "../proposta\r\n.pdf",
      mimetype: "application/pdf",
      buffer: Buffer.from("pdf"),
    });
    expect(prisma.noteAttachment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: actor.workspaceId,
        noteId: "note-a",
        fileName: "proposta.pdf",
        size: 3,
        data: Buffer.from("pdf"),
      }),
      select: expect.any(Object),
    });
  });

  it("denies uploads and downloads across workspaces", async () => {
    vi.mocked(prisma.note.findFirst).mockResolvedValueOnce(null);
    await expect(
      service.addNoteAttachment(actor, "foreign-note", {
        originalname: "arquivo.txt",
        mimetype: "text/plain",
        buffer: Buffer.from("arquivo"),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    vi.mocked(prisma.noteAttachment.findFirst).mockResolvedValueOnce(null);
    await expect(
      service.getNoteAttachment(actor.workspaceId, "foreign-file"),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.noteAttachment.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign-file", workspaceId: actor.workspaceId },
      select: { fileName: true, mimeType: true, data: true },
    });
    vi.mocked(prisma.noteAttachment.findFirst).mockResolvedValueOnce(null);
    await expect(service.deleteNoteAttachment(actor, "foreign-file")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.noteAttachment.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects task dates and assignees outside the workspace", async () => {
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({ id: "contact-a" } as never);
    await expect(
      service.createTask(actor, { contactId: "contact-a", title: "Ligar", dueAt: "invalid" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({ id: "contact-a" } as never);
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValueOnce(null);
    await expect(
      service.createTask(actor, {
        contactId: "contact-a",
        title: "Ligar",
        assignedToUserId: "foreign-user",
      }),
    ).rejects.toThrow("não pertence");
  });

  it("accepts an assignee who is an active member of the same workspace", async () => {
    const tx = {
      task: { create: vi.fn().mockResolvedValue({ id: "task-a" }) },
      timelineEvent: { create: vi.fn() },
    };
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({ id: "contact-a" } as never);
    vi.mocked(prisma.workspaceMember.findFirst).mockResolvedValueOnce({
      userId: "user-b",
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation((callback) =>
      typeof callback === "function"
        ? (callback(tx as never) as never)
        : (Promise.resolve([]) as never),
    );
    await service.createTask(actor, {
      contactId: "contact-a",
      title: "Ligar",
      assignedToUserId: "user-b",
    });
    expect(tx.task.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ assignedToUserId: "user-b" }),
    });
  });

  it("writes a task and creation event together, then marks completion in the timeline", async () => {
    const tx = {
      task: {
        create: vi.fn().mockResolvedValue({ id: "task-a" }),
        update: vi.fn().mockResolvedValue({ id: "task-a", status: "completed" }),
      },
      timelineEvent: { create: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.contact.findFirst).mockResolvedValueOnce({ id: "contact-a" } as never);
    vi.mocked(prisma.$transaction).mockImplementation((callback) =>
      typeof callback === "function"
        ? (callback(tx as never) as never)
        : (Promise.resolve([]) as never),
    );
    await service.createTask(actor, { contactId: "contact-a", title: " Retornar " });
    expect(tx.task.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ assignedToUserId: actor.userId, title: "Retornar" }),
    });
    expect(tx.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ eventType: "task.created" }),
    });

    vi.mocked(prisma.task.findFirst).mockResolvedValueOnce({
      assignedToUserId: actor.userId,
      title: "Retornar",
      contactId: "contact-a",
      dealId: null,
      conversationId: null,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation((callback) =>
      typeof callback === "function"
        ? (callback(tx as never) as never)
        : (Promise.resolve([]) as never),
    );
    await service.updateTask(actor, "task-a", { status: "completed" });
    expect(tx.timelineEvent.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({ eventType: "task.completed" }),
    });
  });

  it("updates task fields, clears optional values and records a non-completion event", async () => {
    const tx = {
      task: { update: vi.fn().mockResolvedValue({ id: "task-a" }) },
      timelineEvent: { create: vi.fn() },
    };
    vi.mocked(prisma.task.findFirst).mockResolvedValueOnce({
      assignedToUserId: "user-b",
      title: "Ligar",
      contactId: "contact-a",
      dealId: null,
      conversationId: null,
    } as never);
    vi.mocked(prisma.$transaction).mockImplementation((callback) =>
      typeof callback === "function"
        ? (callback(tx as never) as never)
        : (Promise.resolve([]) as never),
    );
    await service.updateTask({ ...actor, role: WorkspaceRole.MANAGER }, "task-a", {
      title: "Retornar",
      description: "",
      dueAt: null,
      assignedToUserId: null,
      status: "cancelled",
    });
    expect(tx.task.update).toHaveBeenCalledWith({
      where: { id: "task-a" },
      data: expect.objectContaining({
        title: "Retornar",
        description: null,
        dueAt: null,
        assignedToUserId: null,
        status: "cancelled",
        completedAt: null,
      }),
    });
    expect(tx.timelineEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ eventType: "task.updated" }),
    });
  });

  it("does not let sellers alter another member's task", async () => {
    vi.mocked(prisma.task.findFirst).mockResolvedValueOnce({ assignedToUserId: "user-b" } as never);
    await expect(
      service.updateTask(actor, "task-a", { status: "completed" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("validates task statuses and soft deletes only tasks in the active workspace", async () => {
    await expect(service.listTasks(actor, "bogus")).rejects.toBeInstanceOf(BadRequestException);
    vi.mocked(prisma.task.findFirst).mockResolvedValueOnce({
      assignedToUserId: actor.userId,
    } as never);
    vi.mocked(prisma.task.updateMany).mockResolvedValueOnce({ count: 1 } as never);
    await expect(service.deleteTask(actor, "task-a")).resolves.toEqual({ deleted: true });
    expect(prisma.task.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "task-a", workspaceId: actor.workspaceId, deletedAt: null },
      }),
    );
  });
});
