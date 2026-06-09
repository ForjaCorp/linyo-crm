"use client";

import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { logout, isInitialized, isAuthenticated, activeWorkspace, isLoading, canUseApi, user } =
    useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const navigationItems = [
    { href: "/dashboard", label: "Início", icon: "🏠" },
    { href: "/dashboard/pipeline", label: "Funil", icon: "📊" },
    { href: "/dashboard/inbox", label: "Conversas", icon: "💬" },
    { href: "/dashboard/contacts", label: "Contatos", icon: "👥" },
    { href: "/dashboard/leads/new", label: "Novo Lead", icon: "➕" },
  ];

  if (activeWorkspace?.role === "ADMIN" || activeWorkspace?.role === "MANAGER") {
    navigationItems.push({ href: "/dashboard/integrations", label: "Integrações", icon: "🔌" });
  }

  // Enforce auth & active workspace isolation on the frontend
  useEffect(() => {
    if (isInitialized) {
      if (!isAuthenticated) {
        router.replace("/login");
      } else if (!activeWorkspace && !isLoading) {
        router.replace("/select-workspace");
      }
    }
  }, [isAuthenticated, activeWorkspace, isLoading, isInitialized, router]);

  if (!canUseApi || !activeWorkspace || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Verificando permissões e acessando workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-800 bg-slate-950/80 px-4 py-5 md:flex">
          <div className="space-y-8">
            <div className="space-y-2 px-3">
              <h1 className="text-xl font-bold tracking-tight text-white">Linyo CRM</h1>
              <p className="text-sm text-slate-400">Workspace: {activeWorkspace.name}</p>
            </div>

            <div>
              <div className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Principal
              </div>
              <nav className="space-y-1">
                {navigationItems.map((item) => {
                  const isActive =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm transition ${
                        isActive
                          ? "border-slate-700 bg-slate-800 text-white font-medium"
                          : "border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white"
                      }`}
                    >
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4 text-center">
            <div className="mb-1 text-sm text-slate-400">Nível de Acesso</div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-indigo-300">
              {activeWorkspace.role}
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-16 items-center justify-between border-b border-slate-800 bg-slate-950/80 px-8 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="text-sm text-slate-400">Workspace</span>
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-sm font-semibold text-white">
                {activeWorkspace.name}
              </span>
              <button
                onClick={() => router.push("/select-workspace")}
                type="button"
                className="text-sm text-indigo-300 underline transition hover:text-indigo-200"
              >
                Trocar
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden text-right sm:block">
                <div className="text-xs text-slate-500">Logado como</div>
                <div className="text-sm font-medium text-slate-200">{user.email}</div>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <button
                onClick={logout}
                type="button"
                className="text-sm font-semibold text-red-400 transition hover:text-red-300"
              >
                Sair
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-auto bg-slate-950">
            <div className="mx-auto w-full max-w-7xl px-8 py-8">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
