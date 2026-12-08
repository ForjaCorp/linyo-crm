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
            <div className="flex items-center gap-2 text-sm text-ink-soft">
              <Link href="/dashboard/integrations" className="hover:text-ink transition">
                Integrações
              </Link>
              <span>/</span>
              <span className="text-ink-soft">Webhooks de Entrada</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-ink">Webhooks de Entrada</h2>
            <p className="text-sm text-ink-soft">
              Gerencie os links que recebem contatos de outras plataformas.
            </p>
          </div>
          <div>
            <Link
              href="/dashboard/integrations/incoming-webhooks/new"
              className="inline-flex items-center justify-center bubble bg-action px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-action "
            >
              + Novo Webhook
            </Link>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div className="bubble border border-danger bg-danger/10 p-4 text-sm text-danger">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="bubble border border-success bg-success/10 p-4 text-sm text-success">
            {successMessage}
          </div>
        )}

        {/* Webhooks Table */}
        <div className="bubble border border-ink-soft bg-ink-soft/40 overflow-hidden">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="w-8 h-8 border-4 border-action border-t-transparent rounded-full animate-spin" />
            </div>
          ) : webhooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <span className="text-4xl mb-3">🔌</span>
              <h3 className="text-lg font-semibold text-ink">Nenhum webhook cadastrado</h3>
              <p className="text-sm text-ink-soft max-w-sm mt-1 mb-6">
                Crie uma integração para receber contatos automaticamente no Linyo.
              </p>
              <Link
                href="/dashboard/integrations/incoming-webhooks/new"
                className="bubble bg-action px-4 py-2 text-sm font-semibold text-ink transition hover:bg-action"
              >
                Criar Primeiro Webhook
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-ink-soft bg-ink-soft/60 text-sm font-semibold uppercase tracking-wider text-ink-soft">
                    <th className="px-6 py-4">Nome</th>
                    <th className="px-6 py-4">Token</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Criado em</th>
                    <th className="px-6 py-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-soft text-sm text-ink-soft">
                  {webhooks.map((webhook) => (
                    <tr key={webhook.id} className="hover:bg-ink-soft/30 transition">
                      <td className="px-6 py-4 font-medium text-ink">
                        <Link
                          href={`/dashboard/integrations/incoming-webhooks/${webhook.id}`}
                          className="hover:underline hover:text-ink"
                        >
                          {webhook.name}
                        </Link>
                      </td>
                      <td className="px-6 py-4 font-mono text-sm text-ink-soft">
                        ****{webhook.tokenLast4}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-medium ${
                            webhook.status === "ACTIVE"
                              ? "bg-success/10 text-success"
                              : "bg-ink-soft/10 text-ink-soft"
                          }`}
                        >
                          {webhook.status === "ACTIVE" ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-ink-soft">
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
                          className="inline-flex rounded bg-ink-soft hover:bg-ink-soft px-2.5 py-1.5 text-sm font-medium text-ink-soft transition"
                        >
                          Ver
                        </Link>
                        <Link
                          href={`/dashboard/integrations/incoming-webhooks/${webhook.id}/edit`}
                          className="inline-flex rounded bg-ink-soft hover:bg-ink-soft px-2.5 py-1.5 text-sm font-medium text-ink-soft transition"
                        >
                          Editar
                        </Link>
                        <button
                          onClick={() => setWebhookToDelete(webhook)}
                          type="button"
                          className="inline-flex rounded bg-danger/10 hover:bg-danger/10 px-2.5 py-1.5 text-sm font-medium text-danger transition"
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-soft/80 ">
            <div className="w-full max-w-md bubble border border-ink-soft bg-ink-soft p-6  space-y-6">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-ink">Confirmar exclusão</h3>
                <p className="text-sm text-ink-soft">
                  Tem certeza que deseja excluir o webhook{" "}
                  <span className="font-semibold text-ink-soft">"{webhookToDelete.name}"</span>?
                </p>
                <p className="text-sm text-warning">
                  Aviso: Isso desativará o endpoint imediatamente. Os payloads enviados a este
                  webhook não serão mais processados.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setWebhookToDelete(null)}
                  disabled={isDeleting}
                  type="button"
                  className="bubble border border-ink-soft bg-ink-soft px-4 py-2 text-sm font-semibold text-ink-soft hover:bg-ink-soft transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  type="button"
                  className="bubble bg-danger px-4 py-2 text-sm font-semibold text-ink hover:bg-danger transition disabled:opacity-50"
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
