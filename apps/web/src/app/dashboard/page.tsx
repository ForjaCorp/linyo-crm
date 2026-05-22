"use client";

import { useAuth } from "@/context/auth-context";

export default function DashboardPage() {
  const { user, crmUser, activeWorkspace } = useAuth();

  return (
    <div className="max-w-4xl space-y-8">
      {/* Welcome Header */}
      <div>
        <h2 className="text-3xl font-bold text-white tracking-tight">
          Olá, {crmUser?.name || user?.email?.split("@")[0] || "Usuário"}!
        </h2>
        <p className="text-slate-400 mt-1">
          Bem-vindo à área de controle do Linyo CRM. A fundação de segurança e isolamento de
          workspaces está ativa.
        </p>
      </div>

      {/* Main Info Panels */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Panel 1: User Identity */}
        <div className="p-6 rounded-lg border border-slate-800 bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 mb-3">
              <span className="text-lg">👤</span>
              <h3 className="font-bold text-white">Identidade</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="block text-xs text-slate-500">E-mail</span>
                <span className="font-medium text-slate-200">{user?.email}</span>
              </div>
              <div>
                <span className="block text-xs text-slate-500">ID Local (CRM)</span>
                <span className="font-mono text-xs text-slate-400 select-all block break-all">
                  {crmUser?.id || "Sincronizando..."}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Active Workspace */}
        <div className="p-6 rounded-lg border border-slate-800 bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 mb-3">
              <span className="text-lg">🏢</span>
              <h3 className="font-bold text-white">Workspace Ativo</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="block text-xs text-slate-500">Nome</span>
                <span className="font-medium text-slate-200">{activeWorkspace?.name}</span>
              </div>
              <div>
                <span className="block text-xs text-slate-500">ID do Workspace</span>
                <span className="font-mono text-xs text-slate-400 select-all block break-all">
                  {activeWorkspace?.id}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500">Slug da Empresa</span>
                <span className="font-mono text-xs text-slate-400">{activeWorkspace?.slug}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 3: Workspace Role */}
        <div className="p-6 rounded-lg border border-slate-800 bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 mb-3">
              <span className="text-lg">🛡️</span>
              <h3 className="font-bold text-white">Nível de Acesso</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="block text-xs text-slate-500">Sua Função</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-900/50 text-indigo-200 border border-indigo-800 mt-1 font-mono uppercase">
                  {activeWorkspace?.role}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500">Status do Vendedor</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-900/50 text-emerald-200 border border-emerald-800 mt-1">
                  Ativo
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Workspace Isolation Verification Banner */}
      <div className="p-6 rounded-lg border border-emerald-900/30 bg-emerald-950/20">
        <div className="flex space-x-3">
          <span className="text-xl">🛡️</span>
          <div>
            <h4 className="text-emerald-400 font-semibold text-sm">
              Isolamento Multi-Tenant Garantido
            </h4>
            <p className="text-slate-400 text-xs mt-1">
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
