"use client";

import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface IncomingWebhook {
  id: string;
  name: string;
  status: "ACTIVE" | "INACTIVE";
  tokenLast4: string;
  createdAt: string;
}

export default function IncomingWebhooksListPage() {
  const { apiFetch } = useAuth();
  const [webhooks, setWebhooks] = useState<IncomingWebhook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Soft delete state
  const [webhookToDelete, setWebhookToDelete] = useState<IncomingWebhook | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchWebhooks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiFetch("/v1/integrations/incoming-webhooks");
      if (!response.ok) {
        throw new Error("Erro ao carregar a lista de webhooks.");
      }
      const data = await response.json();
      setWebhooks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido.");
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchWebhooks();
  }, [fetchWebhooks]);

  const handleDelete = async () => {
    if (!webhookToDelete) return;
    setIsDeleting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await apiFetch(`/v1/integrations/incoming-webhooks/${webhookToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Erro ao excluir o webhook.");
      }

      setSuccessMessage(`Webhook "${webhookToDelete.name}" excluído com sucesso.`);
      setWebhooks((prev) => prev.filter((w) => w.id !== webhookToDelete.id));
      setWebhookToDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir o webhook.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
      <div className="space-y-6">
        {/* Breadcrumb / Top Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Link href="/dashboard/integrations" className="hover:text-indigo-400 transition">
                Integrações
              </Link>
              <span>/</span>
              <span className="text-slate-200">Webhooks de Entrada</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-white">Webhooks de Entrada</h2>
            <p className="text-sm text-slate-400">
              Gerencie seus webhooks públicos e o mapeamento dos payloads recebidos.
            </p>
          </div>
          <div>
            <Link
              href="/dashboard/integrations/incoming-webhooks/new"
              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 shadow-sm"
            >
              + Novo Webhook
            </Link>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div className="rounded-lg border border-red-800 bg-red-900/30 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="rounded-lg border border-emerald-800 bg-emerald-900/30 p-4 text-sm text-emerald-200">
            {successMessage}
          </div>
        )}

        {/* Webhooks Table */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 overflow-hidden">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : webhooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <span className="text-4xl mb-3">🔌</span>
              <h3 className="text-lg font-semibold text-white">Nenhum webhook cadastrado</h3>
              <p className="text-sm text-slate-400 max-w-sm mt-1 mb-6">
                Crie um novo webhook de entrada para começar a receber leads no Linyo CRM.
              </p>
              <Link
                href="/dashboard/integrations/incoming-webhooks/new"
                className="rounded-lg bg-indigo-650 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Criar Primeiro Webhook
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-4">Nome</th>
                    <th className="px-6 py-4">Token</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Criado em</th>
                    <th className="px-6 py-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-sm text-slate-300">
                  {webhooks.map((webhook) => (
                    <tr key={webhook.id} className="hover:bg-slate-900/30 transition">
                      <td className="px-6 py-4 font-medium text-white">
                        <Link
                          href={`/dashboard/integrations/incoming-webhooks/${webhook.id}`}
                          className="hover:underline hover:text-indigo-400"
                        >
                          {webhook.name}
                        </Link>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-slate-400">
                        ****{webhook.tokenLast4}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            webhook.status === "ACTIVE"
                              ? "bg-emerald-500/10 text-emerald-400"
                              : "bg-slate-500/10 text-slate-400"
                          }`}
                        >
                          {webhook.status === "ACTIVE" ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-400">
                        {new Date(webhook.createdAt).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-6 py-4 text-right space-x-2">
                        <Link
                          href={`/dashboard/integrations/incoming-webhooks/${webhook.id}`}
                          className="inline-flex rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition"
                        >
                          Ver
                        </Link>
                        <Link
                          href={`/dashboard/integrations/incoming-webhooks/${webhook.id}/edit`}
                          className="inline-flex rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition"
                        >
                          Editar
                        </Link>
                        <button
                          onClick={() => setWebhookToDelete(webhook)}
                          type="button"
                          className="inline-flex rounded bg-red-950/40 hover:bg-red-900/40 px-2.5 py-1.5 text-xs font-medium text-red-400 transition"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Soft Delete Confirmation Modal */}
        {webhookToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-xl space-y-6">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-white">Confirmar exclusão</h3>
                <p className="text-sm text-slate-400">
                  Tem certeza que deseja excluir o webhook{" "}
                  <span className="font-semibold text-slate-200">"{webhookToDelete.name}"</span>?
                </p>
                <p className="text-xs text-amber-400">
                  Aviso: Isso desativará o endpoint imediatamente. Os payloads enviados a este
                  webhook não serão mais processados.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setWebhookToDelete(null)}
                  disabled={isDeleting}
                  type="button"
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-350 hover:bg-slate-700 transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  type="button"
                  className="rounded-lg bg-red-650 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition disabled:opacity-50"
                >
                  {isDeleting ? "Excluindo..." : "Confirmar Exclusão"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
