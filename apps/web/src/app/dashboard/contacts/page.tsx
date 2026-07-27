"use client";

import { useAuth } from "@/context/auth-context";
import {
  Calendar,
  Globe,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  PlusCircle,
  Search,
} from "lucide-react";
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
    <div className="space-y-6 font-sans">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-orange">
            Workspace ativo
          </p>
          <h2 className="font-heading text-3xl font-bold tracking-tight text-brand-white">
            Contatos
          </h2>
          <p className="text-sm text-brand-white-muted">
            Busque por nome, telefone ou email dentro do workspace atual.
          </p>
        </div>

        <Link
          href="/dashboard/leads/new"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-orange to-amber-600 px-4 py-2.5 text-xs font-bold text-brand-white shadow hover:from-brand-orange-hover hover:to-amber-700 transition cursor-pointer font-heading tracking-wide"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Novo lead</span>
        </Link>
      </div>

      <div className="rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-6 shadow-xl relative overflow-hidden">
        <div className="absolute -top-10 -left-10 w-24 h-24 bg-brand-orange/5 rounded-full blur-2xl pointer-events-none" />

        <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSearchSubmit}>
          <div className="flex-1 relative">
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Buscar por nome, telefone ou email"
              className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 pl-10 pr-3 text-sm text-brand-white outline-none focus:border-brand-orange placeholder-brand-purple-muted transition-colors"
            />
            <Search className="h-4 w-4 text-brand-purple-muted absolute left-3.5 top-3" />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-border-brand bg-brand-purple/40 px-5 py-2 text-xs font-bold text-brand-white transition hover:bg-brand-purple-light/40 cursor-pointer"
          >
            Buscar
          </button>
        </form>

        <div className="mt-4 text-xs text-brand-white-muted font-medium">
          Workspace ativo:{" "}
          <span className="font-heading font-bold text-brand-white ml-1">
            {activeWorkspace?.name || "Carregando..."}
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md shadow-xl">
        {error ? (
          <div className="border-b border-red-500/20 bg-red-500/5 px-5 py-4 text-sm text-red-400">
            {error}
          </div>
        ) : null}

        {isLoading ? (
          <div className="px-5 py-16 text-center text-xs text-brand-white-muted font-medium flex items-center justify-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-brand-orange" />
            <span>Carregando contatos comercial...</span>
          </div>
        ) : contacts.length === 0 ? (
          <div className="px-5 py-16 text-center text-sm text-brand-white-muted italic">
            Nenhum contato encontrado para este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border-brand/40 text-sm">
              <thead className="bg-brand-purple-dark/60 text-left text-xs uppercase tracking-wider text-brand-purple-muted font-bold">
                <tr>
                  <th className="px-5 py-4.5">Nome</th>
                  <th className="px-5 py-4.5">Telefone</th>
                  <th className="px-5 py-4.5">Email</th>
                  <th className="px-5 py-4.5">Origem</th>
                  <th className="px-5 py-4.5">Última origem</th>
                  <th className="px-5 py-4.5">Criado em</th>
                  <th className="px-5 py-4.5">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-brand/30">
                {contacts.map((contact) => (
                  <tr key={contact.id} className="hover:bg-brand-purple/35 transition-colors">
                    <td className="px-5 py-4 font-heading font-bold text-brand-white">
                      {contact.name}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-brand-white-muted">
                      {contact.phoneE164}
                    </td>
                    <td className="px-5 py-4 text-brand-white-muted text-xs">
                      {contact.email || "-"}
                    </td>
                    <td className="px-5 py-4 text-brand-white-muted text-xs">
                      {contact.originalSource || "-"}
                    </td>
                    <td className="px-5 py-4 text-brand-white-muted text-xs">
                      {contact.lastSource || "-"}
                    </td>
                    <td className="px-5 py-4 text-brand-white-muted text-xs">
                      {new Date(contact.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-5 py-4 relative">
                      <div className="flex items-center gap-4">
                        <Link
                          href={`/dashboard/contacts/${contact.id}`}
                          className="text-brand-orange hover:text-brand-orange-hover hover:underline font-bold text-xs transition"
                        >
                          Ver Detalhe
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleStartChat(contact.id, contact.phoneE164)}
                          disabled={chatLoadingId !== null}
                          className="text-emerald-400 hover:text-emerald-300 font-semibold transition flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0 text-xs"
                        >
                          {chatLoadingId === contact.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <MessageSquare className="h-3.5 w-3.5" />
                              <span>Conversar</span>
                            </>
                          )}
                        </button>
                      </div>
                      {chatFeedback?.id === contact.id && (
                        <div className="absolute mt-1.5 text-[11px] font-medium text-brand-yellow bg-brand-purple-dark border border-border-brand/40 rounded-lg px-2.5 py-1.5 z-10 shadow-lg right-5">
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

      <div className="flex flex-col gap-3 rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md px-5 py-4.5 text-xs text-brand-white-muted font-medium shadow-xl sm:flex-row sm:items-center sm:justify-between">
        <div>
          Página <span className="font-heading font-bold text-brand-white">{page}</span> de{" "}
          <span className="font-heading font-bold text-brand-white">{totalPages}</span> | Total:{" "}
          <span className="font-heading font-bold text-brand-white">{total}</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="rounded-xl border border-border-brand bg-brand-purple/40 px-4 py-2 hover:bg-brand-purple-light/40 disabled:opacity-30 disabled:hover:bg-brand-purple/40 text-brand-white font-semibold transition cursor-pointer"
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-xl border border-border-brand bg-brand-purple/40 px-4 py-2 hover:bg-brand-purple-light/40 disabled:opacity-30 disabled:hover:bg-brand-purple/40 text-brand-white font-semibold transition cursor-pointer"
          >
            Próxima
          </button>
        </div>
      </div>
    </div>
  );
}
