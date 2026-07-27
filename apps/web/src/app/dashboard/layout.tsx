"use client";

import { useAuth } from "@/context/auth-context";
import {
  BarChart2,
  Home,
  LogOut,
  MessageSquare,
  Plug,
  Plus,
  RefreshCw,
  Shield,
  Users,
} from "lucide-react";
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
    { href: "/dashboard", label: "Início", icon: Home },
    { href: "/dashboard/pipeline", label: "Funil", icon: BarChart2 },
    { href: "/dashboard/inbox", label: "Conversas", icon: MessageSquare },
    { href: "/dashboard/contacts", label: "Contatos", icon: Users },
    { href: "/dashboard/leads/new", label: "Novo Lead", icon: Plus },
  ];

  if (activeWorkspace?.role === "ADMIN" || activeWorkspace?.role === "MANAGER") {
    navigationItems.push({ href: "/dashboard/integrations", label: "Integrações", icon: Plug });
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
      <div className="flex min-h-screen items-center justify-center bg-brand-purple-dark text-brand-white">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-brand-orange border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-brand-white-muted font-sans">
            Verificando permissões e acessando workspace...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-purple-dark text-brand-white font-sans relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-brand-purple/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-brand-orange/5 rounded-full blur-[150px] pointer-events-none" />

      <div className="flex min-h-screen relative z-10">
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border-brand bg-brand-purple-dark/85 backdrop-blur-xl px-4 py-5 md:flex">
          <div className="space-y-8">
            <div className="flex items-center gap-3 px-3 py-1">
              <img
                src="/forja-assets/forjacorp-logo.svg"
                alt="Forja Corp Logo"
                className="h-7 w-7"
              />
              <div className="flex flex-col">
                <span className="font-heading text-lg font-bold tracking-tight text-brand-white leading-none">
                  Linyo CRM
                </span>
                <span className="text-[9px] uppercase tracking-widest text-brand-orange font-semibold mt-0.5">
                  by Forja Corp
                </span>
              </div>
            </div>

            <div>
              <div className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-brand-purple-muted">
                Principal
              </div>
              <nav className="space-y-1">
                {navigationItems.map((item) => {
                  const isActive =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname.startsWith(item.href);

                  const IconComponent = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm transition group ${
                        isActive
                          ? "border-brand-orange/30 bg-gradient-to-r from-brand-orange/20 to-brand-orange/5 text-brand-white font-medium"
                          : "border-transparent text-brand-white-muted hover:bg-brand-purple-light/40 hover:text-brand-white"
                      }`}
                    >
                      <IconComponent
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive
                            ? "text-brand-orange"
                            : "text-brand-purple-muted group-hover:text-brand-orange"
                        }`}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="rounded-xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-4 text-center">
            <div className="flex items-center justify-center gap-1.5 mb-1">
              <Shield className="h-3.5 w-3.5 text-brand-orange" />
              <div className="text-xs text-brand-white-muted font-medium">Nível de Acesso</div>
            </div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-brand-orange">
              {activeWorkspace.role}
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-16 items-center justify-between border-b border-border-brand bg-brand-purple-dark/85 backdrop-blur-xl px-8 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="text-sm text-brand-white-muted">Workspace</span>
              <span className="rounded-md border border-border-brand bg-brand-purple/40 px-2.5 py-1 text-sm font-semibold text-brand-white">
                {activeWorkspace.name}
              </span>
              <button
                onClick={() => router.push("/select-workspace")}
                type="button"
                className="text-sm text-brand-orange font-medium hover:underline transition hover:text-brand-orange-hover"
              >
                Trocar
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden text-right sm:block">
                <div className="text-[10px] uppercase tracking-wider text-brand-white-muted font-medium">
                  Logado como
                </div>
                <div className="text-sm font-medium text-brand-white">{user.email}</div>
              </div>
              <div className="h-6 w-px bg-border-brand" />
              <button
                onClick={logout}
                type="button"
                className="flex items-center gap-1 text-sm font-semibold text-red-400 transition hover:text-red-300 group"
              >
                <LogOut className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                <span>Sair</span>
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-auto bg-brand-purple-dark/40">
            <div className="mx-auto w-full max-w-7xl px-8 py-8">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
