"use client";

import { RoleGuard } from "@/components/RoleGuard";
import Link from "next/link";

export default function IntegrationsPage() {
  return (
    <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
      <div className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight text-white">Integrações</h2>
          <p className="text-sm text-slate-400">
            Conecte o Linyo CRM com outras ferramentas para automatizar seus fluxos de vendas.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/40 p-6 shadow-sm transition hover:border-slate-700 hover:bg-slate-900/60">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-indigo-500/10 text-2xl text-indigo-400">
                🔌
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Webhooks de Entrada</h3>
                <p className="text-sm text-slate-400">
                  Receba contatos automaticamente de plataformas como RD Station, Typeform, n8n e
                  Make.
                </p>
              </div>
            </div>
            <div className="mt-6">
              <Link
                href="/dashboard/integrations/incoming-webhooks"
                className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-750"
              >
                Gerenciar Webhooks
              </Link>
            </div>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/40 p-6 shadow-sm transition hover:border-slate-700 hover:bg-slate-900/60">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10 text-2xl text-emerald-400">
                ↗
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Webhooks de Saída</h3>
                <p className="text-sm text-slate-400">
                  Envie eventos do CRM para suas ferramentas e acompanhe as entregas.
                </p>
              </div>
            </div>
            <div className="mt-6">
              <Link
                href="/dashboard/integrations/outgoing-webhooks"
                className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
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
