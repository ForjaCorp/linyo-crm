"use client";

import { useAuth } from "@/context/auth-context";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type SearchResults = {
  contacts: { id: string; name: string; phoneE164: string | null; email: string | null }[];
  deals: { id: string; title: string; contactId: string }[];
  conversations: {
    id: string;
    contactId: string;
    contactName: string;
    phoneE164: string | null;
  }[];
};

type Result = {
  type: "contact" | "deal" | "conversation";
  id: string;
  label: string;
  detail: string;
};

export function GlobalSearch() {
  const { apiFetch } = useAuth();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({
    contacts: [],
    deals: [],
    conversations: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<Result[]>(
    () => [
      ...results.contacts.map((item) => ({
        type: "contact" as const,
        id: item.id,
        label: item.name,
        detail: item.phoneE164 || "Número oculto",
      })),
      ...results.deals.map((item) => ({
        type: "deal" as const,
        id: item.id,
        label: item.title,
        detail: "Oportunidade",
      })),
      ...results.conversations.map((item) => ({
        type: "conversation" as const,
        id: item.id,
        label: item.contactName,
        detail: item.phoneE164 || "Número oculto",
      })),
    ],
    [results],
  );

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setResults({ contacts: [], deals: [], conversations: [] });
    setActiveIndex(0);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [open, close]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults({ contacts: [], deals: [], conversations: [] });
      setLoading(false);
      setError(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(false);
      try {
        const response = await apiFetch(`/v1/search?q=${encodeURIComponent(query.trim())}`);
        if (!response.ok) throw new Error("Falha na busca");
        const data = (await response.json()) as SearchResults;
        if (!cancelled) setResults(data);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [apiFetch, query]);

  const openResult = (item: Result) => {
    close();
    if (item.type === "contact") router.push(`/dashboard/contacts/${item.id}`);
    if (item.type === "deal") router.push(`/dashboard/pipeline?dealId=${item.id}`);
    if (item.type === "conversation") router.push(`/dashboard/inbox?conversationId=${item.id}`);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-2 bubble border border-on-chrome/30 bg-on-chrome/10 px-3 py-2 text-sm text-on-chrome hover:text-highlight focus-visible:outline-2 focus-visible:outline-action"
        aria-label="Buscar no CRM (Ctrl+K ou Command+K)"
      >
        <Search className="h-4 w-4" />
        <span className="hidden sm:inline">Buscar</span>
        <kbd className="hidden rounded border border-on-chrome/30 px-1.5 py-0.5 text-sm sm:inline">
          ⌘K
        </kbd>
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-surface/65 px-3 pt-[10vh] sm:px-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <dialog
            open
            aria-modal="true"
            aria-labelledby="global-search-title"
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
                'input, button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
              );
              const first = focusable[0];
              const last = focusable[focusable.length - 1];
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }}
            className="m-0 w-full max-w-2xl overflow-hidden bubble border border-line bg-canvas p-0 text-ink "
          >
            <h2 id="global-search-title" className="sr-only">
              Busca global
            </h2>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-ink" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" && items.length) {
                    event.preventDefault();
                    setActiveIndex((index) => (index + 1) % items.length);
                  }
                  if (event.key === "ArrowUp" && items.length) {
                    event.preventDefault();
                    setActiveIndex((index) => (index - 1 + items.length) % items.length);
                  }
                  if (event.key === "Enter" && items[activeIndex]) {
                    event.preventDefault();
                    openResult(items[activeIndex]);
                  }
                }}
                type="search"
                aria-label="Buscar contatos, oportunidades e conversas"
                placeholder="Buscar contatos, oportunidades e conversas..."
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink"
              />
              <button
                type="button"
                onClick={close}
                aria-label="Fechar busca"
                className="rounded p-2 text-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-action"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div
              id="global-search-results"
              aria-live="polite"
              className="max-h-[65vh] overflow-y-auto p-2"
            >
              {query.trim().length < 2 && (
                <p className="px-3 py-6 text-sm text-ink">
                  Digite ao menos 2 caracteres para buscar.
                </p>
              )}
              {loading && <output className="block px-3 py-6 text-sm text-ink">Buscando...</output>}
              {error && (
                <p role="alert" className="px-3 py-6 text-sm text-danger">
                  Não foi possível buscar agora. Tente novamente.
                </p>
              )}
              {!loading && !error && query.trim().length >= 2 && items.length === 0 && (
                <p className="px-3 py-6 text-sm text-ink">Nenhum resultado encontrado.</p>
              )}
              {items.map((item, index) => (
                <button
                  id={`search-result-${index}`}
                  key={`${item.type}-${item.id}`}
                  type="button"
                  aria-current={index === activeIndex ? "true" : undefined}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => openResult(item)}
                  className={`flex w-full items-center justify-between bubble px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-action ${index === activeIndex ? "bg-line/50" : "hover:bg-line/30"}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">
                      {item.label}
                    </span>
                    <span className="block truncate text-sm text-ink">{item.detail}</span>
                  </span>
                  <span className="ml-3 shrink-0 text-sm text-ink">
                    {item.type === "contact"
                      ? "Contato"
                      : item.type === "deal"
                        ? "Oportunidade"
                        : "Conversa"}
                  </span>
                </button>
              ))}
            </div>
            <p className="border-t border-line px-4 py-2 text-sm text-ink">
              ↑ ↓ para navegar · Enter para abrir · Esc para fechar
            </p>
          </dialog>
        </div>
      )}
    </>
  );
}
