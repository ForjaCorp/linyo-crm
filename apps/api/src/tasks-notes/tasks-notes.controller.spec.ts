import { WorkspaceRole } from "@linyo/database";
import { describe, expect, it, vi } from "vitest";
import { TasksNotesController } from "./tasks-notes.controller";

describe("TasksNotesController", () => {
  const service = {
    listMembers: vi.fn(),
    listTimeline: vi.fn(),
    listTasks: vi.fn(),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    deleteNote: vi.fn(),
    addNoteAttachment: vi.fn(),
    getNoteAttachment: vi.fn(),
    deleteNoteAttachment: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
  };
  const controller = new TasksNotesController(service as never);
  const workspace = { id: "workspace-a" } as never;
  const user = { id: "user-a" } as never;
  const req = { membership: { role: WorkspaceRole.MANAGER } };

  it("routes members and timeline using the authorized workspace and membership", async () => {
    await controller.members(workspace);
    await controller.timeline(workspace, user, req, {
      contactId: "contact-a",
      category: "notes",
      page: "2",
      pageSize: "50",
    });
    await controller.timeline(workspace, user, req, { page: "0", pageSize: "bad" });
    expect(service.listMembers).toHaveBeenCalledWith("workspace-a");
    expect(service.listTimeline).toHaveBeenLastCalledWith(
      { workspaceId: "workspace-a", userId: "user-a", role: WorkspaceRole.MANAGER },
      expect.objectContaining({ page: undefined, pageSize: undefined }),
    );
  });

  it("routes task and note mutations with the authenticated actor", async () => {
    await controller.tasks(workspace, user, req, "pending", "contact-a");
    await controller.createNote(workspace, user, req, { content: "Nota", contactId: "contact-a" });
    await controller.updateNote("note-a", workspace, user, req, { content: "Revisada" });
    await controller.deleteNote("note-a", workspace, user, req);
    await controller.createTask(workspace, user, req, { title: "Ligar", contactId: "contact-a" });
    await controller.updateTask("task-a", workspace, user, req, { status: "completed" });
    await controller.deleteTask("task-a", workspace, user, req);

    expect(service.listTasks).toHaveBeenCalledWith(
      { workspaceId: "workspace-a", userId: "user-a", role: WorkspaceRole.MANAGER },
      "pending",
      "contact-a",
    );
    expect(service.updateNote).toHaveBeenCalledWith(
      { workspaceId: "workspace-a", userId: "user-a", role: WorkspaceRole.MANAGER },
      "note-a",
      "Revisada",
    );
    expect(service.updateTask).toHaveBeenCalledWith(
      { workspaceId: "workspace-a", userId: "user-a", role: WorkspaceRole.MANAGER },
      "task-a",
      { status: "completed" },
    );
  });

  it("routes attachment mutations with the active workspace actor", async () => {
    const file = {
      originalname: "anexo.pdf",
      mimetype: "application/pdf",
      buffer: Buffer.from("pdf"),
    };
    await controller.addNoteAttachment("note-a", workspace, user, req, file);
    await controller.deleteNoteAttachment("attachment-a", workspace, user, req);
    expect(service.addNoteAttachment).toHaveBeenCalledWith(
      { workspaceId: "workspace-a", userId: "user-a", role: WorkspaceRole.MANAGER },
      "note-a",
      file,
    );
    expect(service.deleteNoteAttachment).toHaveBeenCalledWith(
      { workspaceId: "workspace-a", userId: "user-a", role: WorkspaceRole.MANAGER },
      "attachment-a",
    );
  });

  it("downloads attachments with a safe attachment disposition", async () => {
    service.getNoteAttachment.mockResolvedValue({
      fileName: 'proposta "final".pdf',
      mimeType: "application/pdf",
      data: Buffer.from("pdf"),
    });
    const response = { setHeader: vi.fn(), send: vi.fn() };
    await controller.getNoteAttachment("attachment-a", workspace, response as never);
    expect(service.getNoteAttachment).toHaveBeenCalledWith("workspace-a", "attachment-a");
    expect(response.setHeader).toHaveBeenCalledWith(
      "Content-Disposition",
      "attachment; filename=\"proposta _final_.pdf\"; filename*=UTF-8''proposta%20%22final%22.pdf",
    );
    expect(response.send).toHaveBeenCalledWith(Buffer.from("pdf"));
  });
});
