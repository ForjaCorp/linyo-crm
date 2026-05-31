"use client";

import { useAuth } from "@/context/auth-context";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { WhatsAppConnection } from "./whatsapp-connection";

interface Contact {
  id: string;
  name: string;
  phoneE164: string;
  email: string | null;
  avatarUrl: string | null;
}

interface Assignee {
  id: string;
  name: string;
  email: string;
}

interface Conversation {
  id: string;
  status: "OPEN" | "ARCHIVED" | "RESOLVED";
  unreadCount: number;
  lastMessageAt: string | null;
  assigneeId: string | null;
  contact: Contact;
  assignee: Assignee | null;
}

interface Message {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  messageType: "TEXT" | "IMAGE" | "AUDIO" | "VIDEO" | "DOCUMENT" | "SYSTEM" | "OTHER";
  content: string | null;
  status: "RECEIVED" | "PENDING" | "SENT" | "DELIVERED" | "READ" | "FAILED";
  failureReason: string | null;
  occurredAt: string;
}

interface WhatsAppAccount {
  id: string;
  name: string;
  status: "CONNECTING" | "CONNECTED" | "DISCONNECTED" | "ERROR" | "PENDING";
  createdAt: string;
}

const getConversationStatusLabel = (status: "OPEN" | "ARCHIVED" | "RESOLVED") => {
  const map = {
    OPEN: "Aberta",
    ARCHIVED: "Arquivada",
    RESOLVED: "Resolvida",
  };
  return map[status] || status;
};

const getMessageStatusLabel = (status: Message["status"]) => {
  const map = {
    PENDING: "Pendente",
    SENT: "Enviada",
    RECEIVED: "Recebida",
    DELIVERED: "Entregue",
    READ: "Lida",
    FAILED: "Falhou",
  };
  return map[status] || status;
};

const INBOX_PENDING_MESSAGE_POLL_INTERVAL_MS = 4000;
const INBOX_LIST_POLL_INTERVAL_MS = 10000;

export default function InboxPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-140px)] items-center justify-center bg-slate-950 text-slate-100">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-400">Carregando Inbox...</p>
          </div>
        </div>
      }
    >
      <InboxContent />
    </Suspense>
  );
}

