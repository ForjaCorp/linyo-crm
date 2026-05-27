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
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Carregando seus workspaces...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <div className="grid gap-8 rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm md:grid-cols-2 lg:p-8">
          {/* Left Side: Select Workspace */}
          <div className="flex flex-col justify-between border-b border-slate-800 pb-8 md:border-b-0 md:border-r md:pb-0 md:pr-8">
            <div>
              <h2 className="mb-2 text-2xl font-bold text-white">Seus Workspaces</h2>
              <p className="mb-6 text-sm text-slate-400">
                Selecione um espaço de trabalho ativo para acessar o CRM.
              </p>

              {workspaces.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/30 py-8 text-center">
                  <p className="text-sm text-slate-500">Nenhum workspace encontrado.</p>
                  <p className="mt-1 text-xs text-slate-600">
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
                      className="group flex w-full items-center justify-between rounded-md border border-slate-800 bg-slate-900 px-4 py-4 text-left transition hover:border-slate-700 hover:bg-slate-800/70"
                    >
                      <div>
                        <div className="font-semibold text-white transition group-hover:text-indigo-400">
                          {ws.name}
                        </div>
                        <div className="text-xs text-slate-500">linyo.crm/{ws.slug}</div>
                      </div>
                      <span className="rounded bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-400 border border-slate-800">
                        {ws.role}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-slate-800 pt-4">
              <span className="font-mono text-xs text-slate-500">{user.email}</span>
              <button
                onClick={logout}
                type="button"
                className="text-xs font-semibold text-red-400 transition hover:text-red-300"
              >
                Sair da Conta
              </button>
            </div>
          </div>

          {/* Right Side: Create Workspace */}
          <div className="flex flex-col justify-center">
            <h2 className="mb-2 text-2xl font-bold text-white">Criar Workspace</h2>
            <p className="mb-6 text-sm text-slate-400">
              Crie um novo espaço de trabalho para a sua equipe.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="rounded-md border border-red-800 bg-red-900/50 p-3 text-sm text-red-200">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="ws-name" className="mb-1 block text-sm font-medium text-slate-300">
                  Nome da Empresa / Equipe
                </label>
                <input
                  id="ws-name"
                  type="text"
                  required
                  value={name}
                  onChange={handleNameChange}
                  placeholder="Ex: Minha Empresa"
                  className="h-11 w-full rounded-md border border-slate-700 bg-slate-900 px-3 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="ws-slug" className="mb-1 block text-sm font-medium text-slate-300">
                  Endereço Slug (URL)
                </label>
                <div className="flex rounded-md shadow-sm">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-slate-700 bg-slate-800 px-3 text-sm text-slate-500">
                    linyo.crm/
                  </span>
                  <input
                    id="ws-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                    placeholder="minha-empresa"
                    className="h-11 min-w-0 w-full flex-1 rounded-r-md border border-slate-700 bg-slate-900 px-3 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating || !name.trim() || !slug.trim()}
                className="flex w-full justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
              >
                {creating ? (
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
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
