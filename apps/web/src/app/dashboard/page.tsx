"use client";

import { useAuth } from "@/context/auth-context";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Kanban,
  Loader2,
  MessageSquare,
  Smartphone,
  TrendingUp,
  UserPlus,
  Users,
  Webhook,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function DashboardPage() {
  const { apiFetch, crmUser, user, activeWorkspace } = useAuth();
  const router = useRouter();

  const [whatsConnected, setWhatsConnected] = useState<boolean | null>(null);
  const [dealsCount, setDealsCount] = useState<number>(0);
  const [contactsCount, setContactsCount] = useState<number>(0);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);

  useEffect(() => {
    let active = true;

    async function fetchDashboardMetrics() {
      try {
        // 1. Fetch WhatsApp Status
        const waRes = await apiFetch("/v1/whatsapp/accounts");
        let isConnected = false;
        if (waRes.ok) {
          const waData = await waRes.json();
          if (waData && waData.status === "CONNECTED") {
            isConnected = true;
          }
        }

        // 2. Fetch Pipeline Board for Deals Count
        const boardRes = await apiFetch("/v1/pipelines/default/board");
        let dCount = 0;
        if (boardRes.ok) {
          const boardData = await boardRes.json();
          if (boardData?.stages) {
            dCount = boardData.stages.reduce(
              (acc: number, stage: { deals?: unknown[] }) => acc + (stage.deals?.length || 0),
              0,
            );
          }
        }

        // 3. Fetch Conversations Count
        const convRes = await apiFetch("/v1/conversations?pageSize=1");
        let cCount = 0;
        if (convRes.ok) {
          const convData = await convRes.json();
          cCount = convData.totalItems || 0;
        }

        if (active) {
          setWhatsConnected(isConnected);
          setDealsCount(dCount);
          setContactsCount(cCount);
          setIsLoadingMetrics(false);
        }
      } catch (err) {
        console.error("Erro ao carregar métricas do painel:", err);
        if (active) {
          setIsLoadingMetrics(false);
        }
      }
    }

    void fetchDashboardMetrics();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const userName = crmUser?.name || user?.email?.split("@")[0] || "Vendedor";

  return (
    <div className="space-y-8 font-sans">
      {/* Welcome Header Banner */}
      <div className="relative rounded-2xl border border-border-brand bg-brand-purple/10 backdrop-blur-md p-6 overflow-hidden shadow-xl">
        <div className="absolute -top-12 -left-12 w-36 h-36 bg-brand-orange/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-1">
          <h2 className="font-heading text-3xl font-bold tracking-tight text-brand-white">
            Boas-vindas, {userName}!
          </h2>
          <p className="text-sm text-brand-white-muted">
            Este é o painel de controle do seu espaço de vendas. Monitore suas conversas, gerencie
            oportunidades e aumente suas taxas de conversão no WhatsApp.
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {/* Metric 1: WhatsApp Status */}
        <div className="rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-5 shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-brand-orange/5 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-purple-muted">
                Conectividade
              </span>
              <Smartphone className="h-5 w-5 text-brand-orange" />
            </div>
            {isLoadingMetrics ? (
              <div className="flex items-center gap-2 text-xs text-brand-white-muted py-2">
                <Loader2 className="h-4 w-4 animate-spin text-brand-orange" />
                <span>Verificando conexão...</span>
              </div>
            ) : whatsConnected ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  <span className="text-base font-bold font-heading">WhatsApp Conectado</span>
                </div>
                <p className="text-xs text-brand-white-muted">
                  O sistema está pronto para enviar e receber mensagens de clientes.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-brand-yellow">
                  <AlertTriangle className="h-4.5 w-4.5" />
                  <span className="text-base font-bold font-heading">Aparelho Desconectado</span>
                </div>
                <p className="text-xs text-brand-white-muted">
                  Conecte seu celular para habilitar o envio automático e o inbox.
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/inbox")}
            className="mt-5 w-full flex items-center justify-center gap-1.5 rounded-xl border border-border-brand bg-brand-purple/45 px-3 py-2 text-xs font-semibold text-brand-white hover:bg-brand-purple-light/35 transition cursor-pointer"
          >
            <span>Gerenciar Aparelho</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Metric 2: Contacts/Conversations */}
        <div className="rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-5 shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-brand-orange/5 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-purple-muted">
                Contatos Ativos
              </span>
              <Users className="h-5 w-5 text-brand-orange" />
            </div>
            {isLoadingMetrics ? (
              <div className="flex items-center gap-2 text-xs text-brand-white-muted py-2">
                <Loader2 className="h-4 w-4 animate-spin text-brand-orange" />
                <span>Carregando contatos...</span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-3xl font-extrabold font-heading text-brand-white">
                  {contactsCount}
                </div>
                <p className="text-xs text-brand-white-muted">
                  Conversas cadastradas no seu painel de atendimento.
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/contacts")}
            className="mt-5 w-full flex items-center justify-center gap-1.5 rounded-xl border border-border-brand bg-brand-purple/45 px-3 py-2 text-xs font-semibold text-brand-white hover:bg-brand-purple-light/35 transition cursor-pointer"
          >
            <span>Ver Contatos</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Metric 3: Active Deals in Funnel */}
        <div className="rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-5 shadow-lg flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-brand-orange/5 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-purple-muted">
                Oportunidades
              </span>
              <TrendingUp className="h-5 w-5 text-brand-orange" />
            </div>
            {isLoadingMetrics ? (
              <div className="flex items-center gap-2 text-xs text-brand-white-muted py-2">
                <Loader2 className="h-4 w-4 animate-spin text-brand-orange" />
                <span>Buscando funil...</span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-3xl font-extrabold font-heading text-brand-white">
                  {dealsCount}
                </div>
                <p className="text-xs text-brand-white-muted">
                  Negociações ativas no funil de vendas atual.
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/pipeline")}
            className="mt-5 w-full flex items-center justify-center gap-1.5 rounded-xl border border-border-brand bg-brand-purple/45 px-3 py-2 text-xs font-semibold text-brand-white hover:bg-brand-purple-light/35 transition cursor-pointer"
          >
            <span>Ver Funil de Vendas</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Actions & Workspace Checklist Grid */}
      <div className="grid gap-6 md:grid-cols-5">
        {/* Quick Actions Panel */}
        <div className="md:col-span-2 rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-6 shadow-xl space-y-5">
          <h3 className="font-heading text-lg font-bold text-brand-white">Ações Rápidas</h3>
          <div className="grid grid-cols-1 gap-3">
            <button
              onClick={() => router.push("/dashboard/inbox")}
              type="button"
              className="flex items-center justify-between p-3.5 rounded-xl border border-border-brand bg-brand-purple/30 hover:bg-brand-purple-light/30 hover:border-brand-orange/30 transition text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-brand-orange" />
                <div>
                  <div className="text-xs font-bold text-brand-white font-heading">Abrir Inbox</div>
                  <div className="text-[10px] text-brand-white-muted">
                    Responda seus leads em tempo real
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-brand-purple-muted group-hover:text-brand-orange transition-colors" />
            </button>

            <button
              onClick={() => router.push("/dashboard/leads/new")}
              type="button"
              className="flex items-center justify-between p-3.5 rounded-xl border border-border-brand bg-brand-purple/30 hover:bg-brand-purple-light/30 hover:border-brand-orange/30 transition text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <UserPlus className="h-5 w-5 text-brand-orange" />
                <div>
                  <div className="text-xs font-bold text-brand-white font-heading">
                    Cadastrar Lead
                  </div>
                  <div className="text-[10px] text-brand-white-muted">
                    Adicione contatos manualmente
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-brand-purple-muted group-hover:text-brand-orange transition-colors" />
            </button>

            <button
              onClick={() => router.push("/dashboard/integrations")}
              type="button"
              className="flex items-center justify-between p-3.5 rounded-xl border border-border-brand bg-brand-purple/30 hover:bg-brand-purple-light/30 hover:border-brand-orange/30 transition text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <Webhook className="h-5 w-5 text-brand-orange" />
                <div>
                  <div className="text-xs font-bold text-brand-white font-heading">Integrações</div>
                  <div className="text-[10px] text-brand-white-muted">
                    Webhooks e automações externas
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-brand-purple-muted group-hover:text-brand-orange transition-colors" />
            </button>
          </div>
        </div>

        {/* Setup Checklist Panel */}
        <div className="md:col-span-3 rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-6 shadow-xl space-y-4">
          <h3 className="font-heading text-lg font-bold text-brand-white">
            Primeiros Passos no Espaço
          </h3>
          <p className="text-xs text-brand-white-muted leading-relaxed">
            Siga os passos abaixo para configurar completamente o seu CRM comercial e começar a
            receber contatos automatizados.
          </p>

          <div className="space-y-3 pt-2">
            {/* Step 1: Connect WhatsApp */}
            <div className="flex items-start gap-3 p-3 rounded-xl bg-brand-purple-dark/50 border border-border-brand/40">
              {whatsConnected ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-brand-purple-muted shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div
                  className={`text-xs font-bold ${whatsConnected ? "text-brand-white-muted line-through" : "text-brand-white"}`}
                >
                  Conectar aparelho celular (WhatsApp)
                </div>
                <p className="text-[10px] text-brand-white-muted">
                  Necessário para sincronizar mensagens e automatizar respostas.
                </p>
              </div>
            </div>

            {/* Step 2: Create Contact */}
            <div className="flex items-start gap-3 p-3 rounded-xl bg-brand-purple-dark/50 border border-border-brand/40">
              {contactsCount > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-brand-purple-muted shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div
                  className={`text-xs font-bold ${contactsCount > 0 ? "text-brand-white-muted line-through" : "text-brand-white"}`}
                >
                  Adicionar o primeiro lead/contato
                </div>
                <p className="text-[10px] text-brand-white-muted">
                  Cadastre um contato de forma manual ou receba via API externa.
                </p>
              </div>
            </div>

            {/* Step 3: Create Opportunity */}
            <div className="flex items-start gap-3 p-3 rounded-xl bg-brand-purple-dark/50 border border-border-brand/40">
              {dealsCount > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-brand-purple-muted shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div
                  className={`text-xs font-bold ${dealsCount > 0 ? "text-brand-white-muted line-through" : "text-brand-white"}`}
                >
                  Iniciar uma oportunidade no funil
                </div>
                <p className="text-[10px] text-brand-white-muted">
                  Organize contatos por etapas de negociação para melhor conversão.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
