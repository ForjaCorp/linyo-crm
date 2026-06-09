"use client";

import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface IncomingWebhook {
  id: string;
  name: string;
  status: "ACTIVE" | "INACTIVE";
  tokenLast4: string;
  parserType: string;
  fieldMappingJson: Record<string, unknown>;
  createdAt: string;
}

interface WebhookEvent {
  id: string;
  status: "RECEIVED" | "QUEUED" | "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED" | "DUPLICATE";
  receivedAt: string;
  processedAt: string | null;
  attemptCount: number;
  externalEventId: string | null;
  dedupeKey: string;
  errorCode: string | null;
  errorMessage: string | null;
  contactId: string | null;
  leadEventId: string | null;
}

interface EventDetail extends WebhookEvent {
  payloadJson: Record<string, unknown>;
  headersJson: Record<string, unknown> | null;
}

function getPublicWebhookUrl(tokenLast4: string): {
  relativePath: string;
  absoluteUrl: string | null;
} {
  const maskToken = `****${tokenLast4}`;
  const relativePath = `/v1/webhooks/incoming/${maskToken}`;
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!envUrl) {
    return { relativePath, absoluteUrl: null };
  }
  let cleanBase = envUrl.trim().replace(/\/+$/, "");
  if (cleanBase.endsWith("/v1")) {
    cleanBase = cleanBase.substring(0, cleanBase.length - 3);
  }
  return {
    relativePath,
    absoluteUrl: `${cleanBase}/v1/webhooks/incoming/${maskToken}`,
  };
}

