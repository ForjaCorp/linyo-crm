"use client";

import { RoleGuard } from "@/components/RoleGuard";
import Link from "next/link";

export default function IntegrationsPage() {
  return (
    <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
      <div className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight text-ink">Integrações</h2>
          <p className="text-sm text-ink-soft">
            Conecte o Linyo CRM com outras ferramentas para automatizar seus fluxos de vendas.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col justify-between bubble border border-ink-soft bg-ink-soft/40 p-6 transition hover:border-ink-soft hover:bg-ink-soft/60">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center bubble bg-action/10 text-2xl text-ink">
                ↗
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-ink">Automações</h3>
                <p className="text-sm text-ink-soft">
                  Crie regras simples para acompanhar contatos e oportunidades.
                </p>
              </div>
            </div>
            <div className="mt-6">
              <Link
                href="/dashboard/integrations/automations"
                className="inline-flex min-h-11 w-full items-center justify-center bubble bg-action px-4 py-2.5 text-base font-semibold text-ink"
              >
                Criar automação
              </Link>
            </div>
          </div>
          <div className="flex flex-col justify-between bubble border border-ink-soft bg-ink-soft/40 p-6  transition hover:border-ink-soft hover:bg-ink-soft/60">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center bubble bg-action/10 text-2xl text-ink">
                🔌
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-ink">Webhooks de Entrada</h3>
                <p className="text-sm text-ink-soft">
                  Receba contatos automaticamente de plataformas como RD Station, Typeform, n8n e
                  Make.
                </p>
              </div>
            </div>
            <div className="mt-6">
              <Link
                href="/dashboard/integrations/incoming-webhooks"
                className="inline-flex w-full items-center justify-center bubble bg-action px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-action"
              >
                Gerenciar Webhooks
              </Link>
            </div>
          </div>
          <div className="flex flex-col justify-between bubble border border-ink-soft bg-ink-soft/40 p-6  transition hover:border-ink-soft hover:bg-ink-soft/60">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center bubble bg-success/10 text-2xl text-success">
                ↗
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-ink">Webhooks de Saída</h3>
                <p className="text-sm text-ink-soft">
                  Envie eventos do CRM para suas ferramentas e acompanhe as entregas.
                </p>
              </div>
            </div>
            <div className="mt-6">
              <Link
                href="/dashboard/integrations/outgoing-webhooks"
                className="inline-flex w-full items-center justify-center bubble bg-action px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-action"
              >
                Gerenciar Webhooks
              </Link>
            </div>
          </div>
        </div>
      </div>
    </RoleGuard>
  );
}
