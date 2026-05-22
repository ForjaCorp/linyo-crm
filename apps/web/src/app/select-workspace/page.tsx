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
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-8 bg-slate-900 border border-slate-800 rounded-lg p-8 shadow-2xl">
        {/* Left Side: Select Workspace */}
        <div className="flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-800 pb-8 md:pb-0 md:pr-8">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Seus Workspaces</h2>
            <p className="text-sm text-slate-400 mb-6">
              Selecione um espaço de trabalho ativo para acessar o CRM.
            </p>

            {workspaces.length === 0 ? (
              <div className="text-center py-8 rounded-lg border border-dashed border-slate-800 bg-slate-900/50">
                <p className="text-sm text-slate-500">Nenhum workspace encontrado.</p>
                <p className="text-xs text-slate-600 mt-1">
                  Crie um workspace ao lado para começar.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    onClick={() => handleSelect(ws.id)}
                    type="button"
                    className="w-full text-left p-4 rounded-md border border-slate-800 bg-slate-850 hover:bg-slate-800 hover:border-slate-700 transition flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-semibold text-white group-hover:text-indigo-400 transition">
                        {ws.name}
                      </div>
                      <div className="text-xs text-slate-500">linyo.crm/{ws.slug}</div>
                    </div>
                    <span className="text-xs px-2.5 py-1 rounded bg-slate-900 text-slate-400 border border-slate-800 font-mono">
                      {ws.role}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 pt-4 border-t border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-mono">{user.email}</span>
            <button
              onClick={logout}
              type="button"
              className="text-xs font-semibold text-red-400 hover:text-red-300 transition"
            >
              Sair da Conta
            </button>
          </div>
        </div>

        {/* Right Side: Create Workspace */}
        <div className="flex flex-col justify-center">
          <h2 className="text-2xl font-bold text-white mb-2">Criar Workspace</h2>
          <p className="text-sm text-slate-400 mb-6">
            Crie um novo espaço de trabalho para a sua equipe.
          </p>

          <form onSubmit={handleCreate} className="space-y-4">
            {error && (
              <div className="rounded-md bg-red-900/50 border border-red-800 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="ws-name" className="block text-sm font-medium text-slate-300 mb-1">
                Nome da Empresa / Equipe
              </label>
              <input
                id="ws-name"
                type="text"
                required
                value={name}
                onChange={handleNameChange}
                placeholder="Ex: Minha Empresa"
                className="w-full rounded-md border border-slate-700 bg-slate-850 px-3 py-2 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="ws-slug" className="block text-sm font-medium text-slate-300 mb-1">
                Endereço Slug (URL)
              </label>
              <div className="flex rounded-md shadow-sm">
                <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-slate-700 bg-slate-800 text-slate-500 text-sm">
                  linyo.crm/
                </span>
                <input
                  id="ws-slug"
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                  placeholder="minha-empresa"
                  className="flex-1 min-w-0 w-full rounded-r-md border border-slate-700 bg-slate-850 px-3 py-2 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creating || !name.trim() || !slug.trim()}
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {creating ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                "Criar e Acessar"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
