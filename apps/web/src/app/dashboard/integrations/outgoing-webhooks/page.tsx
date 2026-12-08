"use client";

import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";

const events = [
  "contact.created",
  "contact.updated",
  "lead_event.created",
  "deal.created",
  "deal.stage_changed",
  "deal.won",
  "deal.lost",
  "conversation.created",
  "message.received",
  "message.sent",
  "task.created",
  "task.completed",
];
type Webhook = {
  id: string;
  name: string;
  url: string;
  events: string[];
  status: "ACTIVE" | "INACTIVE";
};
type Delivery = {
  id: string;
  eventType: string;
  status: string;
  attemptCount: number;
  responseStatusCode?: number;
  errorMessage?: string;
  createdAt: string;
  attempts?: {
    id: string;
    attemptNumber: number;
    attemptedAt: string;
    responseStatusCode?: number;
    responseBody?: string;
    errorMessage?: string;
  }[];
};

export default function OutgoingWebhooksPage() {
  const { apiFetch } = useAuth();
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>(["deal.stage_changed"]);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [webhooksResponse, deliveriesResponse] = await Promise.all([
        apiFetch("/v1/integrations/outgoing-webhooks"),
        apiFetch("/v1/integrations/outgoing-webhooks/deliveries"),
      ]);
      if (!webhooksResponse.ok || !deliveriesResponse.ok)
        throw new Error("Não foi possível carregar os webhooks de saída.");
      setWebhooks(await webhooksResponse.json());
      setDeliveries(await deliveriesResponse.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erro ao carregar integrações.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function createWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNewSecret(null);
    try {
      const response = await apiFetch("/v1/integrations/outgoing-webhooks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, url, events: selectedEvents }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Não foi possível criar o webhook.");
      setNewSecret(result.signingSecret);
      setName("");
      setUrl("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erro ao criar webhook.");
    }
  }

  async function toggle(webhook: Webhook) {
    const response = await apiFetch(`/v1/integrations/outgoing-webhooks/${webhook.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: webhook.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }),
    });
    if (!response.ok) {
      setError("Não foi possível atualizar o webhook.");
      return;
    }
    await refresh();
  }

  return (
    <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <div className="text-sm text-slate-400">
            <Link href="/dashboard/integrations">Integrações</Link> / Webhooks de saída
          </div>
          <h1 className="mt-2 text-3xl font-bold text-white">Webhooks de saída</h1>
          <p className="mt-1 text-sm text-slate-400">
            Envie eventos do Linyo com assinatura HMAC-SHA256.
          </p>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-800 bg-red-950/50 p-3 text-red-200"
          >
            {error}
          </p>
        )}
        {newSecret && (
          <div className="rounded-lg border border-amber-700 bg-amber-950/40 p-4 text-amber-100">
            <strong>Copie agora seu segredo de assinatura.</strong>
            <p className="mt-2 break-all font-mono text-sm">{newSecret}</p>
            <button type="button" className="mt-2 underline" onClick={() => setNewSecret(null)}>
              Já salvei o segredo
            </button>
          </div>
        )}
        <form
          onSubmit={createWebhook}
          className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/40 p-6"
        >
          <h2 className="text-lg font-semibold text-white">Novo destino</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm text-slate-300">
              Nome
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </label>
            <label className="text-sm text-slate-300">
              URL HTTPS
              <input
                required
                type="url"
                placeholder="https://exemplo.com/webhook"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </label>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm text-slate-300">Eventos</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {events.map((item) => (
                <label key={item} className="flex items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(item)}
                    onChange={(e) =>
                      setSelectedEvents((prev) =>
                        e.target.checked ? [...prev, item] : prev.filter((value) => value !== item),
                      )
                    }
                  />
                  {item}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="submit"
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Criar webhook
          </button>
        </form>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-white">Destinos cadastrados</h2>
          {loading ? (
            <p className="text-slate-400">Carregando…</p>
          ) : webhooks.length === 0 ? (
            <p className="rounded-lg border border-slate-800 p-5 text-slate-400">
              Nenhum webhook de saída cadastrado.
            </p>
          ) : (
            webhooks.map((webhook) => (
              <article
                key={webhook.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/40 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <h3 className="font-semibold text-white">{webhook.name}</h3>
                  <p className="break-all text-sm text-slate-400">{webhook.url}</p>
                  <p className="mt-1 text-xs text-slate-500">{webhook.events.join(", ")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggle(webhook)}
                  className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200"
                >
                  {webhook.status === "ACTIVE" ? "Desativar" : "Ativar"}
                </button>
              </article>
            ))
          )}
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-white">Últimas entregas</h2>
          {deliveries.length === 0 ? (
            <p className="rounded-lg border border-slate-800 p-5 text-slate-400">
              As entregas aparecerão aqui quando um evento ocorrer.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900 text-slate-400">
                  <tr>
                    <th className="p-3">Evento</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Tentativas</th>
                    <th className="p-3">HTTP</th>
                    <th className="p-3">Criado</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.map((item) => (
                    <tr key={item.id} className="border-t border-slate-800 text-slate-300">
                      <td className="p-3">{item.eventType}</td>
                      <td className="p-3">
                        {item.status}
                        {item.attempts?.length ? (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-xs text-indigo-300">
                              Ver tentativas ({item.attempts.length})
                            </summary>
                            <ol className="mt-2 space-y-2">
                              {item.attempts.map((attempt) => (
                                <li
                                  key={attempt.id}
                                  className="border-l border-slate-700 pl-2 text-xs"
                                >
                                  <span>
                                    Tentativa {attempt.attemptNumber} ·{" "}
                                    {new Date(attempt.attemptedAt).toLocaleString("pt-BR")} · HTTP{" "}
                                    {attempt.responseStatusCode ?? "—"}
                                  </span>
                                  {attempt.errorMessage && (
                                    <p className="text-red-300">{attempt.errorMessage}</p>
                                  )}
                                  {attempt.responseBody && (
                                    <pre className="mt-1 max-w-sm overflow-auto whitespace-pre-wrap text-slate-400">
                                      {attempt.responseBody}
                                    </pre>
                                  )}
                                </li>
                              ))}
                            </ol>
                          </details>
                        ) : null}
                        {item.errorMessage ? (
                          <p className="max-w-sm text-xs text-red-300">{item.errorMessage}</p>
                        ) : null}
                      </td>
                      <td className="p-3">{item.attemptCount}</td>
                      <td className="p-3">{item.responseStatusCode ?? "—"}</td>
                      <td className="p-3">{new Date(item.createdAt).toLocaleString("pt-BR")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </RoleGuard>
  );
}
