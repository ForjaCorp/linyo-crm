"use client";

import { useAuth } from "@/context/auth-context";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Link as LinkIcon,
  Loader2,
  LogOut,
  PlusCircle,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SelectWorkspacePage() {
  const { user, workspaces, activeWorkspace, isLoading, selectWorkspace, createWorkspace, logout } =
    useAuth();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // Route protection
  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  // Auto-slugify name
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    // Simple slug generator: lowercase, replacing spaces/special characters with hyphens
    const generatedSlug = val
      .toLowerCase()
      .normalize("NFD")
      // biome-ignore lint/suspicious/noMisleadingCharacterClass: accent combining characters regex is correct here
      .replace(/[\u0300-\u036f]/g, "") // remove accents
      .replace(/[^a-z0-9\s-]/g, "") // remove special chars
      .trim()
      .replace(/\s+/g, "-"); // spaces to dashes
    setSlug(generatedSlug);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;

    setCreating(true);
    setError(null);

    try {
      await createWorkspace(name.trim(), slug.trim());
      router.push("/dashboard");
    } catch (err) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : "Erro ao criar empresa. Esse identificador já está em uso, tente outro.";
      setError(errorMsg);
    } finally {
      setCreating(false);
    }
  };

  const handleSelect = (workspaceId: string) => {
    selectWorkspace(workspaceId);
    router.push("/dashboard");
  };

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-purple-dark text-brand-white font-sans">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-orange mx-auto mb-4" />
          <p className="text-brand-white-muted font-medium">Carregando suas empresas...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-brand-purple-dark flex items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Background radial glow */}
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-brand-purple/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-brand-orange/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Brand code brackets backdrop */}
      <img
        src="/forja-assets/brackets-gradient.svg"
        alt="Tech backdrop"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[950px] opacity-10 pointer-events-none select-none"
      />

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-2">
          <div className="relative inline-block mb-3">
            <h1 className="font-heading text-4xl font-bold text-brand-white tracking-tight leading-none">
              Linyo CRM
            </h1>
            <img
              src="/forja-assets/star-purple.svg"
              alt="Star Decor"
              className="absolute -top-3.5 -right-3.5 h-4 w-4 animate-pulse"
            />
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-2 text-xs text-brand-white-muted font-medium tracking-wide">
            <span>by</span>
            <img
              src="/forja-assets/forjacorp-logo.svg"
              alt="Forja Corp Logo"
              className="h-4.5 w-auto opacity-95"
            />
          </div>
        </div>

        <div className="grid gap-8 rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-xl p-8 shadow-2xl md:grid-cols-2 lg:p-10">
          {/* Left Side: Select Workspace */}
          <div className="flex flex-col justify-between border-b border-border-brand pb-8 md:border-b-0 md:border-r md:pb-0 md:pr-8">
            <div>
              <h2 className="font-heading mb-2 text-2xl font-bold text-brand-white tracking-tight flex items-center gap-2">
                <Building2 className="h-5.5 w-5.5 text-brand-orange" />
                <span>Suas Empresas</span>
              </h2>
              <p className="mb-6 text-sm text-brand-white-muted leading-relaxed">
                Escolha uma empresa para continuar.
              </p>

              {workspaces.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-brand/40 bg-brand-purple-dark/30 py-8 text-center px-4">
                  <p className="text-sm text-brand-white-muted font-medium">
                    Nenhuma empresa encontrada
                  </p>
                  <p className="mt-1.5 text-xs text-brand-purple-muted leading-relaxed">
                    Crie sua primeira empresa ao lado para começar.
                  </p>
                </div>
              ) : (
                <div className="max-h-[300px] space-y-3 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-brand-purple/60">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => handleSelect(ws.id)}
                      type="button"
                      className="group flex w-full items-center justify-between rounded-xl border border-border-brand/45 bg-brand-purple-dark/65 px-4.5 py-4 text-left transition-all hover:border-brand-orange/50 hover:bg-brand-purple/35 cursor-pointer shadow-sm hover:shadow-brand-orange/5"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-purple-dark border border-border-brand/40 group-hover:border-brand-orange/40 transition-all text-brand-white-muted group-hover:text-brand-orange shrink-0">
                          <Briefcase className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-brand-white leading-snug group-hover:text-brand-orange transition-colors truncate font-heading">
                            {ws.name}
                          </div>
                          <div className="text-xs text-brand-white-muted font-mono truncate mt-0.5">
                            app.linyo.forjacorp.com/{ws.slug}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-lg bg-brand-purple-dark/80 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-orange border border-border-brand/55 capitalize">
                          {ws.role === "ADMIN"
                            ? "Admin"
                            : ws.role === "MANAGER"
                              ? "Gerente"
                              : ws.role === "SELLER"
                                ? "Vendedor"
                                : ws.role}
                        </span>
                        <ArrowRight className="h-4 w-4 text-brand-white-muted group-hover:text-brand-orange group-hover:translate-x-0.5 transition-all opacity-0 group-hover:opacity-100" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-border-brand/40 pt-4 gap-4">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-6 w-6 rounded-full bg-brand-purple-dark border border-border-brand/45 flex items-center justify-center text-brand-white-muted shrink-0">
                  <User className="h-3.5 w-3.5" />
                </div>
                <span className="font-mono text-xs text-brand-white-muted truncate font-medium">
                  {user.email}
                </span>
              </div>
              <button
                onClick={logout}
                type="button"
                className="text-xs font-bold text-red-400 hover:text-red-300 transition-colors cursor-pointer flex items-center gap-1.5 font-heading uppercase tracking-wider shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sair</span>
              </button>
            </div>
          </div>

          {/* Right Side: Create Workspace */}
          <div className="flex flex-col justify-center">
            <h2 className="font-heading mb-2 text-2xl font-bold text-brand-white tracking-tight flex items-center gap-2">
              <PlusCircle className="h-5.5 w-5.5 text-brand-orange" />
              <span>Cadastrar Empresa</span>
            </h2>
            <p className="mb-6 text-sm text-brand-white-muted leading-relaxed">
              Crie uma nova empresa para gerenciar seus contatos e vendas.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-red-900/50 bg-red-950/45 p-3.5 text-sm text-red-200 backdrop-blur-sm">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="ws-name"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-brand-white-muted"
                >
                  Nome da Empresa / Equipe
                </label>
                <input
                  id="ws-name"
                  type="text"
                  required
                  value={name}
                  onChange={handleNameChange}
                  placeholder="Ex: Minha Empresa"
                  className="h-11 w-full rounded-xl border border-border-brand bg-brand-purple-dark/65 px-4 text-brand-white placeholder-brand-purple-muted/50 focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange transition-all text-sm font-medium"
                />
              </div>

              <div>
                <label
                  htmlFor="ws-slug"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-brand-white-muted"
                >
                  Identificador da empresa
                  <span
                    className="ml-1.5 inline-block normal-case tracking-normal font-normal text-brand-purple-muted"
                    title="O identificador é usado no endereço da sua empresa dentro do Linyo. Ele aparece na URL e não pode ser alterado depois."
                  >
                    (?)
                  </span>
                </label>
                <div className="flex rounded-xl shadow-sm overflow-hidden">
                  <span className="inline-flex items-center border border-r-0 border-border-brand bg-brand-purple/40 px-3.5 text-sm text-brand-white-muted font-medium">
                    app.linyo.forjacorp.com/
                  </span>
                  <input
                    id="ws-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                    placeholder="minha-empresa"
                    className="h-11 min-w-0 w-full flex-1 border border-border-brand bg-brand-purple-dark/65 px-4 text-brand-white placeholder-brand-purple-muted/50 focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange transition-all text-sm font-medium rounded-r-xl"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating || !name.trim() || !slug.trim()}
                className="flex w-full justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-brand-orange to-amber-600 px-4 py-3 text-sm font-semibold text-brand-white hover:from-brand-orange-hover hover:to-amber-700 focus:outline-none focus:ring-2 focus:ring-brand-orange disabled:opacity-50 transition-all shadow-lg shadow-brand-orange/10 hover:shadow-brand-orange/20 cursor-pointer font-heading tracking-wide"
              >
                {creating ? (
                  <Loader2 className="h-5 w-5 animate-spin text-brand-white" />
                ) : (
                  <>
                    <PlusCircle className="h-4 w-4" />
                    <span>Criar e Acessar</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
