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
  const { user, activeWorkspace, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const navigationItems = [
    { href: "/dashboard", label: "Início", icon: "🏠" },
    { href: "/dashboard/contacts", label: "Contatos", icon: "👥" },
    { href: "/dashboard/leads/new", label: "Novo Lead", icon: "➕" },
  ];

  // Enforce auth & active workspace isolation on the frontend
  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace("/login");
      } else if (!activeWorkspace) {
        router.replace("/select-workspace");
      }
    }
  }, [user, activeWorkspace, isLoading, router]);

  if (isLoading || !user || !activeWorkspace) {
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-6">
          <h1 className="text-xl font-bold text-white tracking-tight">Linyo CRM</h1>
          <div className="h-4 w-px bg-slate-800" />

          {/* Active Workspace Label & Switcher button */}
          <div className="flex items-center space-x-2">
            <span className="text-sm text-slate-400">Workspace:</span>
            <span className="text-sm font-semibold text-white px-2 py-1 rounded bg-slate-800 border border-slate-700">
              {activeWorkspace.name}
            </span>
            <button
              onClick={() => router.push("/select-workspace")}
              type="button"
              className="text-xs text-indigo-400 hover:text-indigo-300 transition underline pl-2"
            >
              Trocar
            </button>
          </div>
        </div>

        {/* User Info & Actions */}
        <div className="flex items-center space-x-4">
          <div className="text-right hidden sm:block">
            <div className="text-xs text-slate-400">Logado como:</div>
            <div className="text-sm font-medium text-slate-200">{user.email}</div>
          </div>
          <div className="h-6 w-px bg-slate-800" />
          <button
            onClick={logout}
            type="button"
            className="text-sm font-semibold text-red-400 hover:text-red-300 transition"
          >
            Sair
          </button>
        </div>
      </header>

      {/* Main Content Body */}
      <div className="flex-1 flex">
        {/* Simple Sidebar */}
        <aside className="w-64 border-r border-slate-800 bg-slate-900/50 p-6 flex flex-col justify-between hidden md:flex">
          <div className="space-y-6">
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                Principal
              </div>
              <nav className="space-y-1">
                {navigationItems.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center space-x-3 px-3 py-2 rounded-md text-sm transition border ${
                        isActive
                          ? "bg-slate-800 text-white font-medium border-slate-700"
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

          <div className="p-4 rounded-md border border-slate-800 bg-slate-900 text-center">
            <div className="text-xs text-slate-500 mb-1">Nível de Acesso</div>
            <div className="text-xs font-bold text-indigo-400 uppercase tracking-widest font-mono">
              {activeWorkspace.role}
            </div>
          </div>
        </aside>

        {/* Dashboard Main Area */}
        <main className="flex-1 p-8 bg-slate-950 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
