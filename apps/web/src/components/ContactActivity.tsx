"use client";

import { useAuth } from "@/context/auth-context";
import { Check, ListTodo, Loader2, Plus, StickyNote } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Event = {
  id: string;
  eventType: string;
  title: string;
  description: string | null;
  createdAt: string;
  actor?: { id: string; name: string } | null;
  metadata?: { noteId?: string } | null;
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
      if (kind === "note") setNote("");
      else {
        setTitle("");
        setDueAt("");
        setAssignee("");
      }
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erro ao salvar.");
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

  return (
    <section className="space-y-5 rounded-2xl border border-border-brand bg-brand-purple/20 p-5 shadow-xl">
      <div>
        <h3 className="font-heading text-xl font-bold">Atividades e histórico</h3>
        <p className="mt-1 text-sm text-brand-white-muted">
          Notas, próximos passos e interações deste contato.
        </p>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
        >
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className="space-y-3 rounded-xl border border-border-brand p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit("note");
          }}
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            <StickyNote className="h-4 w-4 text-brand-orange" /> Nova nota
          </p>
          <textarea
            aria-label="Texto da nota"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            maxLength={5000}
            required
            className="w-full rounded-lg border border-border-brand bg-brand-purple-dark p-3 text-sm outline-none focus:border-brand-orange"
            placeholder="Registre um detalhe importante da conversa"
          />
          <button
            type="submit"
            disabled={busy || !note.trim()}
            className="rounded-lg bg-brand-orange px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Salvar nota
          </button>
        </form>
        <form
          className="space-y-3 rounded-xl border border-border-brand p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit("task");
          }}
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            <ListTodo className="h-4 w-4 text-brand-orange" /> Novo acompanhamento
          </p>
          <input
            aria-label="Título da tarefa"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={160}
            className="w-full rounded-lg border border-border-brand bg-brand-purple-dark p-3 text-sm outline-none focus:border-brand-orange"
            placeholder="Ex.: Retornar sobre a proposta"
          />
          <label className="block text-xs text-brand-white-muted">
            Vencimento (opcional)
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-border-brand bg-brand-purple-dark p-2 text-sm text-brand-white"
            />
          </label>
          <label className="block text-xs text-brand-white-muted">
            Responsável
            <select
              value={assignee}
              onChange={(event) => setAssignee(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-border-brand bg-brand-purple-dark p-2 text-sm text-brand-white"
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
            className="inline-flex items-center gap-2 rounded-lg bg-brand-orange px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Criar tarefa
          </button>
        </form>
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-semibold">Tarefas pendentes</h4>
          <label className="text-xs text-brand-white-muted">
            Filtrar histórico{" "}
            <select
              aria-label="Filtrar timeline"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className="ml-2 rounded-lg border border-border-brand bg-brand-purple-dark p-2 text-brand-white"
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
              className="flex items-center justify-between gap-3 rounded-lg border border-border-brand/70 p-3"
            >
              <div>
                <p className="text-sm font-medium">{task.title}</p>
                <p className="text-xs text-brand-white-muted">
                  {task.dueAt
                    ? `Vence em ${new Date(task.dueAt).toLocaleString("pt-BR")}`
                    : "Sem vencimento"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void completeTask(task.id)}
                aria-label={`Concluir ${task.title}`}
                className="rounded-lg border border-border-brand p-2 hover:border-brand-orange"
              >
                <Check className="h-4 w-4" />
              </button>
            </div>
          ))}
        {events.length ? (
          <ol className="space-y-2">
            {events.map((event) => (
              <li key={event.id} className="border-l-2 border-brand-orange/60 pl-3 py-1">
                <p className="text-sm font-medium">{event.title}</p>
                {event.description ? (
                  editingNoteId === event.id ? (
                    <textarea
                      aria-label="Editar nota"
                      value={note}
                      onChange={(change) => setNote(change.target.value)}
                      maxLength={5000}
                      rows={3}
                      className="mt-1 w-full rounded-lg border border-border-brand bg-brand-purple-dark p-3 text-sm"
                    />
                  ) : (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-brand-white-muted">
                      {event.description}
                    </p>
                  )
                ) : null}
                {event.metadata?.noteId &&
                (event.actor?.id === crmUser?.id || activeWorkspace?.role === "ADMIN") ? (
                  <div className="mt-2 flex gap-3 text-xs">
                    {editingNoteId === event.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void editNote(event.metadata?.noteId ?? "")}
                          className="text-brand-orange hover:underline"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(null);
                            setNote("");
                          }}
                          className="text-brand-white-muted hover:underline"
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
                          className="text-brand-orange hover:underline"
                        >
                          Editar nota
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeNote(event.metadata?.noteId ?? "")}
                          className="text-red-300 hover:underline"
                        >
                          Remover
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
                <p className="mt-1 text-xs text-brand-purple-muted">
                  {new Date(event.createdAt).toLocaleString("pt-BR")}
                  {event.actor?.name ? ` · ${event.actor.name}` : ""}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-brand-white-muted">Nenhum evento para este filtro.</p>
        )}
        {total > 30 ? (
          <div className="flex items-center justify-between border-t border-border-brand/50 pt-3 text-sm">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border border-border-brand px-3 py-2 disabled:opacity-40"
            >
              Mais recentes
            </button>
            <span className="text-xs text-brand-white-muted">
              Página {page} de {Math.ceil(total / 30)}
            </span>
            <button
              type="button"
              disabled={page >= Math.ceil(total / 30)}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-border-brand px-3 py-2 disabled:opacity-40"
            >
              Mais antigas
            </button>
          </div>
        ) : null}
        {busy ? (
          <p className="inline-flex items-center gap-2 text-xs text-brand-white-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Salvando…
          </p>
        ) : null}
      </div>
    </section>
  );
}
