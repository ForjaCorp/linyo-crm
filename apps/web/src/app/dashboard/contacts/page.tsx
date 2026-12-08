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
  phoneE164: string | null;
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

  const handleStartChat = async (contactId: string, phone: string | null) => {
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
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-ink">
            {activeWorkspace?.name}
          </p>
          <h2 className="font-heading text-3xl font-bold tracking-tight text-ink">Contatos</h2>
          <p className="text-sm text-ink">Busque por nome, telefone ou e-mail.</p>
        </div>

        <Link
          href="/dashboard/leads/new"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 bubble bg-action px-4 py-2.5 text-sm font-bold text-ink hover:bg-action-hover transition cursor-pointer font-heading tracking-wide"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Novo lead</span>
        </Link>
      </div>

      <div className="bubble border border-line bg-surface p-6 relative overflow-hidden">
        <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSearchSubmit}>
          <div className="flex-1 relative">
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Buscar por nome, telefone ou email"
              className="h-10 w-full bubble border border-line bg-surface/80 pl-10 pr-3 text-sm text-ink outline-none focus:border-action placeholder-ink-soft transition-colors"
            />
            <Search className="h-4 w-4 text-ink-soft absolute left-3.5 top-3" />
          </div>
          <button
            type="submit"
            className="bubble border border-line bg-surface/40 px-5 py-2 text-sm font-bold text-ink transition hover:bg-line/40 cursor-pointer"
          >
            Buscar
          </button>
        </form>

        <div className="mt-4 text-sm text-ink font-medium">
          Empresa:{" "}
          <span className="font-heading font-bold text-ink ml-1">
            {activeWorkspace?.name || "Carregando..."}
          </span>
        </div>
      </div>

      <div className="overflow-hidden bubble border border-line bg-surface  ">
        {error ? (
          <div className="border-b border-danger/20 bg-danger/5 px-5 py-4 text-sm text-danger">
            {error}
          </div>
        ) : null}

        {isLoading ? (
          <div className="px-5 py-16 text-center text-sm text-ink font-medium flex items-center justify-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-ink" />
            <span>Carregando contatos...</span>
          </div>
        ) : contacts.length === 0 ? (
          <div className="px-5 py-16 text-center text-sm text-ink italic">
            Nenhum contato encontrado para este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line/40 text-sm">
              <thead className="bg-surface/60 text-left text-sm uppercase tracking-wider text-ink-soft font-bold">
                <tr>
                  <th className="px-5 py-4.5">Nome</th>
                  <th className="px-5 py-4.5">Telefone</th>
                  <th className="hidden px-5 py-4.5 md:table-cell">E-mail</th>
                  <th className="hidden px-5 py-4.5 md:table-cell">Origem</th>
                  <th className="hidden px-5 py-4.5 md:table-cell">Última origem</th>
                  <th className="hidden px-5 py-4.5 md:table-cell">Criado em</th>
                  <th className="px-5 py-4.5">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/30">
                {contacts.map((contact) => (
                  <tr key={contact.id} className="hover:bg-surface/35 transition-colors">
                    <td className="px-3 py-4 font-heading font-bold text-ink sm:px-5">
                      {contact.name}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 font-mono text-sm text-ink sm:px-5">
                      {contact.phoneE164 || "Número oculto"}
                    </td>
                    <td className="hidden px-5 py-4 text-ink text-sm md:table-cell">
                      {contact.email || "-"}
                    </td>
                    <td className="hidden px-5 py-4 text-ink text-sm md:table-cell">
                      {contact.originalSource || "-"}
                    </td>
                    <td className="hidden px-5 py-4 text-ink text-sm md:table-cell">
                      {contact.lastSource || "-"}
                    </td>
                    <td className="hidden px-5 py-4 text-ink text-sm md:table-cell">
                      {new Date(contact.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-3 py-4 relative sm:px-5">
                      <div className="flex items-center gap-4">
                        <Link
                          href={`/dashboard/contacts/${contact.id}`}
                          className="text-ink hover:text-ink-hover hover:underline font-bold text-sm transition"
                        >
                          <span className="sm:hidden">Ver</span>
                          <span className="hidden sm:inline">Ver detalhe</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleStartChat(contact.id, contact.phoneE164)}
                          disabled={chatLoadingId !== null || !contact.phoneE164}
                          aria-label={`Conversar com ${contact.name}`}
                          className="text-success hover:text-success font-semibold transition flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0 text-sm"
                        >
                          {chatLoadingId === contact.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <MessageSquare className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Conversar</span>
                            </>
                          )}
                        </button>
                      </div>
                      {chatFeedback?.id === contact.id && (
                        <div className="absolute mt-1.5 text-sm font-medium text-ink bg-canvas border border-line/40 bubble px-2.5 py-1.5 z-10  right-5">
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

      <div className="flex flex-col gap-3 bubble border border-line bg-surface px-5 py-4.5 text-sm text-ink font-medium  sm:flex-row sm:items-center sm:justify-between">
        <div>
          Página <span className="font-heading font-bold text-ink">{page}</span> de{" "}
          <span className="font-heading font-bold text-ink">{totalPages}</span> | Total:{" "}
          <span className="font-heading font-bold text-ink">{total}</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="bubble border border-line bg-surface/40 px-4 py-2 hover:bg-line/40 disabled:opacity-30 disabled:hover:bg-surface/40 text-ink font-semibold transition cursor-pointer"
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="bubble border border-line bg-surface/40 px-4 py-2 hover:bg-line/40 disabled:opacity-30 disabled:hover:bg-surface/40 text-ink font-semibold transition cursor-pointer"
          >
            Próxima
          </button>
        </div>
      </div>
    </div>
  );
}
