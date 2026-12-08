"use client";

import { GlobalSearch } from "@/components/GlobalSearch";
import { LinyoMark } from "@/components/LinyoMark";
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
    navigationItems.push({
      href: "/dashboard/integrations/automations",
      label: "Automações",
      icon: RefreshCw,
    });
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

  const activeNavigationHref = navigationItems
    .filter((item) =>
      item.href === "/dashboard"
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
    )
    .sort((left, right) => right.href.length - left.href.length)[0]?.href;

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
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-action border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-ink-soft font-sans">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${isInbox ? "h-dvh" : "min-h-screen"} relative bg-canvas font-sans text-ink`}>
      <div className={`relative z-10 flex ${isInbox ? "h-full min-h-0" : "min-h-screen"}`}>
        <aside
          aria-label="Menu principal"
          className="hidden w-16 shrink-0 flex-col justify-between border-r border-chrome bg-chrome px-2 py-5 text-on-chrome md:flex xl:w-64 xl:px-4"
        >
          <div className="space-y-8">
            <div className="flex items-center gap-2 px-1 py-1">
              <LinyoMark className="h-9 w-9 shrink-0" boxed />
              <span className="hidden font-heading text-2xl font-semibold tracking-tight text-on-chrome xl:inline">
                linyo
              </span>
            </div>

            <div>
              <div className="mb-3 hidden px-3 text-sm font-semibold uppercase tracking-wider text-on-chrome xl:block">
                Principal
              </div>
              <nav className="space-y-1">
                {navigationItems.map((item) => {
                  const isActive = item.href === activeNavigationHref;

                  const IconComponent = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-label={item.label}
                      title={item.label}
                      className={`flex min-h-11 items-center justify-center gap-3 bubble border px-3 py-2 text-sm transition group xl:justify-start ${
                        isActive
                          ? "border-action bg-action text-ink font-medium"
                          : "border-transparent text-on-chrome hover:bg-on-chrome/10 hover:text-on-chrome"
                      }`}
                    >
                      <IconComponent
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive ? "text-ink" : "text-on-chrome group-hover:text-highlight"
                        }`}
                      />
                      <span className="hidden xl:inline">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bubble border border-line bg-on-chrome/10 p-1 text-center  xl:p-4">
              <div className="mb-1 flex items-center justify-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-highlight" />
                <div className="hidden text-sm font-medium text-on-chrome xl:block">Seu cargo</div>
              </div>
              <div className="hidden font-mono text-sm font-bold uppercase tracking-widest text-on-chrome xl:block">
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
              <span className="text-sm uppercase tracking-widest text-on-chrome font-bold">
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
          <header className="max-md:[body:has([data-chat-open])_&]:hidden relative z-40 flex min-h-16 items-center justify-between border-b border-chrome bg-chrome px-4 py-3 text-on-chrome md:px-8 md:py-4">
            <div className="flex min-w-0 items-center">
              <button
                onClick={() => router.push("/select-workspace")}
                type="button"
                className="flex min-h-11 items-center gap-3 bubble border border-on-chrome/30 bg-chrome px-3.5 py-2 text-sm font-medium text-on-chrome transition hover:border-action group cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-action animate-pulse" />
                  <span className="hidden font-heading font-bold sm:inline">
                    {activeWorkspace.name}
                  </span>
                </div>
                <div className="h-4 w-px bg-line hidden sm:block" />
                <span className="text-sm text-on-chrome group-hover:text-highlight transition-colors hidden sm:block">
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
                className="flex min-h-11 items-center gap-2.5 bubble border border-on-chrome/30 bg-chrome p-2 text-sm font-medium text-on-chrome transition hover:border-action cursor-pointer select-none md:px-3 md:py-2"
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
                aria-label="Menu do usuário"
              >
                <div className="flex h-7 w-7 items-center justify-center bubble bg-on-chrome/10 border border-on-chrome/30 text-sm font-bold text-highlight font-heading uppercase leading-none">
                  {user.email ? user.email.slice(0, 2) : "US"}
                </div>
                <div className="hidden text-left xl:block">
                  <div className="text-sm uppercase tracking-wider text-on-chrome font-bold leading-none mb-1">
                    Logado como
                  </div>
                  <div className="text-sm font-semibold text-on-chrome truncate max-w-[120px] leading-none">
                    {user.email}
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-on-chrome transition-transform duration-200 ${isProfileOpen ? "rotate-180" : ""}`}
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
                  <div className="absolute right-0 top-12 w-56 bubble border border-line/70 bg-chrome p-2 z-50 space-y-1 animate-in fade-in duration-150 text-on-chrome">
                    <div className="px-2.5 py-1.5 text-left">
                      <div className="text-sm uppercase tracking-widest text-on-chrome font-bold mb-0.5">
                        E-mail
                      </div>
                      <div className="text-sm font-semibold text-on-chrome truncate">
                        {user.email}
                      </div>
                      <div className="mt-1.5 inline-block rounded-full bg-on-chrome/10 border border-on-chrome/30 px-2.5 py-0.5 text-sm font-bold text-highlight font-mono tracking-wider">
                        {activeWorkspace.role === "ADMIN"
                          ? "ADMIN"
                          : activeWorkspace.role === "MANAGER"
                            ? "GERENTE"
                            : "VENDEDOR"}
                      </div>
                    </div>

                    <div className="h-px bg-line/35 my-1.5" />

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        router.push("/select-workspace");
                      }}
                      type="button"
                      className="w-full flex min-h-11 items-center gap-2 bubble px-2.5 py-2 text-sm text-on-chrome hover:bg-on-chrome/10 transition cursor-pointer text-left"
                    >
                      <Building className="h-4 w-4 text-highlight" />
                      <span>Trocar empresa</span>
                    </button>

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        router.push("/dashboard/settings");
                      }}
                      type="button"
                      className="w-full flex min-h-11 items-center gap-2 bubble px-2.5 py-2 text-sm text-on-chrome hover:bg-on-chrome/10 transition cursor-pointer text-left"
                    >
                      <Settings className="h-4 w-4 text-highlight" />
                      <span>Configurações</span>
                    </button>

                    <button
                      onClick={logout}
                      type="button"
                      className="w-full flex items-center gap-2 bubble px-2.5 py-2 text-sm text-danger hover:bg-danger/10 hover:text-danger transition cursor-pointer text-left"
                    >
                      <LogOut className="h-4 w-4 text-danger" />
                      <span>Sair da conta</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </header>

          <main
            className={`flex-1 bg-canvas ${isInbox ? "min-h-0 overflow-hidden pb-16 md:pb-0 max-md:[body:has([data-chat-open])_&]:pb-0" : "overflow-auto"}`}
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
        className="max-md:[body:has([data-chat-open])_&]:hidden fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center border-t border-on-chrome/30 bg-chrome px-3 pb-safe -[0_-4px_20px_rgba(0,0,0,0.5)] md:hidden"
      >
        <button
          type="button"
          aria-expanded={isMobileNavOpen}
          aria-controls="mobile-navigation-menu"
          onClick={() => setIsMobileNavOpen((open) => !open)}
          className="flex h-full w-full items-center justify-center gap-2 text-sm font-semibold text-on-chrome focus-visible:outline-2 focus-visible:outline-action"
        >
          <Menu className="h-5 w-5 text-highlight" />
          {isMobileNavOpen ? "Fechar menu" : "Todas as áreas"}
        </button>
      </nav>
      {isMobileNavOpen && (
        <>
          <button
            type="button"
            aria-label="Fechar menu de navegação"
            onClick={() => setIsMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-chrome/60 md:hidden"
          />
          <nav
            id="mobile-navigation-menu"
            aria-label="Todas as áreas do CRM"
            className="fixed bottom-16 left-0 right-0 z-50 max-h-[70vh] overflow-y-auto rounded-t-2xl border border-on-chrome/20 bg-chrome p-3 pb-safe text-on-chrome  md:hidden"
          >
            <ul className="space-y-1">
              {navigationItems.map((item) => {
                const isActive = item.href === activeNavigationHref;
                const IconComponent = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setIsMobileNavOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-12 items-center gap-3 bubble px-3 text-sm focus-visible:outline-2 focus-visible:outline-action ${isActive ? "bg-action font-semibold text-ink" : "text-on-chrome hover:bg-on-chrome/10"}`}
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
