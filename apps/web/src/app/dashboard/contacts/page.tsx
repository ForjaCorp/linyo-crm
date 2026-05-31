"use client";

import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface ContactListItem {
  id: string;
  name: string;
  phoneE164: string;
  email: string | null;
  originalSource: string | null;
  lastSource: string | null;
  createdAt: string;
}

interface ContactsResponse {
  items: ContactListItem[];
  total: number;
  page: number;
  pageSize: number;
}

interface ApiErrorResponse {
  message?: string | string[];
}

const DEFAULT_PAGE_SIZE = 10;

export default function ContactsPage() {
  const { activeWorkspace, apiFetch } = useAuth();
  const router = useRouter();

  const [contacts, setContacts] = useState<ContactListItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(DEFAULT_PAGE_SIZE);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [chatLoadingId, setChatLoadingId] = useState<string | null>(null);
  const [chatFeedback, setChatFeedback] = useState<{ id: string; text: string } | null>(null);

  const handleStartChat = async (contactId: string, phone: string) => {
    if (!phone) {
      setChatFeedback({ id: contactId, text: "Contato sem telefone cadastrado!" });
      setTimeout(() => setChatFeedback(null), 3000);
      return;
    }

    setChatLoadingId(contactId);
    setChatFeedback(null);

    try {
      const res = await apiFetch(`/v1/conversations?contactId=${contactId}&pageSize=1`);
      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          router.push(`/dashboard/inbox?conversationId=${data.items[0].id}`);
        } else {
          router.push(`/dashboard/inbox?contactId=${contactId}&mode=start`);
        }
      } else {
        router.push(`/dashboard/inbox?contactId=${contactId}&mode=start`);
      }
    } catch {
      router.push(`/dashboard/inbox?contactId=${contactId}&mode=start`);
    } finally {
      setChatLoadingId(null);
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    async function loadContacts() {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });

        if (search.trim()) {
          params.set("search", search.trim());
        }

        const response = await apiFetch(`/v1/contacts?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as ContactsResponse | ApiErrorResponse;

        if (!response.ok) {
          const message =
            typeof data === "object" && data !== null && "message" in data
              ? Array.isArray(data.message)
                ? data.message.join(", ")
                : data.message
              : undefined;
          throw new Error(message || "Não foi possível carregar os contatos.");
        }

        setContacts((data as ContactsResponse).items);
        setTotal((data as ContactsResponse).total);
      } catch (loadError) {
        if (controller.signal.aborted) {
          return;
        }

        setError(loadError instanceof Error ? loadError.message : "Erro ao carregar contatos.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadContacts();

    return () => {
      controller.abort();
    };
  }, [apiFetch, page, pageSize, search]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
            Workspace ativo
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-white">Contatos</h2>
          <p className="text-sm text-slate-400">
            Busque por nome, telefone ou email dentro do workspace atual.
          </p>
        </div>

        <Link
          href="/dashboard/leads/new"
          className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Novo lead
        </Link>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm">
        <form className="flex flex-col gap-3 md:flex-row" onSubmit={handleSearchSubmit}>
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Buscar por nome, telefone ou email"
            className="h-10 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="rounded-md border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-slate-700"
          >
            Buscar
          </button>
        </form>

        <div className="mt-4 text-sm text-slate-500">
          Workspace: <span className="font-mono">{activeWorkspace?.id}</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 shadow-sm">
        {error ? (
          <div className="border-b border-red-900/40 bg-red-950/30 px-5 py-4 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        {isLoading ? (
          <div className="px-5 py-12 text-center text-sm text-slate-400">
            Carregando contatos...
          </div>
        ) : contacts.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-slate-400">
            Nenhum contato encontrado para este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-800 text-sm">
              <thead className="bg-slate-950/60 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nome</th>
                  <th className="px-4 py-3">Telefone</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3">Última origem</th>
                  <th className="px-4 py-3">Criado em</th>
                  <th className="px-4 py-3">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {contacts.map((contact) => (
                  <tr key={contact.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-white">{contact.name}</td>
                    <td className="px-4 py-3 font-mono text-sm text-slate-300">
                      {contact.phoneE164}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{contact.email || "-"}</td>
                    <td className="px-4 py-3 text-slate-300">{contact.originalSource || "-"}</td>
                    <td className="px-4 py-3 text-slate-300">{contact.lastSource || "-"}</td>
                    <td className="px-4 py-3 text-slate-400">
                      {new Date(contact.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-4 py-3 relative">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/dashboard/contacts/${contact.id}`}
                          className="text-indigo-300 hover:text-indigo-200 underline"
                        >
                          Detalhe
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleStartChat(contact.id, contact.phoneE164)}
                          disabled={chatLoadingId !== null}
                          className="text-emerald-400 hover:text-emerald-300 font-semibold transition flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0"
                        >
                          {chatLoadingId === contact.id ? (
                            <span className="h-3 w-3 animate-spin rounded-full border border-emerald-400 border-t-transparent" />
                          ) : (
                            <span>💬 Conversar</span>
                          )}
                        </button>
                      </div>
                      {chatFeedback?.id === contact.id && (
                        <div className="absolute mt-1 text-[11px] font-medium text-amber-400 bg-slate-950 border border-slate-800 rounded px-2 py-1 z-10 shadow-lg right-4">
                          {chatFeedback.text}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-5 py-4 text-sm text-slate-300 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          Página <span className="font-semibold text-white">{page}</span> de{" "}
          <span className="font-semibold text-white">{totalPages}</span> | Total:{" "}
          <span className="font-semibold text-white">{total}</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="rounded-md border border-slate-700 px-3 py-2 disabled:opacity-40"
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-md border border-slate-700 px-3 py-2 disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      </div>
    </div>
  );
}
