"use client";

import { useAuth } from "@/context/auth-context";

export default function DashboardPage() {
  const { user, crmUser, activeWorkspace } = useAuth();

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="max-w-4xl space-y-1">
        <h2 className="text-3xl font-bold tracking-tight text-white">
          Olá, {crmUser?.name || user?.email?.split("@")[0] || "Usuário"}!
        </h2>
        <p className="text-base text-slate-400">
          Bem-vindo à área de controle do Linyo CRM. A fundação de segurança e isolamento de
          workspaces está ativa.
        </p>
      </div>

      {/* Main Info Panels */}
      <div className="grid gap-5 md:grid-cols-3">
        {/* Panel 1: User Identity */}
        <div className="flex min-h-32 flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 mb-3">
              <span className="text-lg">👤</span>
              <h3 className="font-bold text-white">Identidade</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="block text-sm text-slate-400">E-mail</span>
                <span className="text-sm font-medium text-slate-200">{user?.email}</span>
              </div>
              <div>
                <span className="block text-sm text-slate-400">ID Local (CRM)</span>
                <span className="block select-all break-all font-mono text-sm text-slate-400">
                  {crmUser?.id || "Sincronizando..."}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Active Workspace */}
        <div className="flex min-h-32 flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 mb-3">
              <span className="text-lg">🏢</span>
              <h3 className="font-bold text-white">Workspace Ativo</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="block text-sm text-slate-400">Nome</span>
                <span className="text-sm font-medium text-slate-200">{activeWorkspace?.name}</span>
              </div>
              <div>
                <span className="block text-sm text-slate-400">ID do Workspace</span>
                <span className="block select-all break-all font-mono text-sm text-slate-400">
                  {activeWorkspace?.id}
                </span>
              </div>
              <div>
                <span className="block text-sm text-slate-400">Slug da Empresa</span>
                <span className="font-mono text-sm text-slate-300">{activeWorkspace?.slug}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 3: Workspace Role */}
        <div className="flex min-h-32 flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 mb-3">
              <span className="text-lg">🛡️</span>
              <h3 className="font-bold text-white">Nível de Acesso</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="block text-sm text-slate-400">Sua Função</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-900/50 text-indigo-200 border border-indigo-800 mt-1 font-mono uppercase">
                  {activeWorkspace?.role}
                </span>
              </div>
              <div>
                <span className="block text-sm text-slate-400">Status do Vendedor</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-900/50 text-emerald-200 border border-emerald-800 mt-1">
                  Ativo
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Workspace Isolation Verification Banner */}
      <div className="rounded-xl border border-emerald-900/30 bg-emerald-950/20 p-5 shadow-sm">
        <div className="flex space-x-3">
          <span className="text-xl">🛡️</span>
          <div>
            <h4 className="text-sm font-semibold text-emerald-400">
              Isolamento Multi-Tenant Garantido
            </h4>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Todas as requisições enviadas ao backend a partir deste painel incluem automaticamente
              a assinatura digital criptográfica do seu token JWT e o cabeçalho
              <code className="bg-slate-900 text-slate-300 px-1 py-0.5 rounded mx-1 font-mono">
                x-workspace-id: {activeWorkspace?.id}
              </code>
              . O acesso a dados de outros workspaces é bloqueado rigidamente pela camada de
              segurança do servidor.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
