"use client";

import { useAuth } from "@/context/auth-context";
import { isWhatsAppConnected } from "@/lib/whatsapp-status";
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
import { DashboardReports } from "./dashboard-reports";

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
          isConnected = isWhatsAppConnected(waData);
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
        const contactsRes = await apiFetch("/v1/contacts?page=1&pageSize=1");
        let cCount = 0;
        if (contactsRes.ok) {
          const contactsData = await contactsRes.json();
          cCount = contactsData.total || 0;
        }

        const convRes = await apiFetch("/v1/conversations?pageSize=1");
        let conversationsCount = 0;
        if (convRes.ok) {
          const convData = await convRes.json();
          conversationsCount = convData.total || 0;
        }

        if (active) {
          setWhatsConnected(isConnected);
          setDealsCount(dCount);
          setContactsCount(cCount);
          setIsLoadingMetrics(false);
          const onboardingKey = `linyo_onboarding_dismissed_${activeWorkspace?.id}`;
          if (
            activeWorkspace?.role === "ADMIN" &&
            waRes.ok &&
            boardRes.ok &&
            contactsRes.ok &&
            convRes.ok &&
            !isConnected &&
            dCount === 0 &&
            cCount === 0 &&
            conversationsCount === 0 &&
            localStorage.getItem(onboardingKey) !== "true"
          ) {
            router.replace("/dashboard/onboarding");
          }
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
  }, [activeWorkspace, apiFetch, router]);

  const userName = crmUser?.name || user?.email?.split("@")[0] || "Vendedor";

  return (
    <div className="space-y-8 font-sans">
      {/* Welcome Header Banner */}
      <div className="relative bubble border border-line bg-surface p-6 overflow-hidden ">
        <div className="relative z-10 space-y-1">
          <h2 className="font-heading text-3xl font-bold tracking-tight text-ink">
            Boas-vindas, {userName}!
          </h2>
          <p className="text-sm text-ink">
            Aqui você acompanha tudo sobre suas vendas pelo WhatsApp.
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {/* Metric 1: WhatsApp Status */}
        <div className="bubble border border-line bg-surface/20  p-5  flex flex-col justify-between relative overflow-hidden group">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold uppercase tracking-wider text-ink-soft">
                Conectividade
              </span>
              <Smartphone className="h-5 w-5 text-ink" />
            </div>
            {isLoadingMetrics ? (
              <div className="flex items-center gap-2 text-sm text-ink py-2">
                <Loader2 className="h-4 w-4 animate-spin text-ink" />
                <span>Verificando conexão...</span>
              </div>
            ) : whatsConnected ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-success">
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  <span className="text-base font-bold font-heading">WhatsApp Conectado</span>
                </div>
                <p className="text-sm text-ink">
                  O sistema está pronto para enviar e receber mensagens de clientes.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-warning">
                  <AlertTriangle className="h-4.5 w-4.5" />
                  <span className="text-base font-bold font-heading">Aparelho Desconectado</span>
                </div>
                <p className="text-sm text-ink">
                  Conecte seu celular para enviar e receber mensagens.
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/inbox")}
            className="mt-5 w-full flex items-center justify-center gap-1.5 bubble border border-line bg-surface/45 px-3 py-2 text-sm font-semibold text-ink hover:bg-line/35 transition cursor-pointer"
          >
            <span>Gerenciar Aparelho</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Metric 2: Contacts/Conversations */}
        <div className="bubble border border-line bg-surface/20  p-5  flex flex-col justify-between relative overflow-hidden group">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold uppercase tracking-wider text-ink-soft">
                Contatos Ativos
              </span>
              <Users className="h-5 w-5 text-ink" />
            </div>
            {isLoadingMetrics ? (
              <div className="flex items-center gap-2 text-sm text-ink py-2">
                <Loader2 className="h-4 w-4 animate-spin text-ink" />
                <span>Carregando contatos...</span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-3xl font-extrabold font-heading text-ink">{contactsCount}</div>
                <p className="text-sm text-ink">Contatos cadastrados no seu CRM.</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/contacts")}
            className="mt-5 w-full flex items-center justify-center gap-1.5 bubble border border-line bg-surface/45 px-3 py-2 text-sm font-semibold text-ink hover:bg-line/35 transition cursor-pointer"
          >
            <span>Ver Contatos</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Metric 3: Active Deals in Funnel */}
        <div className="bubble border border-line bg-surface/20  p-5  flex flex-col justify-between relative overflow-hidden group">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold uppercase tracking-wider text-ink-soft">
                Oportunidades
              </span>
              <TrendingUp className="h-5 w-5 text-ink" />
            </div>
            {isLoadingMetrics ? (
              <div className="flex items-center gap-2 text-sm text-ink py-2">
                <Loader2 className="h-4 w-4 animate-spin text-ink" />
                <span>Buscando funil...</span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-3xl font-extrabold font-heading text-ink">{dealsCount}</div>
                <p className="text-sm text-ink">Negociações ativas no funil de vendas atual.</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/pipeline")}
            className="mt-5 w-full flex items-center justify-center gap-1.5 bubble border border-line bg-surface/45 px-3 py-2 text-sm font-semibold text-ink hover:bg-line/35 transition cursor-pointer"
          >
            <span>Ver Funil de Vendas</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* The API only serves workspace-wide reports to admins and managers. */}
      {activeWorkspace?.role !== "SELLER" && <DashboardReports />}

      {/* Quick Actions & Workspace Checklist Grid */}
      <div className="grid gap-6 md:grid-cols-5">
        {/* Quick Actions Panel */}
        <div className="md:col-span-2 bubble border border-line bg-surface/20  p-6  space-y-5">
          <h3 className="font-heading text-lg font-bold text-ink">Ações Rápidas</h3>
          <div className="grid grid-cols-1 gap-3">
            <button
              onClick={() => router.push("/dashboard/inbox")}
              type="button"
              className="flex items-center justify-between p-3.5 bubble border border-line bg-surface/30 hover:bg-line/30 hover:border-action/30 transition text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-ink" />
                <div>
                  <div className="text-sm font-bold text-ink font-heading">Abrir Conversas</div>
                  <div className="text-sm text-ink">Responda seus contatos em tempo real</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-soft group-hover:text-ink transition-colors" />
            </button>

            <button
              onClick={() => router.push("/dashboard/leads/new")}
              type="button"
              className="flex items-center justify-between p-3.5 bubble border border-line bg-surface/30 hover:bg-line/30 hover:border-action/30 transition text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <UserPlus className="h-5 w-5 text-ink" />
                <div>
                  <div className="text-sm font-bold text-ink font-heading">Novo Lead</div>
                  <div className="text-sm text-ink">Cadastre um lead manualmente</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-soft group-hover:text-ink transition-colors" />
            </button>

            <button
              onClick={() => router.push("/dashboard/integrations")}
              type="button"
              className="flex items-center justify-between p-3.5 bubble border border-line bg-surface/30 hover:bg-line/30 hover:border-action/30 transition text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <Webhook className="h-5 w-5 text-ink" />
                <div>
                  <div className="text-sm font-bold text-ink font-heading">Integrações</div>
                  <div className="text-sm text-ink">Conecte com outras ferramentas</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-soft group-hover:text-ink transition-colors" />
            </button>
          </div>
        </div>

        {/* Setup Checklist Panel */}
        <div className="md:col-span-3 bubble border border-line bg-surface/20  p-6  space-y-4">
          <h3 className="font-heading text-lg font-bold text-ink">Primeiros Passos</h3>
          <p className="text-sm text-ink leading-relaxed">
            Siga esses passos para configurar tudo e começar a vender.
          </p>

          <div className="space-y-3 pt-2">
            {/* Step 1: Connect WhatsApp */}
            <div className="flex items-start gap-3 p-3 bubble bg-surface/50 border border-line/40">
              {whatsConnected ? (
                <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-ink-soft shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div
                  className={`text-sm font-bold ${whatsConnected ? "text-ink line-through" : "text-ink"}`}
                >
                  Conectar aparelho celular (WhatsApp)
                </div>
                <p className="text-sm text-ink">
                  Necessário para sincronizar mensagens e automatizar respostas.
                </p>
              </div>
            </div>

            {/* Step 2: Create Contact */}
            <div className="flex items-start gap-3 p-3 bubble bg-surface/50 border border-line/40">
              {contactsCount > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-ink-soft shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div
                  className={`text-sm font-bold ${contactsCount > 0 ? "text-ink line-through" : "text-ink"}`}
                >
                  Adicionar o primeiro lead/contato
                </div>
                <p className="text-sm text-ink">
                  Cadastre um lead manualmente ou receba automaticamente de outras plataformas.
                </p>
              </div>
            </div>

            {/* Step 3: Create Opportunity */}
            <div className="flex items-start gap-3 p-3 bubble bg-surface/50 border border-line/40">
              {dealsCount > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-ink-soft shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div
                  className={`text-sm font-bold ${dealsCount > 0 ? "text-ink line-through" : "text-ink"}`}
                >
                  Iniciar uma oportunidade no funil
                </div>
                <p className="text-sm text-ink">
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
