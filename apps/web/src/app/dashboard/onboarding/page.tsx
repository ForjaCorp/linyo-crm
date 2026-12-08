"use client";

import { WhatsAppConnection } from "@/app/dashboard/inbox/whatsapp-connection";
import { MembersManager } from "@/app/dashboard/settings/members-manager";
import { useAuth } from "@/context/auth-context";
import { ArrowLeft, ArrowRight, Check, Circle, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const steps = ["Boas-vindas", "WhatsApp", "Funil", "Equipe", "Concluir"];

export default function OnboardingPage() {
  const { activeWorkspace, apiFetch } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [connected, setConnected] = useState(false);
  const [hasPipeline, setHasPipeline] = useState(false);
  const [hasTeam, setHasTeam] = useState(false);

  useEffect(() => {
    if (activeWorkspace?.role !== "ADMIN") return;
    let mounted = true;
    void Promise.all([
      apiFetch("/v1/whatsapp/accounts").then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        const accounts = Array.isArray(data) ? data : data.items || [];
        if (mounted)
          setConnected(
            accounts.some((account: { status: string }) => account.status === "CONNECTED"),
          );
      }),
      apiFetch("/v1/pipelines/default/board").then(async (response) => {
        if (response.ok && mounted) setHasPipeline(Boolean((await response.json())?.pipeline));
      }),
      apiFetch("/workspaces/members").then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (mounted)
          setHasTeam(
            (data.members || []).some((member: { role: string }) => member.role !== "ADMIN"),
          );
      }),
    ]).catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [activeWorkspace?.role, apiFetch]);

  const dismiss = () => {
    if (activeWorkspace)
      localStorage.setItem(`linyo_onboarding_dismissed_${activeWorkspace.id}`, "true");
    router.push("/dashboard");
  };

  if (activeWorkspace?.role !== "ADMIN") {
    return (
      <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border-brand bg-brand-purple/20 p-6">
        <h2 className="text-xl font-bold">Configuração disponível para administradores</h2>
        <p className="text-sm text-brand-white-muted">
          Peça a um administrador do workspace para concluir essa configuração.
        </p>
        <Link
          className="inline-flex min-h-11 items-center text-brand-orange underline"
          href="/dashboard"
        >
          Voltar ao início
        </Link>
      </section>
    );
  }

  const previous = () => setStep((current) => Math.max(0, current - 1));
  const next = () => setStep((current) => Math.min(steps.length - 1, current + 1));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-brand-orange">
            Configuração inicial · {step + 1} de {steps.length}
          </p>
          <h2 className="mt-1 text-2xl font-bold md:text-3xl">
            Vamos deixar o Linyo pronto para sua empresa
          </h2>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm text-brand-white-muted hover:bg-brand-purple-light/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-orange"
          aria-label="Fechar configuração por agora"
        >
          <X className="h-4 w-4" />
          <span className="hidden sm:inline">Agora não</span>
        </button>
      </header>

      <nav aria-label="Etapas da configuração" className="grid grid-cols-5 gap-2">
        {steps.map((label, index) => (
          <div
            key={label}
            aria-current={index === step ? "step" : undefined}
            className={`min-w-0 border-t-2 pt-2 text-[11px] sm:text-sm ${index <= step ? "border-brand-orange text-brand-white" : "border-border-brand text-brand-purple-muted"}`}
          >
            <span className="mr-1">
              {index < step ? (
                <Check className="inline h-3.5 w-3.5" />
              ) : (
                <Circle className="inline h-3 w-3" />
              )}
            </span>
            {label}
          </div>
        ))}
      </nav>

      <section className="min-h-64 rounded-2xl border border-border-brand bg-brand-purple/20 p-5 md:p-8">
        {step === 0 && (
          <div className="space-y-4">
            <h3 className="text-xl font-bold">Bem-vindo ao Linyo, {activeWorkspace.name}!</h3>
            <p className="max-w-xl text-sm leading-6 text-brand-white-muted">
              Em poucos minutos, você pode conectar o WhatsApp, conhecer seu funil e chamar sua
              equipe. Você pode pular qualquer etapa e voltar quando quiser.
            </p>
            <p className="text-sm text-brand-white-muted">
              O funil comercial padrão já está disponível para começar.
            </p>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-bold">Conecte o WhatsApp da empresa</h3>
              <p className="mt-1 text-sm text-brand-white-muted">
                Use a câmera do celular para ler o QR Code. Se preferir, faça isso depois.
              </p>
            </div>
            <WhatsAppConnection />
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-bold">Seu funil já está montado</h3>
              <p className="mt-1 text-sm text-brand-white-muted">
                Comece pelas etapas padrão e personalize a rotina da equipe conforme necessário.
              </p>
            </div>
            <output className="text-sm">
              {hasPipeline ? "Funil padrão pronto para usar." : "Carregando o funil padrão…"}
            </output>
            <Link
              href="/dashboard/pipeline"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border-brand px-4 text-sm hover:border-brand-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-orange"
            >
              Abrir o funil <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-bold">Convide quem vai atender seus clientes</h3>
              <p className="mt-1 text-sm text-brand-white-muted">
                Crie um convite e compartilhe o link com a pessoa. Também é possível fazer isso
                depois.
              </p>
            </div>
            <p className="text-xs text-brand-white-muted">
              {hasTeam
                ? "Sua equipe já tem outros membros."
                : "Você pode convidar por e-mail e escolher o papel de acesso."}
            </p>
            <MembersManager />
          </div>
        )}
        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-xl font-bold">Tudo pronto para começar</h3>
            <p className="text-sm leading-6 text-brand-white-muted">
              Seu espaço está preparado. Cadastre o primeiro contato, acompanhe as oportunidades no
              funil e conecte a equipe quando quiser.
            </p>
            <div className="space-y-2 text-sm">
              <p>{connected ? "✓ WhatsApp conectado" : "· WhatsApp pode ser conectado depois"}</p>
              <p>{hasPipeline ? "✓ Funil padrão disponível" : "· Funil padrão"}</p>
              <p>{hasTeam ? "✓ Equipe convidada" : "· Convites podem ser enviados depois"}</p>
            </div>
          </div>
        )}
      </section>

      <footer className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {step > 0 ? (
          <button
            type="button"
            onClick={previous}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border-brand px-4 text-sm hover:bg-brand-purple-light/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-orange"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>
        ) : (
          <span />
        )}
        {step < steps.length - 1 ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            {(step === 1 || step === 3) && (
              <button
                type="button"
                onClick={next}
                className="min-h-11 rounded-lg px-4 text-sm text-brand-white-muted hover:text-brand-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-orange"
              >
                Pular por agora
              </button>
            )}
            <button
              type="button"
              onClick={next}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-orange px-5 text-sm font-bold text-brand-purple-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-white"
            >
              Continuar <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={dismiss}
            className="min-h-11 rounded-lg bg-brand-orange px-5 text-sm font-bold text-brand-purple-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-white"
          >
            Ir para o painel
          </button>
        )}
      </footer>
    </div>
  );
}
