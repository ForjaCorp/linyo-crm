"use client";

import { useAuth } from "@/context/auth-context";
import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  dueAt: string | null;
  contact: { id: string; name: string } | null;
  deal: { id: string; title: string } | null;
};

export default function TasksPage() {
  const { apiFetch, activeWorkspace } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState("pending");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch(`/v1/tasks?status=${status}`);
      if (!response.ok) throw new Error("Não foi possível carregar as tarefas.");
      setTasks(await response.json());
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erro ao carregar tarefas.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, status]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function complete(id: string) {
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

  return (
    <main className="space-y-6 font-sans">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-ink">
          {activeWorkspace?.name}
        </p>
        <h2 className="mt-1 font-heading text-3xl font-bold">Tarefas</h2>
        <p className="mt-1 text-sm text-ink">Acompanhe seus próximos passos comerciais.</p>
      </header>
      <div className="flex items-center justify-between gap-3">
        <label className="text-sm">
          Status{" "}
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="ml-2 bubble border border-line bg-canvas p-2"
          >
            <option value="pending">Pendentes</option>
            <option value="completed">Concluídas</option>
            <option value="cancelled">Canceladas</option>
          </select>
        </label>
        <Link href="/dashboard/contacts" className="text-sm text-ink hover:underline">
          Criar tarefa no contato
        </Link>
      </div>
      <section className="space-y-3 bubble border border-line bg-surface/20 p-5">
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-ink">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </p>
        ) : tasks.length ? (
          tasks.map((task) => (
            <article
              key={task.id}
              className="flex items-center justify-between gap-4 bubble border border-line/70 p-4"
            >
              <div>
                <h3 className="font-semibold">{task.title}</h3>
                <p className="mt-1 text-sm text-ink">
                  {task.contact ? (
                    <Link
                      className="hover:text-ink"
                      href={`/dashboard/contacts/${task.contact.id}`}
                    >
                      {task.contact.name}
                    </Link>
                  ) : (
                    task.deal?.title || "Sem vínculo"
                  )}
                  {task.dueAt
                    ? ` · ${new Date(task.dueAt).toLocaleString("pt-BR")}`
                    : " · Sem vencimento"}
                </p>
                {task.dueAt && new Date(task.dueAt) < new Date() && task.status === "pending" ? (
                  <p className="mt-1 text-sm font-semibold text-warning">Atrasada</p>
                ) : null}
              </div>
              {task.status === "pending" ? (
                <button
                  type="button"
                  onClick={() => void complete(task.id)}
                  aria-label={`Concluir ${task.title}`}
                  className="bubble border border-line p-2 hover:border-action"
                >
                  <Check className="h-4 w-4" />
                </button>
              ) : null}
            </article>
          ))
        ) : (
          <p className="py-8 text-center text-sm text-ink">Nenhuma tarefa nesta lista.</p>
        )}
      </section>
    </main>
  );
}
