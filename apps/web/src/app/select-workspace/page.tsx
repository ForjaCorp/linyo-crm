"use client";

import { LinyoBrand } from "@/components/LinyoBrand";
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
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink font-sans">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-ink mx-auto mb-4" />
          <p className="text-ink font-medium">Carregando suas empresas...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-canvas flex items-center justify-center p-6 relative overflow-hidden font-sans">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-2">
          <div className="relative inline-block mb-3">
            <LinyoBrand />
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-2 text-sm text-ink font-medium tracking-wide">
            <span>by</span>
            <img
              src="/forja-assets/forjacorp-logo.svg"
              alt="Forja Corp Logo"
              className="h-4.5 w-auto opacity-95"
            />
          </div>
        </div>

        <div className="grid gap-8 bubble border border-line bg-surface/20  p-8  md:grid-cols-2 lg:p-10">
          {/* Left Side: Select Workspace */}
          <div className="flex flex-col justify-between border-b border-line pb-8 md:border-b-0 md:border-r md:pb-0 md:pr-8">
            <div>
              <h2 className="font-heading mb-2 text-2xl font-bold text-ink tracking-tight flex items-center gap-2">
                <Building2 className="h-5.5 w-5.5 text-ink" />
                <span>Suas Empresas</span>
              </h2>
              <p className="mb-6 text-sm text-ink leading-relaxed">
                Escolha uma empresa para continuar.
              </p>

              {workspaces.length === 0 ? (
                <div className="bubble border border-dashed border-line/40 bg-surface/30 py-8 text-center px-4">
                  <p className="text-sm text-ink font-medium">Nenhuma empresa encontrada</p>
                  <p className="mt-1.5 text-sm text-ink-soft leading-relaxed">
                    Crie sua primeira empresa ao lado para começar.
                  </p>
                </div>
              ) : (
                <div className="max-h-[300px] space-y-3 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-chrome/60">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => handleSelect(ws.id)}
                      type="button"
                      className="group flex w-full items-center justify-between bubble border border-line/45 bg-surface/65 px-4.5 py-4 text-left transition-all hover:border-action/50 hover:bg-surface/35 cursor-pointer  hover:"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="flex h-9 w-9 items-center justify-center bubble bg-canvas border border-line/40 group-hover:border-action/40 transition-all text-ink group-hover:text-ink shrink-0">
                          <Briefcase className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-ink leading-snug group-hover:text-ink transition-colors truncate font-heading">
                            {ws.name}
                          </div>
                          <div className="text-sm text-ink font-mono truncate mt-0.5">
                            app.linyo.forjacorp.com/{ws.slug}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="bubble bg-surface/80 px-2 py-0.5 font-mono text-sm font-bold text-ink border border-line/55 capitalize">
                          {ws.role === "ADMIN"
                            ? "Admin"
                            : ws.role === "MANAGER"
                              ? "Gerente"
                              : ws.role === "SELLER"
                                ? "Vendedor"
                                : ws.role}
                        </span>
                        <ArrowRight className="h-4 w-4 text-ink group-hover:text-ink group-hover:translate-x-0.5 transition-all opacity-0 group-hover:opacity-100" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-line/40 pt-4 gap-4">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-6 w-6 rounded-full bg-canvas border border-line/45 flex items-center justify-center text-ink shrink-0">
                  <User className="h-3.5 w-3.5" />
                </div>
                <span className="font-mono text-sm text-ink truncate font-medium">
                  {user.email}
                </span>
              </div>
              <button
                onClick={logout}
                type="button"
                className="text-sm font-bold text-danger hover:text-danger transition-colors cursor-pointer flex items-center gap-1.5 font-heading uppercase tracking-wider shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sair</span>
              </button>
            </div>
          </div>

          {/* Right Side: Create Workspace */}
          <div className="flex flex-col justify-center">
            <h2 className="font-heading mb-2 text-2xl font-bold text-ink tracking-tight flex items-center gap-2">
              <PlusCircle className="h-5.5 w-5.5 text-ink" />
              <span>Cadastrar Empresa</span>
            </h2>
            <p className="mb-6 text-sm text-ink leading-relaxed">
              Crie uma nova empresa para gerenciar seus contatos e vendas.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="bubble border border-danger/50 bg-danger/10 p-3.5 text-sm text-danger ">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="ws-name"
                  className="mb-1.5 block text-sm font-semibold uppercase tracking-wider text-ink"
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
                  className="h-11 w-full bubble border border-line bg-surface/65 px-4 text-ink placeholder-ink-soft/50 focus:border-action focus:outline-none focus:ring-1 focus:ring-action transition-all text-sm font-medium"
                />
              </div>

              <div>
                <label
                  htmlFor="ws-slug"
                  className="mb-1.5 block text-sm font-semibold uppercase tracking-wider text-ink"
                >
                  Identificador da empresa
                  <span
                    className="ml-1.5 inline-block normal-case tracking-normal font-normal text-ink-soft"
                    title="O identificador é usado no endereço da sua empresa dentro do Linyo. Ele aparece na URL e não pode ser alterado depois."
                  >
                    (?)
                  </span>
                </label>
                <div className="flex bubble  overflow-hidden">
                  <span className="inline-flex items-center border border-r-0 border-line bg-surface/40 px-3.5 text-sm text-ink font-medium">
                    app.linyo.forjacorp.com/
                  </span>
                  <input
                    id="ws-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                    placeholder="minha-empresa"
                    className="h-11 min-w-0 w-full flex-1 border border-line bg-surface/65 px-4 text-ink placeholder-ink-soft/50 focus:border-action focus:outline-none focus:ring-1 focus:ring-action transition-all text-sm font-medium rounded-r-xl"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating || !name.trim() || !slug.trim()}
                className="flex w-full justify-center items-center gap-2 bubble    px-4 py-3 text-sm font-semibold text-ink hover: hover: focus:outline-none focus:ring-2 focus:ring-action disabled:opacity-50 transition-all   hover: cursor-pointer font-heading tracking-wide"
              >
                {creating ? (
                  <Loader2 className="h-5 w-5 animate-spin text-ink" />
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
