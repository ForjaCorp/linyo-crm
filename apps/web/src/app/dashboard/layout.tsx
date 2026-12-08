"use client";

import { GlobalSearch } from "@/components/GlobalSearch";
import { useAuth } from "@/context/auth-context";
import {
  BarChart2,
  Building,
  ChevronDown,
  Home,
  ListTodo,
  LogOut,
  Menu,
  MessageSquare,
  Plug,
  Plus,
  RefreshCw,
  Rocket,
  Settings,
  Shield,
  Upload,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { logout, isInitialized, isAuthenticated, activeWorkspace, isLoading, canUseApi, user } =
    useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isInbox = pathname === "/dashboard/inbox";
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const navigationItems = [
    { href: "/dashboard", label: "Início", icon: Home },
    { href: "/dashboard/pipeline", label: "Funil", icon: BarChart2 },
    { href: "/dashboard/inbox", label: "Conversas", icon: MessageSquare },
    { href: "/dashboard/contacts", label: "Contatos", icon: Users },
    { href: "/dashboard/tasks", label: "Tarefas", icon: ListTodo },
    { href: "/dashboard/leads/new", label: "Novo Lead", icon: Plus },
    { href: "/dashboard/settings", label: "Configurações", mobileLabel: "Ajustes", icon: Settings },
  ];

  if (activeWorkspace?.role === "ADMIN") {
    navigationItems.push({ href: "/dashboard/imports", label: "Importar planilhas", icon: Upload });
    navigationItems.push({
      href: "/dashboard/onboarding",
      label: "Configuração inicial",
      icon: Rocket,
    });
  }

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

  useEffect(() => {
    if (!isMobileNavOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileNavOpen(false);
        document
          .querySelector<HTMLButtonElement>('[aria-controls="mobile-navigation-menu"]')
          ?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isMobileNavOpen]);

  if (!canUseApi || !activeWorkspace || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-purple-dark text-brand-white">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-brand-orange border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-brand-white-muted font-sans">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${isInbox ? "h-dvh" : "min-h-screen"} relative overflow-hidden bg-brand-purple-dark font-sans text-brand-white`}
    >
      {/* Background radial glow */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-brand-purple/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-brand-orange/5 rounded-full blur-[150px] pointer-events-none" />

      <div className={`relative z-10 flex ${isInbox ? "h-full min-h-0" : "min-h-screen"}`}>
        <aside
          aria-label="Menu principal"
          className="hidden w-16 shrink-0 flex-col justify-between border-r border-border-brand bg-brand-purple-dark/85 px-2 py-5 backdrop-blur-xl md:flex xl:w-64 xl:px-4"
        >
          <div className="space-y-8">
            <div className="relative inline-block px-1 py-1 xl:px-3">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-brand-white leading-none">
                <span className="hidden xl:inline">Linyo CRM</span>
                <span className="xl:hidden" aria-hidden="true">
                  L
                </span>
              </h1>
              <img
                src="/forja-assets/star-purple.svg"
                alt="Star Decor"
                className="absolute -top-1 right-0 h-3.5 w-3.5 animate-pulse"
              />
            </div>

            <div>
              <div className="mb-3 hidden px-3 text-xs font-semibold uppercase tracking-wider text-brand-purple-muted xl:block">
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
                      aria-label={item.label}
                      title={item.label}
                      className={`flex items-center justify-center gap-3 rounded-lg border px-2 py-2 text-sm transition group xl:justify-start xl:px-3 ${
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
                      <span className="sr-only xl:not-sr-only">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-border-brand bg-brand-purple/20 p-1 text-center backdrop-blur-md xl:p-4">
              <div className="mb-1 flex items-center justify-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-brand-orange" />
                <div className="hidden text-xs font-medium text-brand-white-muted xl:block">
                  Seu cargo
                </div>
              </div>
              <div className="hidden font-mono text-xs font-bold uppercase tracking-widest text-brand-orange xl:block">
                {activeWorkspace.role === "ADMIN"
                  ? "Admin"
                  : activeWorkspace.role === "MANAGER"
                    ? "Gerente"
                    : activeWorkspace.role === "SELLER"
                      ? "Vendedor"
                      : activeWorkspace.role}
              </div>
            </div>

            <div className="hidden flex-col items-center gap-1.5 pt-1.5 opacity-60 transition-opacity hover:opacity-100 xl:flex">
              <span className="text-[9px] uppercase tracking-widest text-brand-white-muted font-bold">
                Desenvolvido por
              </span>
              <img
                src="/forja-assets/forjacorp-logo.svg"
                alt="Forja Corp"
                className="h-4.5 w-auto"
              />
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="max-md:[body:has([data-chat-open])_&]:hidden relative z-40 flex min-h-16 items-center justify-between border-b border-border-brand bg-brand-purple-dark/85 backdrop-blur-xl px-4 py-3 md:px-8 md:py-4">
            <div className="flex min-w-0 items-center">
              <button
                onClick={() => router.push("/select-workspace")}
                type="button"
                className="flex items-center gap-3 rounded-xl border border-border-brand bg-brand-purple/20 px-3.5 py-2 text-sm font-medium text-brand-white transition hover:bg-brand-purple-light/45 hover:border-brand-orange/30 group cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-brand-orange animate-pulse" />
                  <span className="font-heading font-bold">{activeWorkspace.name}</span>
                </div>
                <div className="h-4 w-px bg-border-brand hidden sm:block" />
                <span className="text-xs text-brand-white-muted group-hover:text-brand-orange transition-colors hidden sm:block">
                  Trocar empresa
                </span>
              </button>
              <div className="ml-2">
                <GlobalSearch />
              </div>
            </div>

            <div className="relative">
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                type="button"
                className="flex items-center gap-2.5 rounded-xl border border-border-brand bg-brand-purple/20 p-2 md:px-3 md:py-2 text-sm font-medium text-brand-white transition hover:bg-brand-purple-light/45 hover:border-brand-orange/30 cursor-pointer select-none"
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
                aria-label="Menu do usuário"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-purple border border-border-brand text-xs font-bold text-brand-orange font-heading uppercase leading-none">
                  {user.email ? user.email.slice(0, 2) : "US"}
                </div>
                <div className="hidden text-left md:block">
                  <div className="text-[10px] uppercase tracking-wider text-brand-white-muted font-bold leading-none mb-1">
                    Logado como
                  </div>
                  <div className="text-xs font-semibold text-brand-white truncate max-w-[120px] leading-none">
                    {user.email}
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-brand-white-muted transition-transform duration-200 ${isProfileOpen ? "rotate-180" : ""}`}
                />
              </button>

              {isProfileOpen && (
                <>
                  {/* Backdrop overlay to close when clicking outside */}
                  {/* biome-ignore lint/a11y/useKeyWithClickEvents: backdrop click close overlay */}
                  <div
                    onClick={() => setIsProfileOpen(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  {/* Dropdown Menu */}
                  <div className="absolute right-0 top-12 w-56 rounded-xl border border-border-brand/70 bg-brand-purple-dark/95 backdrop-blur-xl p-2 shadow-2xl z-50 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-2.5 py-1.5 text-left">
                      <div className="text-[10px] uppercase tracking-widest text-brand-purple-muted font-bold mb-0.5">
                        E-mail
                      </div>
                      <div className="text-xs font-semibold text-brand-white truncate">
                        {user.email}
                      </div>
                      <div className="mt-1.5 inline-block rounded-full bg-brand-purple border border-border-brand/40 px-2.5 py-0.5 text-[9px] font-bold text-brand-orange font-mono tracking-wider">
                        {activeWorkspace.role === "ADMIN"
                          ? "ADMIN"
                          : activeWorkspace.role === "MANAGER"
                            ? "GERENTE"
                            : "VENDEDOR"}
                      </div>
                    </div>

                    <div className="h-px bg-border-brand/35 my-1.5" />

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        router.push("/select-workspace");
                      }}
                      type="button"
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-brand-white-muted hover:bg-brand-purple-light/45 hover:text-brand-white transition cursor-pointer text-left"
                    >
                      <Building className="h-4 w-4 text-brand-orange" />
                      <span>Trocar empresa</span>
                    </button>

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        router.push("/dashboard/settings");
                      }}
                      type="button"
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-brand-white-muted hover:bg-brand-purple-light/45 hover:text-brand-white transition cursor-pointer text-left"
                    >
                      <Settings className="h-4 w-4 text-brand-orange" />
                      <span>Configurações</span>
                    </button>

                    <button
                      onClick={logout}
                      type="button"
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300 transition cursor-pointer text-left"
                    >
                      <LogOut className="h-4 w-4 text-red-400" />
                      <span>Sair da conta</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </header>

          <main
            className={`flex-1 bg-brand-purple-dark/40 ${isInbox ? "min-h-0 overflow-hidden pb-16 md:pb-0 max-md:[body:has([data-chat-open])_&]:pb-0" : "overflow-auto"}`}
          >
            <div
              className={
                isInbox
                  ? "h-full min-h-0 w-full"
                  : "mx-auto w-full max-w-7xl px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-8"
              }
            >
              {children}
            </div>
          </main>
        </div>
      </div>

      <nav
        aria-label="Navegação móvel"
        className="max-md:[body:has([data-chat-open])_&]:hidden fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center border-t border-border-brand/45 bg-brand-purple-dark/95 px-3 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.5)] md:hidden"
      >
        <button
          type="button"
          aria-expanded={isMobileNavOpen}
          aria-controls="mobile-navigation-menu"
          onClick={() => setIsMobileNavOpen((open) => !open)}
          className="flex h-full w-full items-center justify-center gap-2 text-sm font-semibold text-brand-white focus-visible:outline-2 focus-visible:outline-brand-orange"
        >
          <Menu className="h-5 w-5 text-brand-orange" />
          {isMobileNavOpen ? "Fechar menu" : "Todas as áreas"}
        </button>
      </nav>
      {isMobileNavOpen && (
        <>
          <button
            type="button"
            aria-label="Fechar menu de navegação"
            onClick={() => setIsMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
          />
          <nav
            id="mobile-navigation-menu"
            aria-label="Todas as áreas do CRM"
            className="fixed bottom-16 left-0 right-0 z-50 max-h-[70vh] overflow-y-auto rounded-t-2xl border border-border-brand bg-brand-purple-dark p-3 pb-safe shadow-2xl md:hidden"
          >
            <ul className="space-y-1">
              {navigationItems.map((item) => {
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                const IconComponent = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setIsMobileNavOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand-orange ${isActive ? "bg-brand-orange/15 font-semibold text-brand-orange" : "text-brand-white hover:bg-brand-purple-light/40"}`}
                    >
                      <IconComponent aria-hidden="true" className="h-5 w-5 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </>
      )}
    </div>
  );
}
