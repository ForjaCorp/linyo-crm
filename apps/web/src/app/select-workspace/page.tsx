"use client";

import { useAuth } from "@/context/auth-context";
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
          : "Erro ao criar workspace. Talvez o slug já esteja em uso.";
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
          <div className="w-8 h-8 border-4 border-brand-orange border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-brand-white-muted font-medium">Carregando seus workspaces...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-purple-dark flex items-center justify-center p-6 relative overflow-hidden font-sans">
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
        <div className="flex items-center justify-center gap-3 mb-2">
          <img src="/forja-assets/forjacorp-logo.svg" alt="Forja Logo" className="h-8 w-8" />
          <div className="flex flex-col">
            <span className="font-heading text-xl font-bold tracking-tight text-brand-white leading-none">
              Linyo CRM
            </span>
            <span className="text-[9px] uppercase tracking-widest text-brand-orange font-bold mt-0.5">
              by Forja Corp
            </span>
          </div>
        </div>

        <div className="grid gap-8 rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-xl p-8 shadow-2xl md:grid-cols-2 lg:p-10">
          {/* Left Side: Select Workspace */}
          <div className="flex flex-col justify-between border-b border-border-brand pb-8 md:border-b-0 md:border-r md:pb-0 md:pr-8">
            <div>
              <h2 className="font-heading mb-2 text-2xl font-bold text-brand-white tracking-tight">
                Seus Workspaces
              </h2>
              <p className="mb-6 text-sm text-brand-white-muted">
                Selecione um espaço de trabalho ativo para acessar o CRM.
              </p>

              {workspaces.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-brand bg-brand-purple-dark/30 py-8 text-center">
                  <p className="text-sm text-brand-white-muted">Nenhum workspace encontrado.</p>
                  <p className="mt-1.5 text-xs text-brand-purple-muted">
                    Crie um workspace ao lado para começar.
                  </p>
                </div>
              ) : (
                <div className="max-h-[300px] space-y-3 overflow-y-auto pr-1">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => handleSelect(ws.id)}
                      type="button"
                      className="group flex w-full items-center justify-between rounded-xl border border-border-brand bg-brand-purple-dark/65 px-4 py-4 text-left transition hover:border-brand-orange/40 hover:bg-brand-purple-light/20 cursor-pointer"
                    >
                      <div>
                        <div className="font-semibold text-brand-white transition group-hover:text-brand-orange">
                          {ws.name}
                        </div>
                        <div className="text-xs text-brand-white-muted">linyo.crm/{ws.slug}</div>
                      </div>
                      <span className="rounded-lg bg-brand-purple-dark px-2.5 py-1 font-mono text-xs text-brand-orange border border-border-brand">
                        {ws.role}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-border-brand pt-4">
              <span className="font-mono text-xs text-brand-white-muted">{user.email}</span>
              <button
                onClick={logout}
                type="button"
                className="text-xs font-semibold text-red-400 transition hover:text-red-300 cursor-pointer"
              >
                Sair da Conta
              </button>
            </div>
          </div>

          {/* Right Side: Create Workspace */}
          <div className="flex flex-col justify-center">
            <h2 className="font-heading mb-2 text-2xl font-bold text-brand-white tracking-tight">
              Criar Workspace
            </h2>
            <p className="mb-6 text-sm text-brand-white-muted">
              Crie um novo espaço de trabalho para a sua equipe.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-red-900/50 bg-red-950/45 p-3 text-sm text-red-200 backdrop-blur-sm">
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
                  className="h-11 w-full rounded-xl border border-border-brand bg-brand-purple-dark/65 px-4 text-brand-white placeholder-brand-purple-muted/50 focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange transition-all text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="ws-slug"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-brand-white-muted"
                >
                  Endereço Slug (URL)
                </label>
                <div className="flex rounded-xl shadow-sm overflow-hidden">
                  <span className="inline-flex items-center border border-r-0 border-border-brand bg-brand-purple/40 px-3.5 text-sm text-brand-white-muted">
                    linyo.crm/
                  </span>
                  <input
                    id="ws-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                    placeholder="minha-empresa"
                    className="h-11 min-w-0 w-full flex-1 border border-border-brand bg-brand-purple-dark/65 px-4 text-brand-white placeholder-brand-purple-muted/50 focus:border-brand-orange focus:outline-none focus:ring-1 focus:ring-brand-orange transition-all text-sm rounded-r-xl"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating || !name.trim() || !slug.trim()}
                className="flex w-full justify-center rounded-xl bg-gradient-to-r from-brand-orange to-amber-600 px-4 py-3 text-sm font-semibold text-brand-white hover:from-brand-orange-hover hover:to-amber-700 focus:outline-none focus:ring-2 focus:ring-brand-orange disabled:opacity-50 transition-all shadow-lg shadow-brand-orange/10 hover:shadow-brand-orange/20 cursor-pointer font-heading tracking-wide"
              >
                {creating ? (
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-white border-t-transparent" />
                ) : (
                  "Criar e Acessar"
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