export default function WebhookDetailPage() {
  const { apiFetch } = useAuth();
  const params = useParams();
  const id = params.id as string;

  // Webhook and events state
  const [webhook, setWebhook] = useState<IncomingWebhook | null>(null);
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [totalEvents, setTotalEvents] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoadingWebhook, setIsLoadingWebhook] = useState(true);
  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected event detail state (Slide-over)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventDetail, setEventDetail] = useState<EventDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Fetch webhook metadata
  useEffect(() => {
    const fetchWebhook = async () => {
      setIsLoadingWebhook(true);
      setError(null);
      try {
        const response = await apiFetch(`/v1/integrations/incoming-webhooks/${id}`);
        if (!response.ok) {
          throw new Error("Erro ao carregar os dados do webhook.");
        }
        const data = await response.json();
        setWebhook(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro inesperado.");
      } finally {
        setIsLoadingWebhook(false);
      }
    };
    fetchWebhook();
  }, [id, apiFetch]);

  // Fetch events page
  const fetchEvents = useCallback(
    async (page: number) => {
      setIsLoadingEvents(true);
      try {
        const response = await apiFetch(
          `/v1/integrations/incoming-webhooks/${id}/events?page=${page}&pageSize=10`,
        );
        if (!response.ok) {
          throw new Error("Erro ao carregar logs de eventos.");
        }
        const data = await response.json();
        setEvents(data.items);
        setTotalEvents(data.total);
        setCurrentPage(data.page);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoadingEvents(false);
      }
    },
    [id, apiFetch],
  );

  useEffect(() => {
    fetchEvents(currentPage);
  }, [currentPage, fetchEvents]);

  // Fetch event detail when eventId changes
  useEffect(() => {
    if (!selectedEventId) {
      setEventDetail(null);
      return;
    }

    const fetchDetail = async () => {
      setIsLoadingDetail(true);
      setDetailError(null);
      try {
        const response = await apiFetch(
          `/v1/integrations/incoming-webhooks/events/${selectedEventId}`,
        );
        if (!response.ok) {
          throw new Error("Erro ao carregar detalhes do evento.");
        }
        const data = await response.json();
        setEventDetail(data);
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : "Erro ao carregar o payload.");
      } finally {
        setIsLoadingDetail(false);
      }
    };

    fetchDetail();
  }, [selectedEventId, apiFetch]);

  if (isLoadingWebhook) {
    return (
      <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
        <div className="flex h-64 items-center justify-center">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </RoleGuard>
    );
  }

  if (error || !webhook) {
    return (
      <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
        <div className="space-y-6">
          <div className="rounded-lg border border-red-800 bg-red-900/30 p-4 text-sm text-red-200">
            {error || "Webhook não encontrado."}
          </div>
          <Link
            href="/dashboard/integrations/incoming-webhooks"
            className="inline-flex rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            Voltar para Webhooks
          </Link>
        </div>
      </RoleGuard>
    );
  }

  const { relativePath, absoluteUrl } = getPublicWebhookUrl(webhook.tokenLast4);
  const mapping = webhook.fieldMappingJson || {};
  const contactMapping = (mapping.contact as Record<string, string>) || {};
  const leadEventMapping = (mapping.leadEvent as Record<string, string>) || {};

  const totalPages = Math.max(1, Math.ceil(totalEvents / 10));

  return (
    <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
      <div className="space-y-8 relative">
        {/* Breadcrumb / Action header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Link href="/dashboard/integrations" className="hover:text-indigo-400 transition">
                Integrações
              </Link>
              <span>/</span>
              <Link
                href="/dashboard/integrations/incoming-webhooks"
                className="hover:text-indigo-400 transition"
              >
                Webhooks de Entrada
              </Link>
              <span>/</span>
              <span className="text-slate-200">{webhook.name}</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-white">{webhook.name}</h2>
            <p className="text-sm text-slate-400">
              Detalhamento de mapeamento de dados e histórico de recebimento.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/dashboard/integrations/incoming-webhooks/${webhook.id}/edit`}
              className="inline-flex items-center justify-center rounded-lg bg-slate-800 border border-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 shadow-sm"
            >
              Editar Configurações
            </Link>
            <Link
              href="/dashboard/integrations/incoming-webhooks"
              className="inline-flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-850"
            >
              Voltar
            </Link>
          </div>
        </div>

        {/* Webhook Connection & Mapping Details Grid */}
        <div className="grid gap-6 md:grid-cols-3">
          {/* Endpoint Details */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 space-y-4 md:col-span-2">
            <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2 flex items-center justify-between">
              <span>Endpoints de Conexão</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                  webhook.status === "ACTIVE"
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-slate-500/10 text-slate-400"
                }`}
              >
                {webhook.status === "ACTIVE" ? "Ativo" : "Inativo"}
              </span>
            </h3>

            <div className="space-y-4 text-sm">
              <div className="space-y-1">
                <span className="block text-xs font-semibold text-slate-400">
                  Endpoint Relativo
                </span>
                <div className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2.5 font-mono text-xs text-slate-300 break-all select-all">
                  {relativePath}
                </div>
              </div>

              {absoluteUrl && (
                <div className="space-y-1">
                  <span className="block text-xs font-semibold text-slate-400">URL Completa</span>
                  <div className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2.5 font-mono text-xs text-indigo-300 break-all select-all">
                    {absoluteUrl}
                  </div>
                </div>
              )}

              <div className="rounded-md bg-slate-900/80 border border-slate-800 p-4 text-xs text-slate-400">
                <span className="font-semibold block text-slate-300 mb-1">Nota de Conexão</span>
                Substitua{" "}
                <code className="font-mono text-indigo-300">****{webhook.tokenLast4}</code> pelo
                token recebido no momento da criação para autenticar chamadas externas.
              </div>
            </div>
          </div>

          {/* Mapping rules details */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 space-y-4">
            <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2">
              Regras de Mapeamento
            </h3>

            <div className="space-y-4 text-xs">
              {/* Contact Fields */}
              <div className="space-y-2">
                <span className="font-bold text-slate-400 block uppercase tracking-wider">
                  Contato (Paths)
                </span>
                <div className="space-y-1.5 font-mono">
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <span className="text-slate-500">Telefone:</span>
                    <span className="text-white font-semibold">{contactMapping.phone}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <span className="text-slate-500">Nome:</span>
                    <span className="text-slate-300">{contactMapping.name || "-"}</span>
                  </div>
                  <div className="flex justify-between pb-1">
                    <span className="text-slate-500">E-mail:</span>
                    <span className="text-slate-300">{contactMapping.email || "-"}</span>
                  </div>
                </div>
              </div>

              {/* LeadEvent fields */}
              <div className="space-y-2 pt-2">
                <span className="font-bold text-slate-400 block uppercase tracking-wider">
                  Evento de Lead (Valores fixos)
                </span>
                <div className="space-y-1.5 font-mono">
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <span className="text-slate-500">Tipo:</span>
                    <span className="text-slate-300">{leadEventMapping.eventType || "-"}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <span className="text-slate-500">Origem/Plataforma:</span>
                    <span className="text-slate-300">{leadEventMapping.sourcePlatform || "-"}</span>
                  </div>
                  <div className="flex justify-between pb-1">
                    <span className="text-slate-500">Canal:</span>
                    <span className="text-slate-300">{leadEventMapping.sourceChannel || "-"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Event Logs Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-lg font-bold text-white">Log de Eventos</h3>
              <p className="text-xs text-slate-400">
                Listagem de payloads recebidos por este webhook.
              </p>
            </div>
            <button
              onClick={() => fetchEvents(currentPage)}
              type="button"
              className="text-xs text-indigo-400 hover:underline"
            >
              Recarregar Logs
            </button>
          </div>

          {isLoadingEvents ? (
            <div className="flex h-36 items-center justify-center">
              <div className="w-6 h-6 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : events.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-sm">
              Nenhum evento recebido ainda para este webhook.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-850 bg-slate-950/40 font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Recebido em</th>
                      <th className="px-4 py-3">ID Externo</th>
                      <th className="px-4 py-3">Dedupe Key</th>
                      <th className="px-4 py-3">Tentativas</th>
                      <th className="px-4 py-3">Erro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-350">
                    {events.map((event) => (
                      <tr
                        key={event.id}
                        onClick={() => setSelectedEventId(event.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            setSelectedEventId(event.id);
                          }
                        }}
                        tabIndex={0}
                        className="hover:bg-slate-800/40 cursor-pointer transition"
                      >
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${
                              event.status === "PROCESSED"
                                ? "bg-emerald-500/10 text-emerald-400"
                                : event.status === "FAILED"
                                  ? "bg-red-500/10 text-red-400"
                                  : event.status === "QUEUED" || event.status === "PROCESSING"
                                    ? "bg-blue-500/10 text-blue-400"
                                    : event.status === "IGNORED" || event.status === "DUPLICATE"
                                      ? "bg-slate-500/10 text-slate-400"
                                      : "bg-indigo-500/10 text-indigo-400"
                            }`}
                          >
                            {event.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                          {new Date(event.receivedAt).toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-400 max-w-[120px] truncate">
                          {event.externalEventId || "-"}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-400 max-w-[180px] truncate">
                          {event.dedupeKey}
                        </td>
                        <td className="px-4 py-3 font-mono text-center text-slate-400">
                          {event.attemptCount}
                        </td>
                        <td className="px-4 py-3 text-red-400 max-w-[200px] truncate">
                          {event.errorMessage || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination controls */}
              <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-sm">
                <span className="text-slate-400 text-xs">
                  Página <span className="font-semibold text-slate-200">{currentPage}</span> de{" "}
                  <span className="font-semibold text-slate-200">{totalPages}</span> (Total:{" "}
                  {totalEvents})
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={currentPage <= 1 || isLoadingEvents}
                    onClick={() => setCurrentPage((p) => p - 1)}
                    type="button"
                    className="rounded border border-slate-800 bg-slate-900/60 hover:bg-slate-800 px-3 py-1.5 text-xs text-slate-300 transition disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <button
                    disabled={currentPage >= totalPages || isLoadingEvents}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    type="button"
                    className="rounded border border-slate-800 bg-slate-900/60 hover:bg-slate-800 px-3 py-1.5 text-xs text-slate-300 transition disabled:opacity-50"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Slide-over Drawer for Event Log Details */}
        {selectedEventId && (
          <div className="fixed inset-y-0 right-0 z-50 flex max-w-full pl-10">
            {/* Backdrop */}
            <button
              onClick={() => setSelectedEventId(null)}
              type="button"
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity w-full h-full cursor-default"
              aria-label="Fechar modal"
            />

            {/* Panel container */}
            <div className="w-screen max-w-xl transform bg-slate-900 border-l border-slate-800 shadow-2xl transition-all duration-300 ease-in-out flex flex-col h-full relative z-10">
              <header className="px-6 py-5 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">Detalhes do Evento</h3>
                  <p className="text-xs text-slate-400 font-mono">ID: {selectedEventId}</p>
                </div>
                <button
                  onClick={() => setSelectedEventId(null)}
                  type="button"
                  className="rounded-md text-slate-400 hover:text-white hover:bg-slate-800 px-2 py-1 text-sm font-bold transition"
                >
                  ✕ Fechar
                </button>
              </header>

              <main className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
                {isLoadingDetail && (
                  <div className="flex h-48 items-center justify-center">
                    <div className="w-6 h-6 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                )}

                {detailError && (
                  <div className="rounded-md border border-red-800 bg-red-900/30 p-4 text-xs text-red-200">
                    {detailError}
                  </div>
                )}

                {eventDetail && (
                  <div className="space-y-6">
                    {/* Metadata Card */}
                    <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-4 space-y-3 font-mono text-xs">
                      <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                        <span className="text-slate-500">Status:</span>
                        <span className="text-indigo-400 font-semibold">{eventDetail.status}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                        <span className="text-slate-500">Dedupe Key:</span>
                        <span className="text-slate-350 break-all text-[11px]">
                          {eventDetail.dedupeKey}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                        <span className="text-slate-500">ID Externo:</span>
                        <span className="text-slate-350">{eventDetail.externalEventId || "-"}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                        <span className="text-slate-500">Recebido em:</span>
                        <span className="text-slate-350">
                          {new Date(eventDetail.receivedAt).toLocaleString("pt-BR")}
                        </span>
                      </div>
                      <div className="flex justify-between pb-1.5">
                        <span className="text-slate-500">Processado em:</span>
                        <span className="text-slate-350">
                          {eventDetail.processedAt
                            ? new Date(eventDetail.processedAt).toLocaleString("pt-BR")
                            : "-"}
                        </span>
                      </div>
                      {eventDetail.contactId && (
                        <div className="flex justify-between border-t border-slate-850 pt-1.5">
                          <span className="text-slate-500">Contato Criado/Atualizado:</span>
                          <Link
                            href={`/dashboard/contacts/${eventDetail.contactId}`}
                            className="text-indigo-400 underline font-semibold"
                          >
                            Ver Contato
                          </Link>
                        </div>
                      )}
                    </div>

                    {/* Error information if failed */}
                    {eventDetail.status === "FAILED" && (
                      <div className="rounded-lg border border-red-900/50 bg-red-950/20 p-4 text-xs text-red-300 space-y-1">
                        <span className="font-bold block uppercase tracking-wider text-[10px] text-red-400">
                          Erro de Execução
                        </span>
                        {eventDetail.errorCode && (
                          <p className="font-mono text-slate-400">
                            Código: {eventDetail.errorCode}
                          </p>
                        )}
                        <p>{eventDetail.errorMessage || "Erro não detalhado pelo processador."}</p>
                      </div>
                    )}

                    {/* Payload JSON */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                        Payload Recebido (JSON Mascarado)
                      </span>
                      <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
                        <pre className="p-4 font-mono text-[11px] text-slate-300 overflow-x-auto max-h-64 scrollbar-thin">
                          <code>{JSON.stringify(eventDetail.payloadJson, null, 2)}</code>
                        </pre>
                      </div>
                    </div>

                    {/* Headers JSON */}
                    {eventDetail.headersJson && (
                      <div className="space-y-1.5">
                        <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                          Headers HTTP (JSON Mascarado)
                        </span>
                        <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
                          <pre className="p-4 font-mono text-[11px] text-slate-400 overflow-x-auto max-h-48 scrollbar-thin">
                            <code>{JSON.stringify(eventDetail.headersJson, null, 2)}</code>
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </main>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
