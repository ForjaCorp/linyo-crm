"use client";

import { useAuth } from "@/context/auth-context";
import {
  Check,
  Download,
  ListTodo,
  Loader2,
  Paperclip,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Event = {
  id: string;
  eventType: string;
  title: string;
  description: string | null;
  createdAt: string;
  actor?: { id: string; name: string } | null;
  metadata?: { noteId?: string } | null;
  attachments?: { id: string; noteId: string; fileName: string; size: number }[];
};
type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  dueAt: string | null;
};
type Member = { id: string; name: string };

export function ContactActivity({ contactId }: { contactId: string }) {
  const { apiFetch, crmUser, activeWorkspace } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [attachmentNoteId, setAttachmentNoteId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [assignee, setAssignee] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [timelineResponse, taskResponse, membersResponse] = await Promise.all([
      apiFetch(`/v1/timeline?contactId=${contactId}&category=${category}&page=${page}&pageSize=30`),
      apiFetch(`/v1/tasks?status=pending&contactId=${contactId}`),
      apiFetch("/v1/members"),
    ]);
    if (!timelineResponse.ok || !taskResponse.ok || !membersResponse.ok)
      throw new Error("Não foi possível carregar atividades.");
    const timeline = await timelineResponse.json();
    const taskData = (await taskResponse.json()) as Task[];
    setEvents(timeline.items);
    setTotal(timeline.total);
    setTasks(taskData.filter((task) => task.status === "pending"));
    setMembers(await membersResponse.json());
  }, [apiFetch, category, contactId, page]);

  useEffect(() => {
    void refresh().catch((reason: unknown) =>
      setError(reason instanceof Error ? reason.message : "Erro ao carregar atividades."),
    );
  }, [refresh]);

  async function submit(kind: "note" | "task") {
    if (kind === "note" && attachmentNoteId) {
      setError("Envie os anexos pendentes antes de registrar outra nota.");
      return;
    }
    if (
      kind === "note" &&
      files.some(
        (file) => file.size > 5 * 1024 * 1024 || !NOTE_ATTACHMENT_TYPES.includes(file.type),
      )
    ) {
      setError("Use arquivos PDF, JPG, PNG, WebP ou TXT de até 5 MB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(`/v1/${kind === "note" ? "notes" : "tasks"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          kind === "note"
            ? { contactId, content: note }
            : {
                contactId,
                title,
                dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
                assignedToUserId: assignee || undefined,
              },
        ),
      });
      if (!response.ok)
        throw new Error("Não foi possível salvar. Confira os dados e tente novamente.");
      if (kind === "note") {
        const created = (await response.json()) as { id: string };
        setNote("");
        if (files.length) {
          setAttachmentNoteId(created.id);
          await uploadNoteAttachments(created.id, files);
          setAttachmentNoteId(null);
          setFiles([]);
        }
      } else {
        setTitle("");
        setDueAt("");
        setAssignee("");
      }
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erro ao salvar.");
      if (kind === "note") await refresh().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function uploadNoteAttachments(noteId: string, selectedFiles: File[]) {
    for (const [index, file] of selectedFiles.entries()) {
      const form = new FormData();
      form.append("file", file);
      const upload = await apiFetch(`/v1/notes/${noteId}/attachments`, {
        method: "POST",
        body: form,
      });
      if (!upload.ok) {
        setFiles(selectedFiles.slice(index));
        throw new Error("A nota foi salva, mas não foi possível enviar um anexo.");
      }
    }
    setFiles([]);
  }

  async function retryNoteAttachments() {
    if (!attachmentNoteId) return;
    setBusy(true);
    setError("");
    try {
      await uploadNoteAttachments(attachmentNoteId, files);
      setAttachmentNoteId(null);
      setFiles([]);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível enviar os anexos.");
    } finally {
      setBusy(false);
    }
  }

  async function completeTask(id: string) {
    const response = await apiFetch(`/v1/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed" }),
    });
    if (!response.ok) {
      setError("Não foi possível concluir a tarefa.");
      return;
    }
    await refresh();
  }

  async function editNote(noteId: string) {
    const response = await apiFetch(`/v1/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: note }),
    });
    if (!response.ok) {
      setError("Não foi possível atualizar a nota.");
      return;
    }
    setEditingNoteId(null);
    setNote("");
    await refresh();
  }

  async function removeNote(noteId: string) {
    if (!window.confirm("Remover esta nota? O registro continuará no histórico.")) return;
    const response = await apiFetch(`/v1/notes/${noteId}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Não foi possível remover a nota.");
      return;
    }
    await refresh();
  }

  async function downloadAttachment(attachmentId: string, fileName: string) {
    const response = await apiFetch(`/v1/notes/attachments/${attachmentId}`);
    if (!response.ok) {
      setError("Não foi possível baixar o anexo.");
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function removeAttachment(id: string) {
    const response = await apiFetch(`/v1/notes/attachments/${id}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Não foi possível remover o anexo.");
      return;
    }
    await refresh();
  }

  return (
    <section className="space-y-5 bubble border border-line bg-surface/20 p-5 ">
      <div>
        <h3 className="font-heading text-xl font-bold">Atividades e histórico</h3>
        <p className="mt-1 text-sm text-ink">Notas, próximos passos e interações deste contato.</p>
      </div>
      {error ? (
        <p
          role="alert"
          className="bubble border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className="space-y-3 bubble border border-line p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit("note");
          }}
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            <StickyNote className="h-4 w-4 text-ink" /> Nova nota
          </p>
          <textarea
            aria-label="Texto da nota"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            maxLength={5000}
            required
            className="w-full bubble border border-line bg-canvas p-3 text-sm outline-none focus:border-action"
            placeholder="Registre um detalhe importante da conversa"
          />
          <label className="block text-sm text-ink">
            Anexos (até 5 MB cada)
            <input
              aria-label="Anexar arquivos à nota"
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/jpeg,image/png,image/webp,text/plain"
              onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
              className="mt-1 block w-full text-sm text-ink file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-line file:bg-surface file:px-3 file:text-sm"
            />
          </label>
          {files.length ? (
            <p className="text-sm text-ink-soft">{files.map((file) => file.name).join(", ")}</p>
          ) : null}
          <button
            type="submit"
            disabled={busy || !note.trim() || Boolean(attachmentNoteId)}
            className="bubble bg-action px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Salvar nota
          </button>
          {attachmentNoteId ? (
            <button
              type="button"
              onClick={() => void retryNoteAttachments()}
              disabled={busy || !files.length}
              className="bubble border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              Tentar enviar anexos novamente
            </button>
          ) : null}
        </form>
        <form
          className="space-y-3 bubble border border-line p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit("task");
          }}
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            <ListTodo className="h-4 w-4 text-ink" /> Novo acompanhamento
          </p>
          <input
            aria-label="Título da tarefa"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={160}
            className="w-full bubble border border-line bg-canvas p-3 text-sm outline-none focus:border-action"
            placeholder="Ex.: Retornar sobre a proposta"
          />
          <label className="block text-sm text-ink">
            Vencimento (opcional)
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="mt-1 block w-full bubble border border-line bg-canvas p-2 text-sm text-ink"
            />
          </label>
          <label className="block text-sm text-ink">
            Responsável
            <select
              value={assignee}
              onChange={(event) => setAssignee(event.target.value)}
              className="mt-1 block w-full bubble border border-line bg-canvas p-2 text-sm text-ink"
            >
              <option value="">Eu</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={busy || !title.trim()}
            className="inline-flex items-center gap-2 bubble bg-action px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Criar tarefa
          </button>
        </form>
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-semibold">Tarefas pendentes</h4>
          <label className="text-sm text-ink">
            Filtrar histórico{" "}
            <select
              aria-label="Filtrar timeline"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className="ml-2 bubble border border-line bg-canvas p-2 text-ink"
            >
              <option value="all">Tudo</option>
              <option value="notes">Notas</option>
              <option value="tasks">Tarefas</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="system">Sistema</option>
            </select>
          </label>
        </div>
        {tasks
          .filter((task) => task.id)
          .map((task) => (
            <div
              key={task.id}
              className="flex items-center justify-between gap-3 bubble border border-line/70 p-3"
            >
              <div>
                <p className="text-sm font-medium">{task.title}</p>
                <p className="text-sm text-ink">
                  {task.dueAt
                    ? `Vence em ${new Date(task.dueAt).toLocaleString("pt-BR")}`
                    : "Sem vencimento"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void completeTask(task.id)}
                aria-label={`Concluir ${task.title}`}
                className="bubble border border-line p-2 hover:border-action"
              >
                <Check className="h-4 w-4" />
              </button>
            </div>
          ))}
        {events.length ? (
          <ol className="space-y-2">
            {events.map((event) => (
              <li key={event.id} className="border-l-2 border-action/60 pl-3 py-1">
                <p className="text-sm font-medium">{event.title}</p>
                {event.description ? (
                  editingNoteId === event.id ? (
                    <textarea
                      aria-label="Editar nota"
                      value={note}
                      onChange={(change) => setNote(change.target.value)}
                      maxLength={5000}
                      rows={3}
                      className="mt-1 w-full bubble border border-line bg-canvas p-3 text-sm"
                    />
                  ) : (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{event.description}</p>
                  )
                ) : null}
                {event.attachments?.length ? (
                  <ul className="mt-2 space-y-1">
                    {event.attachments.map((attachment) => (
                      <li key={attachment.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <Paperclip aria-hidden="true" className="h-4 w-4" />
                        <span>
                          {attachment.fileName} ({formatFileSize(attachment.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadAttachment(attachment.id, attachment.fileName)
                          }
                          aria-label={`Baixar ${attachment.fileName}`}
                          className="inline-flex min-h-11 items-center gap-1 px-2 text-ink hover:underline"
                        >
                          <Download className="h-4 w-4" /> Baixar
                        </button>
                        {event.actor?.id === crmUser?.id || activeWorkspace?.role === "ADMIN" ? (
                          <button
                            type="button"
                            onClick={() => void removeAttachment(attachment.id)}
                            aria-label={`Remover ${attachment.fileName}`}
                            className="inline-flex min-h-11 items-center gap-1 px-2 text-danger hover:underline"
                          >
                            <Trash2 className="h-4 w-4" /> Remover
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {event.metadata?.noteId &&
                (event.actor?.id === crmUser?.id || activeWorkspace?.role === "ADMIN") ? (
                  <div className="mt-2 flex gap-3 text-sm">
                    {editingNoteId === event.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void editNote(event.metadata?.noteId ?? "")}
                          className="text-ink hover:underline"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(null);
                            setNote("");
                          }}
                          className="text-ink hover:underline"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(event.id);
                            setNote(event.description ?? "");
                          }}
                          className="text-ink hover:underline"
                        >
                          Editar nota
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeNote(event.metadata?.noteId ?? "")}
                          className="text-danger hover:underline"
                        >
                          Remover
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
                <p className="mt-1 text-sm text-ink-soft">
                  {new Date(event.createdAt).toLocaleString("pt-BR")}
                  {event.actor?.name ? ` · ${event.actor.name}` : ""}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-ink">Nenhum evento para este filtro.</p>
        )}
        {total > 30 ? (
          <div className="flex items-center justify-between border-t border-line/50 pt-3 text-sm">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPage((current) => current - 1)}
              className="bubble border border-line px-3 py-2 disabled:opacity-40"
            >
              Mais recentes
            </button>
            <span className="text-sm text-ink">
              Página {page} de {Math.ceil(total / 30)}
            </span>
            <button
              type="button"
              disabled={page >= Math.ceil(total / 30)}
              onClick={() => setPage((current) => current + 1)}
              className="bubble border border-line px-3 py-2 disabled:opacity-40"
            >
              Mais antigas
            </button>
          </div>
        ) : null}
        {busy ? (
          <p className="inline-flex items-center gap-2 text-sm text-ink">
            <Loader2 className="h-4 w-4 animate-spin" /> Salvando…
          </p>
        ) : null}
      </div>
    </section>
  );
}

const NOTE_ATTACHMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
];

function formatFileSize(size: number) {
  return size < 1024 * 1024
    ? `${Math.ceil(size / 1024)} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