function InboxContent() {
  const { apiFetch, crmUser, isReady } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const conversationIdParam = searchParams.get("conversationId");
  const contactIdParam = searchParams.get("contactId");
  const modeParam = searchParams.get("mode");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeTab, setActiveTab] = useState<"open" | "mine" | "archived">("open");

  const [startModeContact, setStartModeContact] = useState<Contact | null>(null);
  const [isLoadingStartContact, setIsLoadingStartContact] = useState(false);
  const [whatsappAccounts, setWhatsappAccounts] = useState<WhatsAppAccount[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);

  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [sidebarError, setSidebarError] = useState<string | null>(null);
  const [startModeError, setStartModeError] = useState<string | null>(null);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [isMarkingRead, setIsMarkingRead] = useState(false);
  const [assumingConversationId, setAssumingConversationId] = useState<string | null>(null);
  const [assumeConversationError, setAssumeConversationError] = useState<string | null>(null);
  const [statusUpdatingConversationId, setStatusUpdatingConversationId] = useState<string | null>(
    null,
  );
  const [statusUpdateError, setStatusUpdateError] = useState<string | null>(null);

  const [newMessageText, setNewMessageText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendingError, setSendingError] = useState<string | null>(null);

  const [isQualifying, setIsQualifying] = useState(false);
  const [qualifyMessage, setQualifyMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const conversationsRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversationsRefreshInFlightRef = useRef(false);
  const pendingMessagesRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingMessagesRefreshInFlightRef = useRef(false);
  const messagesRefreshInFlightRef = useRef(false);
  const lastSelectedConversationIdRef = useRef<string | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);
  const conversationsRef = useRef<Conversation[]>([]);
  const loadConversationsRef = useRef<
    | ((options?: { silent?: boolean; selectFirst?: boolean }) => Promise<Conversation[] | null>)
    | null
  >(null);
  const loadMessagesRef = useRef<
    ((conversationId: string, options?: { silent?: boolean }) => Promise<Message[] | null>) | null
  >(null);
  const markAsReadRef = useRef<((conversationId: string) => Promise<void>) | null>(null);

  const focusComposerInput = useCallback(() => {
    window.requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
  }, []);

  // Load conversations
  const loadConversations = useCallback(
    async (options?: { silent?: boolean; selectFirst?: boolean }) => {
      // Do not fetch if auth/workspace is not ready yet
      if (!isReady) {
        return null;
      }

      if (conversationsRefreshInFlightRef.current) {
        return null;
      }

      const silent = options?.silent ?? false;
      const selectFirst = options?.selectFirst ?? false;

      if (!silent) {
        setIsLoadingConversations(true);
        setSidebarError(null);
      }

      conversationsRefreshInFlightRef.current = true;

      try {
        const res = await apiFetch("/v1/conversations?pageSize=100");
        if (!res.ok) {
          throw new Error("Não foi possível carregar as conversas comerciais.");
        }
        const data = await res.json();
        const items: Conversation[] = data.items || [];
        setConversations(items);

        if (selectFirst && items.length > 0 && !activeConversationId) {
          // Option to pre-select first conversation
          const openConversations = items.filter((c) => c.status === "OPEN");
          if (openConversations.length > 0) {
            router.replace(`/dashboard/inbox?conversationId=${openConversations[0].id}`);
          }
        }

        return items;
      } catch (err) {
        if (!silent) {
          setSidebarError(err instanceof Error ? err.message : "Erro desconhecido");
        }
        return null;
      } finally {
        conversationsRefreshInFlightRef.current = false;
        if (!silent) {
          setIsLoadingConversations(false);
        }
      }
    },
    [apiFetch, activeConversationId, isReady, router],
  );

  // Load messages for active conversation
  const loadMessages = useCallback(
    async (conversationId: string, options?: { silent?: boolean }): Promise<Message[] | null> => {
      const silent = options?.silent ?? false;

      if (messagesRefreshInFlightRef.current) {
        return null;
      }

      messagesRefreshInFlightRef.current = true;

      if (!silent) {
        setIsLoadingMessages(true);
        setMessagesError(null);
      }

      try {
        const res = await apiFetch(`/v1/conversations/${conversationId}/messages?pageSize=100`);
        if (!res.ok) {
          throw new Error("Não foi possível carregar o histórico de mensagens.");
        }
        const data = await res.json();
        const items: Message[] = data.items || [];
        setMessages(items);
        return items;
      } catch (err) {
        if (!silent) {
          setMessagesError(err instanceof Error ? err.message : "Erro desconhecido");
        }
        return null;
      } finally {
        messagesRefreshInFlightRef.current = false;
        if (!silent) {
          setIsLoadingMessages(false);
        }
      }
    },
    [apiFetch],
  );

  // Mark conversation as read
  const markAsRead = useCallback(
    async (conversationId: string) => {
      setIsMarkingRead(true);
      try {
        const res = await apiFetch(`/v1/conversations/${conversationId}/read`, {
          method: "PATCH",
        });
        if (res.ok) {
          // Update local state directly for responsive feedback
          setConversations((prev) =>
            prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
          );
        }
      } catch {
        // Silent catch for read status update as it is a non-blocking UI enhancement
      } finally {
        setIsMarkingRead(false);
      }
    },
    [apiFetch],
  );

  // Assume conversation
  const assumeConversation = useCallback(
    async (conversationId: string) => {
      if (!crmUser?.id) {
        setAssumeConversationError("Não foi possível assumir esta conversa agora.");
        return;
      }

      setAssumingConversationId(conversationId);
      setAssumeConversationError(null);

      try {
        const res = await apiFetch(`/v1/conversations/${conversationId}/assign`, {
          method: "PATCH",
          body: JSON.stringify({ assigneeId: crmUser.id }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(
            errorData.message ||
              "Não foi possível assumir esta conversa. Ela pode já ter sido assumida por outro usuário.",
          );
        }

        const assignedAssignee = {
          id: crmUser.id,
          name: crmUser.name || "Você",
          email: crmUser.email,
        };

        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                  assigneeId: crmUser.id,
                  assignee: assignedAssignee,
                }
              : conversation,
          ),
        );
      } catch (err) {
        setAssumeConversationError(
          err instanceof Error
            ? err.message
            : "Não foi possível assumir esta conversa. Ela pode já ter sido assumida por outro usuário.",
        );
      } finally {
        setAssumingConversationId(null);
      }
    },
    [apiFetch, crmUser],
  );

  // Update conversation status
  const updateConversationStatus = useCallback(
    async (conversationId: string, status: "OPEN" | "ARCHIVED") => {
      setStatusUpdatingConversationId(conversationId);
      setStatusUpdateError(null);

      try {
        const res = await apiFetch(`/v1/conversations/${conversationId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });

        if (!res.ok) {
          throw new Error("Não foi possível atualizar o status desta conversa.");
        }

        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === conversationId ? { ...conversation, status } : conversation,
          ),
        );
      } catch {
        setStatusUpdateError("Não foi possível atualizar o status desta conversa.");
      } finally {
        setStatusUpdatingConversationId(null);
      }
    },
    [apiFetch],
  );

  activeConversationIdRef.current = activeConversationId;
  conversationsRef.current = conversations;
  loadConversationsRef.current = loadConversations;
  loadMessagesRef.current = loadMessages;
  markAsReadRef.current = markAsRead;

  // Send outbound message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversationId) return;

    const trimmedText = newMessageText.trim();
    if (!trimmedText) return;

    setIsSending(true);
    setSendingError(null);

    try {
      const res = await apiFetch(`/v1/conversations/${activeConversationId}/messages`, {
        method: "POST",
        body: JSON.stringify({ text: trimmedText }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || "Erro ao enviar a mensagem. Tente novamente.");
      }

      const createdMsg = await res.json();

      setNewMessageText("");
      composerInputRef.current?.focus();

      // Append local PENDING message for instant UX feedback
      setMessages((prev) => [...prev, createdMsg]);

      // Refetch messages in background silently
      try {
        const syncRes = await apiFetch(
          `/v1/conversations/${activeConversationId}/messages?pageSize=100`,
        );
        if (syncRes.ok) {
          const syncData = await syncRes.json();
          setMessages(syncData.items || []);
        }
      } catch {
        // Silent catch for background synchronization
      }
    } catch (err) {
      setSendingError(err instanceof Error ? err.message : "Falha na comunicação com o servidor.");
    } finally {
      setIsSending(false);
      if (activeConversationIdRef.current) {
        focusComposerInput();
      }
    }
  };

  const handleSendStartMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const connectedAccount = whatsappAccounts.find((acc) => acc.status === "CONNECTED");
    if (!startModeContact || !connectedAccount) return;

    const trimmedText = newMessageText.trim();
    if (!trimmedText) return;

    setIsSending(true);
    setSendingError(null);

    try {
      const res = await apiFetch("/v1/conversations/start", {
        method: "POST",
        body: JSON.stringify({
          contactId: startModeContact.id,
          whatsappAccountId: connectedAccount.id,
          content: trimmedText,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || "Erro ao iniciar a conversa. Tente novamente.");
      }

      const data = await res.json();
      const conversationId = data.conversationId;

      setNewMessageText("");

      // Refetch conversations list
      await loadConversations();

      // Navigate to the newly created conversation
      router.push(`/dashboard/inbox?conversationId=${conversationId}`);
    } catch (err) {
      setSendingError(err instanceof Error ? err.message : "Falha ao iniciar conversa.");
    } finally {
      setIsSending(false);
    }
  };

  const handleCloseActiveConversation = useCallback(() => {
    if (newMessageText.trim()) {
      const shouldDiscard = window.confirm("Descartar mensagem em rascunho?");
      if (!shouldDiscard) {
        return;
      }
    }

    setActiveConversationId(null);
    setMessages([]);
    setMessagesError(null);
    setNewMessageText("");
    setSendingError(null);
    setAssumeConversationError(null);
    setStatusUpdateError(null);
    setQualifyMessage(null);
    setStartModeContact(null);

    router.push("/dashboard/inbox");
  }, [newMessageText, router]);

  // Qualify conversation
  const handleQualifyConversation = useCallback(async () => {
    if (!activeConversationId) return;
    setIsQualifying(true);
    setQualifyMessage(null);

    try {
      const res = await apiFetch(`/v1/conversations/${activeConversationId}/qualify`, {
        method: "POST",
      });

      if (!res.ok) {
        throw new Error("Erro ao qualificar conversa");
      }

      const data = await res.json();

      if (data.alreadyQualified) {
        setQualifyMessage({ type: "success", text: "Esta conversa já possui oportunidade aberta" });
      } else {
        setQualifyMessage({ type: "success", text: "Oportunidade criada no funil" });
      }

      // Auto-hide success message after 5 seconds
      setTimeout(() => setQualifyMessage(null), 5000);
    } catch {
      setQualifyMessage({ type: "error", text: "Não foi possível qualificar a oportunidade." });
    } finally {
      setIsQualifying(false);
    }
  }, [activeConversationId, apiFetch]);

  // Initial load — only after auth is ready
  useEffect(() => {
    if (!isReady) return;
    void loadConversations();
  }, [isReady, loadConversations]);

  const loadWhatsappAccounts = useCallback(async () => {
    if (!isReady) return;
    setIsLoadingAccounts(true);
    try {
      const res = await apiFetch("/v1/whatsapp/accounts");
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.items || [];
        setWhatsappAccounts(list);
      }
    } catch (err) {
      console.error("Erro ao carregar contas de WhatsApp:", err);
    } finally {
      setIsLoadingAccounts(false);
    }
  }, [apiFetch, isReady]);

  useEffect(() => {
    void loadWhatsappAccounts();
  }, [loadWhatsappAccounts]);

  // Synchronize activeConversationId state with URL search param
  useEffect(() => {
    setActiveConversationId(conversationIdParam);

    if (conversationIdParam) {
      setStartModeContact(null);
      setStartModeError(null);
    }
  }, [conversationIdParam]);

  // Deep linking conversationId: fetch details from backend if not in memory
  useEffect(() => {
    if (!isReady || !conversationIdParam) return;

    const fetchSingleConversation = async (id: string) => {
      try {
        const res = await apiFetch(`/v1/conversations?conversationId=${id}`);
        if (res.ok) {
          const data = await res.json();
          if (data.items && data.items.length > 0) {
            const foundConv = data.items[0];
            setConversations((prev) => {
              if (prev.some((c) => c.id === foundConv.id)) return prev;
              return [foundConv, ...prev];
            });
          }
        }
      } catch (err) {
        console.error("Erro ao buscar conversa por ID:", err);
      }
    };

    const found = conversations.find((c) => c.id === conversationIdParam);
    if (!found && !isLoadingConversations) {
      void fetchSingleConversation(conversationIdParam);
    }
  }, [conversationIdParam, conversations, isLoadingConversations, isReady, apiFetch]);

  // Handle contactId and modeParam to select or load start contact
  useEffect(() => {
    if (!isReady || !contactIdParam || modeParam !== "start") {
      setStartModeContact(null);
      setStartModeError(null);
      return;
    }

    if (startModeContact && startModeContact.id === contactIdParam) {
      return;
    }

    const fetchStartContact = async () => {
      setIsLoadingStartContact(true);
      setStartModeError(null);
      try {
        const contactRes = await apiFetch(`/v1/contacts/${contactIdParam}`);
        if (contactRes.ok) {
          const contactData = await contactRes.json();
          setStartModeContact(contactData);
        } else {
          setStartModeError("Contato não encontrado");
        }
      } catch (err) {
        console.error("Erro ao carregar dados do contato:", err);
        setStartModeError("Não foi possível carregar os dados do contato.");
      } finally {
        setIsLoadingStartContact(false);
      }
    };

    void fetchStartContact();
  }, [contactIdParam, modeParam, isReady, apiFetch, startModeContact]);

  // Redirect to existing conversation if one is found
  useEffect(() => {
    if (!isReady || !contactIdParam || modeParam !== "start" || conversations.length === 0) {
      return;
    }

    const existing = conversations.find((c) => c.contact?.id === contactIdParam);
    if (existing) {
      router.replace(`/dashboard/inbox?conversationId=${existing.id}`);
    }
  }, [contactIdParam, modeParam, isReady, conversations, router]);

  // Load messages when conversation selection changes
  useEffect(() => {
    if (!activeConversationId) {
      lastSelectedConversationIdRef.current = null;
      setMessages([]);
      return;
    }

    if (lastSelectedConversationIdRef.current === activeConversationId) {
      return;
    }

    lastSelectedConversationIdRef.current = activeConversationId;

    if (activeConversationId) {
      void loadMessages(activeConversationId);
      const conversation = conversations.find((c) => c.id === activeConversationId);
      if (conversation && conversation.unreadCount > 0) {
        void markAsRead(activeConversationId);
      }
    }
  }, [activeConversationId, loadMessages, markAsRead, conversations]);

  useEffect(() => {
    if (activeConversationId) {
      setAssumeConversationError(null);
      setStatusUpdateError(null);
      return;
    }

    setAssumeConversationError(null);
    setStatusUpdateError(null);
    setQualifyMessage(null);
  }, [activeConversationId]);

  useEffect(() => {
    if (!activeConversationId) {
      return;
    }

    focusComposerInput();
  }, [activeConversationId, focusComposerInput]);

  useEffect(() => {
    if (conversationsRefreshTimeoutRef.current) {
      clearTimeout(conversationsRefreshTimeoutRef.current);
      conversationsRefreshTimeoutRef.current = null;
    }

    // Do not start polling until auth is fully ready
    if (!isReady) {
      return;
    }

    let cancelled = false;

    const scheduleNextConversationsRefresh = () => {
      conversationsRefreshTimeoutRef.current = setTimeout(async () => {
        if (cancelled || conversationsRefreshInFlightRef.current) {
          if (!cancelled) {
            scheduleNextConversationsRefresh();
          }
          return;
        }

        const activeConversationIdCurrent = activeConversationIdRef.current;
        const conversationsCurrent = conversationsRef.current;
        const loadConversationsCurrent = loadConversationsRef.current;
        const loadMessagesCurrent = loadMessagesRef.current;
        const markAsReadCurrent = markAsReadRef.current;

        if (!loadConversationsCurrent || !loadMessagesCurrent || !markAsReadCurrent) {
          if (!cancelled) {
            scheduleNextConversationsRefresh();
          }
          return;
        }

        const activeConversationBeforeRefresh = activeConversationIdCurrent
          ? (conversationsCurrent.find(
              (conversation) => conversation.id === activeConversationIdCurrent,
            ) ?? null)
          : null;

        const refreshedConversations = await loadConversationsCurrent({ silent: true });

        if (cancelled) {
          return;
        }

        const updatedActiveConversation =
          activeConversationIdCurrent && refreshedConversations
            ? (refreshedConversations.find(
                (conversation) => conversation.id === activeConversationIdCurrent,
              ) ?? null)
            : null;

        const conversationChanged =
          activeConversationBeforeRefresh &&
          updatedActiveConversation &&
          (activeConversationBeforeRefresh.lastMessageAt !==
            updatedActiveConversation.lastMessageAt ||
            activeConversationBeforeRefresh.unreadCount !== updatedActiveConversation.unreadCount ||
            activeConversationBeforeRefresh.status !== updatedActiveConversation.status);

        if (activeConversationIdCurrent && conversationChanged) {
          await loadMessagesCurrent(activeConversationIdCurrent, { silent: true });

          if (updatedActiveConversation && updatedActiveConversation.unreadCount > 0) {
            await markAsReadCurrent(activeConversationIdCurrent);
          }
        }

        if (!cancelled) {
          scheduleNextConversationsRefresh();
        }
      }, INBOX_LIST_POLL_INTERVAL_MS);
    };

    scheduleNextConversationsRefresh();

    return () => {
      cancelled = true;
      if (conversationsRefreshTimeoutRef.current) {
        clearTimeout(conversationsRefreshTimeoutRef.current);
        conversationsRefreshTimeoutRef.current = null;
      }
    };
  }, [isReady]);

  // Scroll to bottom of message thread
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    if (pendingMessagesRefreshTimeoutRef.current) {
      clearTimeout(pendingMessagesRefreshTimeoutRef.current);
      pendingMessagesRefreshTimeoutRef.current = null;
    }

    if (!activeConversationId) {
      return;
    }

    const hasPendingOutboundMessage = messages.some(
      (message) => message.direction === "OUTBOUND" && message.status === "PENDING",
    );

    if (!hasPendingOutboundMessage) {
      return;
    }

    let cancelled = false;

    const scheduleNextRefresh = () => {
      pendingMessagesRefreshTimeoutRef.current = setTimeout(async () => {
        if (cancelled || pendingMessagesRefreshInFlightRef.current) {
          return;
        }

        pendingMessagesRefreshInFlightRef.current = true;

        try {
          const refreshedMessages = await loadMessages(activeConversationId, { silent: true });

          if (cancelled) {
            return;
          }

          const sourceMessages = refreshedMessages ?? messages;
          const stillHasPendingOutboundMessage = sourceMessages.some(
            (message) => message.direction === "OUTBOUND" && message.status === "PENDING",
          );

          if (stillHasPendingOutboundMessage) {
            scheduleNextRefresh();
          }
        } finally {
          pendingMessagesRefreshInFlightRef.current = false;
        }
      }, INBOX_PENDING_MESSAGE_POLL_INTERVAL_MS);
    };

    scheduleNextRefresh();

    return () => {
      cancelled = true;
      if (pendingMessagesRefreshTimeoutRef.current) {
        clearTimeout(pendingMessagesRefreshTimeoutRef.current);
        pendingMessagesRefreshTimeoutRef.current = null;
      }
    };
  }, [activeConversationId, loadMessages, messages]);

  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  // Tab Filtering in Frontend
  const filteredConversations = conversations.filter((conv) => {
    if (activeTab === "open") {
      return conv.status === "OPEN";
    }
    if (activeTab === "mine") {
      return conv.status === "OPEN" && conv.assigneeId === crmUser?.id;
    }
    if (activeTab === "archived") {
      return conv.status === "ARCHIVED";
    }
    return true;
  });

  const getInitials = (name: string) => {
    if (!name) return "?";
    return name
      .trim()
      .split(" ")
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  };

  const formatTime = (isoString?: string | null) => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };

  const formatDateTime = (isoString?: string | null) => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      return date.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="flex h-[calc(100vh-140px)] items-stretch overflow-hidden rounded-xl border border-slate-800 bg-slate-900/40 backdrop-blur-sm">
      {/* COLUMN 1: CONVERSATION LIST */}
      <aside className="flex w-80 flex-col border-r border-slate-800 shrink-0 bg-slate-950/20">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 p-4 flex-none">
          <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
            <span>💬</span> Conversas
          </h2>
          <button
            onClick={() => void loadConversations()}
            type="button"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800/60 hover:text-white transition"
            title="Atualizar conversas"
            disabled={isLoadingConversations}
          >
            <span className={`block ${isLoadingConversations ? "animate-spin" : ""}`}>🔄</span>
          </button>
        </div>

        {/* Tab Filters */}
        <div className="flex border-b border-slate-800 p-1 bg-slate-950/40 text-xs flex-none">
          {(["open", "mine", "archived"] as const).map((tab) => {
            const labels = { open: "Abertas", mine: "Minhas", archived: "Arquivadas" };
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                type="button"
                className={`flex-1 rounded-md py-1.5 font-medium transition ${
                  isActive
                    ? "bg-slate-800 text-white shadow-sm border border-slate-700/50"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/20"
                }`}
              >
                {labels[tab]}
              </button>
            );
          })}
        </div>

        {/* Conversation List Content */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/40">
          {isLoadingConversations && conversations.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-4">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent mb-2" />
              <p className="text-xs text-slate-500">Carregando atendimento...</p>
            </div>
          ) : sidebarError ? (
            <div className="p-4 text-center">
              <p className="text-xs text-red-400 font-medium">Erro ao carregar</p>
              <button
                onClick={() => void loadConversations()}
                type="button"
                className="mt-2 text-xs text-indigo-300 underline"
              >
                Tentar novamente
              </button>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-4 text-center">
              <span className="text-xl mb-1 text-slate-600">📭</span>
              <p className="text-xs text-slate-500 font-medium">Nenhuma conversa encontrada</p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const hasUnread = conv.unreadCount > 0;
              return (
                <button
                  key={conv.id}
                  onClick={() => {
                    setStartModeContact(null);
                    setStartModeError(null);
                    router.push(`/dashboard/inbox?conversationId=${conv.id}`);
                  }}
                  type="button"
                  className={`w-full flex items-start gap-3 p-3.5 text-left transition select-none ${
                    isActive
                      ? "bg-slate-800/80 border-l-2 border-indigo-500"
                      : "hover:bg-slate-800/30"
                  }`}
                >
                  {/* Initials Avatar */}
                  <div className="relative shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-sm font-bold text-slate-200">
                    {getInitials(conv.contact.name)}
                    {hasUnread && (
                      <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-indigo-500 border-2 border-slate-900" />
                    )}
                  </div>

                  {/* Conversation Meta */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between mb-0.5">
                      <span
                        className={`truncate text-sm font-semibold text-white ${isActive ? "text-indigo-200" : ""}`}
                      >
                        {conv.contact.name}
                      </span>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {formatTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate text-xs text-slate-400">{conv.contact.phoneE164}</p>
                      {hasUnread && (
                        <span className="rounded-full bg-indigo-500/20 border border-indigo-500/30 px-1.5 py-0.5 text-[9px] font-bold text-indigo-300">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* COLUMN 2: MESSAGE THREAD */}
      <main className="flex flex-1 flex-col bg-slate-950/40 relative min-w-0">
        {activeConversation ? (
          <>
            {/* Thread Header */}
            <div className="flex items-center justify-between border-b border-slate-800 p-4 flex-none bg-slate-950/20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-950 border border-indigo-800 text-xs font-bold text-indigo-200">
                  {getInitials(activeConversation.contact.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-white">
                    {activeConversation.contact.name}
                  </h3>
                  <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    WhatsApp
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleQualifyConversation}
                  disabled={isQualifying}
                  className="inline-flex items-center justify-center rounded-md border border-indigo-600 bg-indigo-600/20 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-600/40 disabled:cursor-not-allowed disabled:opacity-60"
                  title="Qualificar oportunidade"
                >
                  {isQualifying ? (
                    <span className="mr-1.5 block h-3 w-3 animate-spin rounded-full border-2 border-indigo-200 border-t-transparent" />
                  ) : (
                    <span className="mr-1.5 text-sm">✨</span>
                  )}
                  Qualificar
                </button>
                <button
                  type="button"
                  onClick={handleCloseActiveConversation}
                  className="inline-flex items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  title="Fechar conversa"
                >
                  <span className="mr-1.5 text-sm">✕</span>
                  Fechar conversa
                </button>
              </div>
            </div>

            {qualifyMessage && (
              <div
                className={`border-b border-slate-800/70 px-4 py-2 text-xs flex items-center gap-2 ${
                  qualifyMessage.type === "success"
                    ? "bg-emerald-500/10 text-emerald-300"
                    : "bg-red-500/10 text-red-300"
                }`}
              >
                <span>{qualifyMessage.type === "success" ? "✅" : "❌"}</span>
                {qualifyMessage.text}
              </div>
            )}

            {assumeConversationError && (
              <div className="border-b border-slate-800/70 bg-red-500/10 px-4 py-2 text-xs text-red-300">
                {assumeConversationError}
              </div>
            )}

            {/* Messages Thread Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {isLoadingMessages && messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent mb-2" />
                  <p className="text-xs text-slate-500">Buscando mensagens...</p>
                </div>
              ) : messagesError ? (
                <div className="p-4 text-center">
                  <p className="text-xs text-red-400 font-medium">Erro ao carregar mensagens</p>
                  <button
                    onClick={() => void loadMessages(activeConversation.id)}
                    type="button"
                    className="mt-1 text-xs text-indigo-300 underline"
                  >
                    Recarregar
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <span className="text-2xl mb-1">💬</span>
                  <p className="text-xs text-slate-500">Sem histórico disponível. Envie um oi!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isInbound = msg.direction === "INBOUND";
                  return (
                    <div
                      key={msg.id}
                      className={`flex w-full ${isInbound ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[70%] rounded-lg px-3.5 py-2 text-sm shadow-sm relative group ${
                          isInbound
                            ? "bg-slate-800 text-slate-100 rounded-tl-none border border-slate-700/50"
                            : "bg-indigo-600 text-white rounded-tr-none border border-indigo-500/20"
                        }`}
                      >
                        {/* Message content */}
                        <div className="whitespace-pre-wrap break-words pr-2">
                          {msg.content || (
                            <span className="text-xs italic text-slate-400">
                              [Mídia não suportada no MVP]
                            </span>
                          )}
                        </div>

                        {msg.status === "FAILED" && (
                          <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-red-300 bg-red-950/40 border border-red-900/30 rounded px-2 py-1 select-none">
                            <span>⚠️ Falha:</span>
                            <span>{msg.failureReason || "Erro ao enviar mensagem"}</span>
                          </div>
                        )}

                        {/* Message footer */}
                        <div className="flex items-center justify-end gap-1.5 mt-1 text-[9px] text-slate-400 select-none">
                          <span>{formatTime(msg.occurredAt)}</span>
                          {!isInbound && (
                            <span title={msg.failureReason || getMessageStatusLabel(msg.status)}>
                              {msg.status === "PENDING" && "⏳"}
                              {msg.status === "SENT" && "✓"}
                              {msg.status === "RECEIVED" && "✓"}
                              {msg.status === "DELIVERED" && "✓✓"}
                              {msg.status === "READ" && <span className="text-indigo-200">✓✓</span>}
                              {msg.status === "FAILED" && <span className="text-red-400">⚠️</span>}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Composer (Fase 5.3) */}
            <div className="border-t border-slate-800 p-4 bg-slate-950/20 flex-none">
              <form onSubmit={(e) => void handleSendMessage(e)} className="space-y-2">
                {sendingError && (
                  <div className="text-[11px] font-semibold text-red-400 flex items-center gap-1.5 px-1">
                    <span>⚠️</span> {sendingError}
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    ref={composerInputRef}
                    type="text"
                    value={newMessageText}
                    onChange={(e) => setNewMessageText(e.target.value)}
                    disabled={isSending}
                    placeholder="Digite uma mensagem..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-900/50 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 transition"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !newMessageText.trim()}
                    className="w-full sm:w-auto flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition h-[38px] shrink-0"
                  >
                    {isSending ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <span>Enviar 🚀</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </>
        ) : isLoadingStartContact ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 select-none">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent mb-2" />
            <p className="text-xs text-slate-500">Carregando dados do contato...</p>
          </div>
        ) : startModeError ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 select-none">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-950 border border-red-800 text-red-400 text-2xl mb-4">
              ⚠️
            </div>
            <h3 className="text-sm font-semibold text-white mb-1">Erro ao iniciar conversa</h3>
            <p className="text-xs text-red-400 max-w-xs mb-4">{startModeError}</p>
            <button
              onClick={handleCloseActiveConversation}
              type="button"
              className="inline-flex items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              Voltar
            </button>
          </div>
        ) : startModeContact ? (
          <>
            {/* Nova Conversa Header */}
            <div className="flex items-center justify-between border-b border-slate-800 p-4 flex-none bg-slate-950/20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-950 border border-indigo-800 text-xs font-bold text-indigo-200 shrink-0">
                  {getInitials(startModeContact.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-white">
                    {startModeContact.name}
                  </h3>
                  <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                    Nova conversa ({startModeContact.phoneE164 || "Sem telefone"})
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCloseActiveConversation}
                  className="inline-flex items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-800"
                  title="Cancelar nova conversa"
                >
                  <span className="mr-1.5 text-sm">✕</span>
                  Cancelar
                </button>
              </div>
            </div>

            {/* Nova Conversa Content */}
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 select-none overflow-y-auto">
              <span className="text-3xl mb-3">💬</span>
              <h4 className="text-sm font-semibold text-white mb-1">Iniciando Conversa</h4>
              <p className="text-xs text-slate-400 max-w-sm">
                Envie a primeira mensagem para {startModeContact.name}. A conversa será criada e
                associada a este contato no envio da primeira mensagem.
              </p>
              {!startModeContact.phoneE164 && (
                <div className="mt-4 rounded-md border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-300 max-w-sm flex items-center gap-2">
                  <span>⚠️</span> O contato não possui telefone cadastrado. O envio está
                  desabilitado.
                </div>
              )}
              {startModeContact.phoneE164 &&
                !whatsappAccounts.some((acc) => acc.status === "CONNECTED") && (
                  <div className="mt-4 rounded-md border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-300 max-w-sm flex items-center gap-2">
                    <span>⚠️</span> Nenhuma conta de WhatsApp conectada neste workspace. O envio está
                    desabilitado.
                  </div>
                )}
            </div>

            {/* Nova Conversa Composer */}
            <div className="border-t border-slate-800 p-4 bg-slate-950/20 flex-none">
              <form onSubmit={(e) => void handleSendStartMessage(e)} className="space-y-2">
                {sendingError && (
                  <div className="text-[11px] font-semibold text-red-400 flex items-center gap-1.5 px-1">
                    <span>⚠️</span> {sendingError}
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    ref={composerInputRef}
                    type="text"
                    value={newMessageText}
                    onChange={(e) => setNewMessageText(e.target.value)}
                    disabled={
                      isSending ||
                      !startModeContact.phoneE164 ||
                      !whatsappAccounts.some((acc) => acc.status === "CONNECTED")
                    }
                    placeholder="Digite a primeira mensagem..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-900/50 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 transition"
                  />
                  <button
                    type="submit"
                    disabled={
                      isSending ||
                      !newMessageText.trim() ||
                      !startModeContact.phoneE164 ||
                      !whatsappAccounts.some((acc) => acc.status === "CONNECTED")
                    }
                    className="w-full sm:w-auto flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition h-[38px] shrink-0"
                  >
                    {isSending ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <span>Enviar 🚀</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-center p-8 select-none overflow-y-auto">
            <WhatsAppConnection />

            <div className="mt-12 flex flex-col items-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-900 border border-slate-800 text-2xl mb-4">
                💬
              </div>
              <h3 className="text-sm font-semibold text-white mb-1">Central de Atendimento</h3>
              <p className="text-xs text-slate-500 max-w-xs">
                Selecione um contato na lista lateral para visualizar as interações e histórico do
                WhatsApp.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* COLUMN 3: CONTACT SUMMARY SIDEBAR */}
      <aside className="w-80 border-l border-slate-800 shrink-0 bg-slate-950/20 flex flex-col overflow-y-auto">
        <div className="border-b border-slate-800 p-4 flex-none bg-slate-950/20">
          <h2 className="text-sm font-bold tracking-wider uppercase text-slate-400">
            Ficha do Contato
          </h2>
        </div>

        {activeConversation || startModeContact ? (
          <div className="p-5 space-y-6">
            {/* Identity Group */}
            <div className="text-center pb-4 border-b border-slate-800/40">
              <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-indigo-950/40 border-2 border-indigo-700/30 text-xl font-bold text-indigo-300 mb-3 shadow-md">
                {getInitials(
                  activeConversation
                    ? activeConversation.contact.name
                    : startModeContact?.name || "",
                )}
              </div>
              <h3 className="text-base font-bold text-white tracking-tight">
                {activeConversation
                  ? activeConversation.contact.name
                  : startModeContact?.name || ""}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {activeConversation
                  ? activeConversation.contact.phoneE164
                  : startModeContact?.phoneE164 || ""}
              </p>
            </div>

            {/* Informational Fields */}
            <div className="space-y-4 text-xs">
              <div>
                <span className="block text-slate-500 font-semibold uppercase tracking-wider mb-1">
                  Responsável
                </span>
                <div className="rounded-md bg-slate-900/60 border border-slate-800 px-3 py-2 text-slate-200">
                  {activeConversation ? (
                    activeConversation.assigneeId === crmUser?.id ? (
                      <div>
                        <p className="font-semibold text-emerald-300">Você</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Você está atendendo esta conversa
                        </p>
                      </div>
                    ) : activeConversation.assignee ? (
                      <div>
                        <p className="font-semibold text-white">
                          {activeConversation.assignee.name}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {activeConversation.assignee.email}
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <span className="italic text-indigo-400 font-medium">
                          Fila compartilhada
                        </span>
                        <button
                          type="button"
                          onClick={() => void assumeConversation(activeConversation.id)}
                          disabled={assumingConversationId === activeConversation.id}
                          className="inline-flex items-center justify-center rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {assumingConversationId === activeConversation.id ? (
                            <span className="flex items-center gap-1.5">
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-indigo-200 border-t-transparent" />
                              Assumindo...
                            </span>
                          ) : (
                            "Assumir conversa"
                          )}
                        </button>
                      </div>
                    )
                  ) : (
                    <span className="italic text-slate-500">Sem responsável (nova conversa)</span>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-slate-500 font-semibold uppercase tracking-wider mb-1">
                  E-mail
                </span>
                <div className="rounded-md bg-slate-900/60 border border-slate-800 px-3 py-2 text-slate-200">
                  {(activeConversation
                    ? activeConversation.contact.email
                    : startModeContact?.email) || (
                    <span className="italic text-slate-500">Sem e-mail cadastrado</span>
                  )}
                </div>
              </div>

              {activeConversation && (
                <>
                  <div>
                    <span className="block text-slate-500 font-semibold uppercase tracking-wider mb-1">
                      Última Interação
                    </span>
                    <div className="rounded-md bg-slate-900/60 border border-slate-800 px-3 py-2 text-slate-200 font-mono">
                      {formatDateTime(activeConversation.lastMessageAt) || (
                        <span className="italic text-slate-500">Sem interações</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="block text-slate-500 font-semibold uppercase tracking-wider mb-1">
                      Status da conversa
                    </span>
                    <div className="rounded-md bg-slate-900/60 border border-slate-800 px-3 py-2 text-slate-200">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-slate-200">
                          {getConversationStatusLabel(activeConversation.status)}
                        </span>
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            activeConversation.status === "OPEN"
                              ? "bg-emerald-500"
                              : activeConversation.status === "RESOLVED"
                                ? "bg-indigo-500"
                                : "bg-slate-500"
                          }`}
                        />
                      </div>
                      <div className="mt-3">
                        {activeConversation.status === "ARCHIVED" ? (
                          <button
                            type="button"
                            onClick={() =>
                              void updateConversationStatus(activeConversation.id, "OPEN")
                            }
                            disabled={statusUpdatingConversationId === activeConversation.id}
                            className="inline-flex items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {statusUpdatingConversationId === activeConversation.id ? (
                              <span className="flex items-center gap-1.5">
                                <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-200 border-t-transparent" />
                                Reabrindo...
                              </span>
                            ) : (
                              "Reabrir conversa"
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void updateConversationStatus(activeConversation.id, "ARCHIVED")
                            }
                            disabled={statusUpdatingConversationId === activeConversation.id}
                            className="inline-flex items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {statusUpdatingConversationId === activeConversation.id ? (
                              <span className="flex items-center gap-1.5">
                                <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-200 border-t-transparent" />
                                Arquivando...
                              </span>
                            ) : (
                              "Arquivar conversa"
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {activeConversation && (
              <div className="pt-4 border-t border-slate-800/40 text-center">
                <span className="inline-block rounded-full bg-slate-850 border border-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-400 tracking-wider">
                  ID ATENDIMENTO: {activeConversation.id.substring(0, 8).toUpperCase()}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500 text-xs select-none">
            Sem detalhes cadastrados.
          </div>
        )}
      </aside>
    </div>
  );
}
