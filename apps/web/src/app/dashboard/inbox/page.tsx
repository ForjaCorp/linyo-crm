"use client";

import { useAuth } from "@/context/auth-context";
import { playNotificationSound, useLocalSettings } from "@/lib/settings";
import { isWhatsAppConnected } from "@/lib/whatsapp-status";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  EllipsisVertical,
  Inbox,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Shield,
  Smartphone,
  Target,
  User,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { WhatsAppConnection } from "./whatsapp-connection";

interface Contact {
  id: string;
  name: string;
  phoneE164: string | null;
  email: string | null;
  avatarUrl: string | null;
}

interface ContactTag {
  id: string;
  name: string;
  color: string;
  applied: boolean;
}

interface QuickReply {
  id: string;
  name: string;
  content: string;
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
        <div className="flex h-full min-h-0 items-center justify-center bg-ink-soft text-ink-soft">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-action border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-ink-soft">Carregando Inbox...</p>
          </div>
        </div>
      }
    >
      <InboxContent />
    </Suspense>
  );
}

function InboxContent() {
  const { apiFetch, crmUser, activeWorkspace, isReady } = useAuth();
  const { settings, isLoaded } = useLocalSettings();
  const searchParams = useSearchParams();
  const router = useRouter();
  const prevConversationsRef = useRef<Conversation[]>([]);
  const defaultTabInitializedRef = useRef(false);

  // Load preferred default tab filter once settings are loaded
  useEffect(() => {
    if (isLoaded && !defaultTabInitializedRef.current && settings?.defaultFilter) {
      setActiveTab(settings.defaultFilter);
      defaultTabInitializedRef.current = true;
    }
  }, [isLoaded, settings?.defaultFilter]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !settings.sendOnEnter) {
      e.preventDefault();
    }
  };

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
  const [contactTags, setContactTags] = useState<ContactTag[]>([]);
  const [newTagName, setNewTagName] = useState("");
  const [isCreatingTag, setIsCreatingTag] = useState(false);
  const [tagError, setTagError] = useState<string | null>(null);
  const [isContactPanelOpen, setIsContactPanelOpen] = useState(false);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [newQuickReplyName, setNewQuickReplyName] = useState("");
  const [newQuickReplyContent, setNewQuickReplyContent] = useState("");
  const [isCreatingQuickReply, setIsCreatingQuickReply] = useState(false);
  const [quickReplyError, setQuickReplyError] = useState<string | null>(null);

  const [isQualifying, setIsQualifying] = useState(false);
  const [qualifyMessage, setQualifyMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const contactPanelTriggerRef = useRef<HTMLButtonElement>(null);
  const contactPanelCloseRef = useRef<HTMLButtonElement>(null);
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

  useEffect(() => {
    if (!isContactPanelOpen) return;
    contactPanelCloseRef.current?.focus();
    const handlePanelKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsContactPanelOpen(false);
        contactPanelTriggerRef.current?.focus();
      }
      if (event.key === "Tab") {
        const focusable = contactPanelCloseRef.current
          ?.closest("[role='dialog']")
          ?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handlePanelKeyDown);
    return () => window.removeEventListener("keydown", handlePanelKeyDown);
  }, [isContactPanelOpen]);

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

        // Check for new inbound messages to play notification sound
        if (settings.messageSound && prevConversationsRef.current.length > 0) {
          const hasNewInbound = items.some((c) => {
            const prev = prevConversationsRef.current.find((pc) => pc.id === c.id);
            if (!prev) {
              return c.unreadCount > 0;
            }
            return c.lastMessageAt !== prev.lastMessageAt && c.unreadCount > prev.unreadCount;
          });

          if (hasNewInbound) {
            playNotificationSound();
          }
        }
        prevConversationsRef.current = items;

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
    [apiFetch, activeConversationId, isReady, router, settings.messageSound],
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
    const connectedAccount = whatsappAccounts.find(isWhatsAppConnected);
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

  useEffect(() => {
    if (!activeConversation) {
      setContactTags([]);
      return;
    }
    let current = true;
    void apiFetch(`/v1/contacts/${activeConversation.contact.id}/tags`)
      .then((res) => (res.ok ? res.json() : []))
      .then((items) => {
        if (current) setContactTags(items);
      })
      .catch(() => {
        if (current) setContactTags([]);
      });
    return () => {
      current = false;
    };
  }, [activeConversation?.contact.id, apiFetch, activeConversation]);

  useEffect(() => {
    void apiFetch("/v1/conversations/quick-replies")
      .then((res) => (res.ok ? res.json() : []))
      .then(setQuickReplies)
      .catch(() => setQuickReplies([]));
  }, [apiFetch]);

  const toggleContactTag = async (tag: ContactTag) => {
    if (!activeConversation) return;
    const next = contactTags.map((item) =>
      item.id === tag.id ? { ...item, applied: !item.applied } : item,
    );
    setContactTags(next);
    try {
      const res = await apiFetch(`/v1/contacts/${activeConversation.contact.id}/tags`, {
        method: "PUT",
        body: JSON.stringify({
          tagIds: next.filter((item) => item.applied).map((item) => item.id),
        }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setContactTags(contactTags);
    }
  };

  const createContactTag = async () => {
    if (!newTagName.trim()) return;
    setIsCreatingTag(true);
    setTagError(null);
    try {
      const res = await apiFetch("/v1/contacts/tags", {
        method: "POST",
        body: JSON.stringify({ name: newTagName }),
      });
      if (!res.ok) throw new Error();
      const created = await res.json();
      setContactTags((items) => [...items, { ...created, applied: false }]);
      setNewTagName("");
    } catch {
      setTagError("Não foi possível criar a tag. Confira se o nome já está em uso.");
    } finally {
      setIsCreatingTag(false);
    }
  };

  const createQuickReply = async () => {
    if (!newQuickReplyName.trim() || !newQuickReplyContent.trim()) return;
    setIsCreatingQuickReply(true);
    setQuickReplyError(null);
    try {
      const res = await apiFetch("/v1/conversations/quick-replies", {
        method: "POST",
        body: JSON.stringify({ name: newQuickReplyName, content: newQuickReplyContent }),
      });
      if (!res.ok) throw new Error();
      const created = await res.json();
      setQuickReplies((items) => [...items, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewQuickReplyName("");
      setNewQuickReplyContent("");
    } catch {
      setQuickReplyError("Não foi possível salvar a resposta rápida.");
    } finally {
      setIsCreatingQuickReply(false);
    }
  };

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
    <div className="relative flex h-full min-h-0 w-full items-stretch overflow-hidden border-line bg-surface/10 font-sans xl:bubble xl:border xl: xl:">
      {/* COLUMN 1: CONVERSATION LIST */}
      <section
        aria-label="Lista de conversas"
        className={`w-full shrink-0 border-r border-line bg-surface/40 flex-col xl:w-72 ${activeConversation ? "hidden xl:flex" : "flex"}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line/40 p-4 flex-none bg-surface/50">
          <h2 className="text-sm font-bold tracking-tight text-ink flex items-center gap-2 font-heading uppercase">
            <MessageSquare className="h-4.5 w-4.5 text-ink" />
            <span>Conversas</span>
          </h2>
          <button
            onClick={() => void loadConversations()}
            type="button"
            className="bubble p-1.5 text-ink hover:bg-line/45 hover:text-ink transition cursor-pointer"
            title="Atualizar conversas"
            disabled={isLoadingConversations}
          >
            <RefreshCw className={`h-4 w-4 ${isLoadingConversations ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* Tab Filters */}
        <div className="flex border-b border-line/40 p-1 bg-surface/30 text-sm flex-none">
          {(["open", "mine", "archived"] as const).map((tab) => {
            const labels = { open: "Abertas", mine: "Minhas", archived: "Arquivadas" };
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                type="button"
                className={`flex-1 bubble py-1.5 font-bold tracking-wide uppercase transition cursor-pointer ${
                  isActive
                    ? "bg-canvas text-ink  border border-line/35"
                    : "text-ink hover:text-ink hover:bg-surface/20"
                }`}
              >
                {labels[tab]}
              </button>
            );
          })}
        </div>

        {/* Conversation List Content */}
        <div className="flex-1 overflow-y-auto divide-y divide-line/20">
          {isLoadingConversations && conversations.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-4">
              <Loader2 className="h-6 w-6 animate-spin text-ink mb-2" />
              <p className="text-sm text-ink font-medium">Buscando conversas...</p>
            </div>
          ) : sidebarError ? (
            <div className="p-4 text-center space-y-2">
              <p className="text-sm text-danger font-semibold">Erro ao carregar</p>
              <button
                onClick={() => void loadConversations()}
                type="button"
                className="text-sm text-ink font-bold hover:underline"
              >
                Tentar novamente
              </button>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-4 text-center">
              <Inbox className="h-6 w-6 text-ink-soft mb-2" />
              <p className="text-sm text-ink italic">Nenhuma conversa encontrada</p>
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
                  className={`w-full flex items-start gap-3 p-3.5 text-left transition select-none cursor-pointer border-l-2 ${
                    isActive
                      ? "bg-surface/45 border-l-action"
                      : "hover:bg-surface/20 border-l-transparent"
                  }`}
                >
                  {/* Initials Avatar */}
                  <div className="relative shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-canvas border border-line/40 text-sm font-bold text-ink font-heading">
                    {getInitials(conv.contact.name)}
                    {hasUnread && (
                      <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-action border-2 border-chrome" />
                    )}
                  </div>

                  {/* Conversation Meta */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between mb-0.5">
                      <span
                        className={`truncate text-sm font-bold text-ink leading-tight font-heading ${isActive ? "text-ink" : ""}`}
                      >
                        {conv.contact.name}
                      </span>
                      <span className="text-sm text-ink font-medium shrink-0 ml-1.5">
                        {formatTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-0.5">
                      <p className="truncate text-sm text-ink font-mono">
                        {conv.contact.phoneE164 || "Número oculto"}
                      </p>
                      {hasUnread && (
                        <span className="rounded-full bg-action/20 border border-action/30 px-1.5 py-0.5 text-sm font-bold text-ink font-mono">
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
      </section>

      {/* COLUMN 2: MESSAGE THREAD */}
      <section
        aria-label="Conversa ativa"
        // The dashboard layout hides its own bars on phones while this is present.
        data-chat-open={activeConversation ? "" : undefined}
        className={`min-w-0 flex-1 flex-col bg-surface/20 relative ${activeConversation ? "flex" : "hidden xl:flex"}`}
      >
        {activeConversation ? (
          <>
            {/* Thread Header */}
            <div className="flex items-center justify-between gap-2 border-b border-on-chrome/20 p-2 md:p-4 flex-none bg-chrome text-on-chrome">
              <div className="flex items-center gap-2 md:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveConversationId(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center bubble text-on-chrome hover:bg-on-chrome/10 xl:hidden cursor-pointer"
                  aria-label="Voltar para lista de conversas"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas border border-line/55 text-sm font-bold text-ink font-heading shrink-0">
                  {getInitials(activeConversation.contact.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-on-chrome font-heading leading-tight">
                    {activeConversation.contact.name}
                  </h3>
                  <span className="text-sm text-highlight font-bold flex items-center gap-1.5 mt-0.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
                    WhatsApp
                  </span>
                </div>
              </div>
              <button
                type="button"
                popoverTarget="chat-actions"
                aria-label="Ações da conversa"
                className="flex h-11 w-11 shrink-0 items-center justify-center bubble text-on-chrome hover:bg-on-chrome/10 md:hidden"
              >
                <EllipsisVertical className="h-5 w-5" />
              </button>
              <div
                id="chat-actions"
                popover="auto"
                className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-2xl border-t border-line bg-canvas p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-ink  backdrop:bg-surface/60 md:hidden"
              >
                {[
                  {
                    label: "Ficha do contato",
                    icon: User,
                    run: () => setIsContactPanelOpen(true),
                  },
                  {
                    label: "Virar venda",
                    icon: Target,
                    run: handleQualifyConversation,
                    disabled: isQualifying,
                  },
                  { label: "Fechar conversa", icon: X, run: handleCloseActiveConversation },
                ].map(({ label, icon: Icon, run, disabled }) => (
                  <button
                    key={label}
                    type="button"
                    disabled={disabled}
                    popoverTarget="chat-actions"
                    popoverTargetAction="hide"
                    onClick={() => {
                      contactPanelTriggerRef.current = document.querySelector<HTMLButtonElement>(
                        '[aria-label="Ações da conversa"]',
                      );
                      void run();
                    }}
                    className="flex min-h-14 w-full items-center gap-3 bubble px-4 text-base hover:bg-line/40 disabled:opacity-50"
                  >
                    <Icon className="h-5 w-5 text-ink" />
                    {label}
                  </button>
                ))}
              </div>
              <div className="hidden items-center gap-1.5 shrink-0 md:flex">
                <button
                  type="button"
                  onClick={(event) => {
                    contactPanelTriggerRef.current = event.currentTarget;
                    setIsContactPanelOpen(true);
                  }}
                  className="inline-flex items-center justify-center bubble border border-line bg-line/20 p-2 text-ink transition hover:bg-line/45 xl:hidden"
                  aria-label="Abrir ficha do contato"
                  aria-haspopup="dialog"
                >
                  <User className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleQualifyConversation}
                  disabled={isQualifying}
                  className="inline-flex min-h-11 items-center justify-center bubble bg-action px-3 py-1.5 text-sm font-bold text-ink transition hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer font-heading gap-1.5"
                  title="Virar venda"
                >
                  {isQualifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Target className="h-3.5 w-3.5" />
                  )}
                  <span>Virar venda</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseActiveConversation}
                  className="inline-flex items-center justify-center bubble border border-on-chrome/60 px-3.5 py-1.5 text-sm font-bold text-on-chrome transition hover:bg-on-chrome/10 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer font-heading gap-1.5"
                  title="Fechar conversa"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Fechar</span>
                </button>
              </div>
            </div>

            {qualifyMessage && (
              <div
                className={`border-b border-line/45 px-4 py-2.5 text-sm font-semibold flex items-center gap-2 ${
                  qualifyMessage.type === "success"
                    ? "bg-success/10 text-success"
                    : "bg-danger/10 text-danger"
                }`}
              >
                <span>{qualifyMessage.type === "success" ? "✅" : "❌"}</span>
                <span>{qualifyMessage.text}</span>
              </div>
            )}

            {assumeConversationError && (
              <div className="border-b border-line/45 bg-danger/5 px-4 py-2.5 text-sm text-danger font-semibold">
                {assumeConversationError}
              </div>
            )}

            {/* Messages Thread Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {isLoadingMessages && messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-ink mb-2" />
                  <p className="text-sm text-ink font-medium">Carregando histórico...</p>
                </div>
              ) : messagesError ? (
                <div className="p-4 text-center space-y-2">
                  <p className="text-sm text-danger font-semibold">Erro ao carregar mensagens</p>
                  <button
                    onClick={() => void loadMessages(activeConversation.id)}
                    type="button"
                    className="text-sm text-ink font-bold hover:underline"
                  >
                    Recarregar
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <MessageSquare className="h-6 w-6 text-ink-soft mb-2" />
                  <p className="text-sm text-ink italic">Sem histórico disponível. Envie um oi!</p>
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
                        className={`max-w-[70%] bubble px-4 py-2.5 text-sm  relative group ${
                          isInbound
                            ? "bg-surface text-ink bubble-in border border-line"
                            : "bg-highlight text-ink bubble-out border border-action/25"
                        }`}
                      >
                        {/* Message content */}
                        <div className="whitespace-pre-wrap break-words pr-2 leading-relaxed">
                          {msg.content || (
                            <span className="text-sm italic text-ink-soft">
                              [Mídia não suportada no MVP]
                            </span>
                          )}
                        </div>

                        {msg.status === "FAILED" && (
                          <div className="mt-2 flex items-center gap-1 text-sm font-bold text-danger bg-danger/10 border border-danger/25 bubble px-2 py-1 select-none">
                            <AlertTriangle className="h-3 w-3" />
                            <span>Falha:</span>
                            <span>{msg.failureReason || "Erro ao enviar mensagem"}</span>
                          </div>
                        )}

                        {/* Message footer */}
                        <div className="flex items-center justify-end gap-1.5 mt-1.5 text-sm text-ink select-none">
                          <span>{formatTime(msg.occurredAt)}</span>
                          {!isInbound && (
                            <span title={msg.failureReason || getMessageStatusLabel(msg.status)}>
                              {msg.status === "PENDING" && "⏳"}
                              {msg.status === "SENT" && "✓"}
                              {msg.status === "RECEIVED" && "✓"}
                              {msg.status === "DELIVERED" && "✓✓"}
                              {msg.status === "READ" && (
                                <span className="text-ink font-bold">✓✓</span>
                              )}
                              {msg.status === "FAILED" && (
                                <span className="text-danger font-bold">⚠️</span>
                              )}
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
            <div className="border-t border-line/40 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-surface/30 flex-none">
              <form onSubmit={(e) => void handleSendMessage(e)} className="space-y-2">
                {sendingError && (
                  <div className="text-sm font-semibold text-danger flex items-center gap-1.5 px-1">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{sendingError}</span>
                  </div>
                )}
                {quickReplies.length > 0 && (
                  <select
                    aria-label="Inserir resposta rápida"
                    value=""
                    onChange={(event) => {
                      const reply = quickReplies.find((item) => item.id === event.target.value);
                      if (reply)
                        setNewMessageText((value) =>
                          value ? `${value} ${reply.content}` : reply.content,
                        );
                    }}
                    className="h-8 bubble border border-line/50 bg-canvas px-2 text-sm text-ink"
                  >
                    <option value="">Inserir resposta rápida</option>
                    {quickReplies.map((reply) => (
                      <option key={reply.id} value={reply.id}>
                        {reply.name}
                      </option>
                    ))}
                  </select>
                )}
                {(activeWorkspace?.role === "ADMIN" || activeWorkspace?.role === "MANAGER") && (
                  <details className="text-sm text-ink">
                    <summary className="cursor-pointer">Criar resposta rápida</summary>
                    <fieldset className="mt-2 flex flex-wrap gap-2">
                      <legend className="sr-only">Criar resposta rápida</legend>
                      <input
                        aria-label="Nome da resposta rápida"
                        value={newQuickReplyName}
                        onChange={(event) => setNewQuickReplyName(event.target.value)}
                        onKeyDown={(event) => {
                          // These fields sit inside the chat form: Enter must not send the message.
                          if (event.key !== "Enter") return;
                          event.preventDefault();
                          void createQuickReply();
                        }}
                        maxLength={100}
                        placeholder="Nome"
                        className="h-8 bubble border border-line bg-canvas px-2"
                      />
                      <input
                        aria-label="Texto da resposta rápida"
                        value={newQuickReplyContent}
                        onChange={(event) => setNewQuickReplyContent(event.target.value)}
                        onKeyDown={(event) => {
                          // These fields sit inside the chat form: Enter must not send the message.
                          if (event.key !== "Enter") return;
                          event.preventDefault();
                          void createQuickReply();
                        }}
                        maxLength={4000}
                        placeholder="Mensagem"
                        className="h-8 min-w-48 flex-1 bubble border border-line bg-canvas px-2"
                      />
                      <button
                        type="button"
                        onClick={() => void createQuickReply()}
                        disabled={
                          isCreatingQuickReply ||
                          !newQuickReplyName.trim() ||
                          !newQuickReplyContent.trim()
                        }
                        className="bubble bg-action px-3 font-semibold text-ink disabled:opacity-50"
                      >
                        Salvar
                      </button>
                    </fieldset>
                    {quickReplyError && (
                      <p role="alert" className="mt-1 text-danger">
                        {quickReplyError}
                      </p>
                    )}
                  </details>
                )}
                <div className="flex items-center gap-2">
                  <input
                    ref={composerInputRef}
                    type="text"
                    value={newMessageText}
                    onChange={(e) => setNewMessageText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isSending}
                    placeholder="Digite uma mensagem..."
                    className="min-w-0 flex-1 bubble border border-line bg-surface/80 px-4 text-base md:text-sm text-ink placeholder-ink-soft outline-none focus:border-action disabled:opacity-50 transition-colors h-11"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !newMessageText.trim()}
                    className="flex h-11 w-11 items-center justify-center bubble bg-action text-on-action hover:bg-action-hover disabled:opacity-50 transition shrink-0 cursor-pointer"
                    title="Enviar mensagem"
                    aria-label="Enviar mensagem"
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </form>
            </div>
          </>
        ) : isLoadingStartContact ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 select-none">
            <Loader2 className="h-6 w-6 animate-spin text-ink mb-2" />
            <p className="text-sm text-ink font-medium">Carregando dados do contato...</p>
          </div>
        ) : startModeError ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 select-none">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-danger/10 border border-danger/25 text-danger mb-4">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <h3 className="text-sm font-bold text-ink font-heading mb-1">
              Erro ao iniciar conversa
            </h3>
            <p className="text-sm text-danger max-w-xs mb-4 leading-relaxed">{startModeError}</p>
            <button
              onClick={handleCloseActiveConversation}
              type="button"
              className="inline-flex items-center justify-center bubble border border-line bg-line/20 px-4 py-2 text-sm font-bold text-ink hover:bg-line/45 cursor-pointer"
            >
              Voltar
            </button>
          </div>
        ) : startModeContact ? (
          <>
            {/* Nova Conversa Header */}
            <div className="flex items-center justify-between border-b border-line/40 p-4 flex-none bg-surface/45">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas border border-line/55 text-sm font-bold text-ink font-heading shrink-0">
                  {getInitials(startModeContact.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-ink font-heading leading-tight">
                    {startModeContact.name}
                  </h3>
                  <span className="text-sm text-ink font-medium flex items-center gap-1 mt-0.5">
                    Nova conversa ({startModeContact.phoneE164 || "Sem telefone"})
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseActiveConversation}
                  className="inline-flex items-center justify-center bubble border border-line bg-line/20 p-2 sm:px-3.5 sm:py-1.5 text-sm font-bold text-ink hover:bg-line/45 cursor-pointer font-heading gap-1 sm:gap-1.5"
                  title="Cancelar nova conversa"
                >
                  <X className="h-3.5 w-3.5 text-ink sm:mr-1" />
                  <span className="hidden sm:inline">Cancelar</span>
                </button>
              </div>
            </div>

            {/* Nova Conversa Content */}
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 select-none overflow-y-auto">
              <MessageSquare className="h-10 w-10 text-ink-soft mb-3" />
              <h4 className="text-sm font-bold text-ink font-heading mb-1">Iniciando Conversa</h4>
              <p className="text-sm text-ink max-w-sm leading-relaxed">
                Envie a primeira mensagem para {startModeContact.name}. A conversa será criada e
                associada a este contato no envio da primeira mensagem.
              </p>
              {!startModeContact.phoneE164 && (
                <div className="mt-4 bubble border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger max-w-sm flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>O contato não possui telefone cadastrado. O envio está desabilitado.</span>
                </div>
              )}
              {startModeContact.phoneE164 && !isWhatsAppConnected(whatsappAccounts) && (
                <div className="mt-4 bubble border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger max-w-sm flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Nenhuma conta de WhatsApp conectada nesta empresa. O envio está desabilitado.
                  </span>
                </div>
              )}
            </div>

            {/* Nova Conversa Composer */}
            <div className="border-t border-line/40 p-4 bg-surface/30 flex-none">
              <form onSubmit={(e) => void handleSendStartMessage(e)} className="space-y-2">
                {sendingError && (
                  <div className="text-sm font-semibold text-danger flex items-center gap-1.5 px-1">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{sendingError}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    ref={composerInputRef}
                    type="text"
                    value={newMessageText}
                    onChange={(e) => setNewMessageText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={
                      isSending ||
                      !startModeContact.phoneE164 ||
                      !isWhatsAppConnected(whatsappAccounts)
                    }
                    placeholder="Digite a primeira mensagem..."
                    className="min-w-0 flex-1 bubble border border-line bg-surface/80 px-4 text-base md:text-sm text-ink placeholder-ink-soft outline-none focus:border-action disabled:opacity-50 transition-colors h-11"
                  />
                  <button
                    type="submit"
                    disabled={
                      isSending ||
                      !newMessageText.trim() ||
                      !startModeContact.phoneE164 ||
                      !isWhatsAppConnected(whatsappAccounts)
                    }
                    className="flex h-11 w-11 items-center justify-center bubble    text-ink  hover: hover: disabled:opacity-50 disabled:hover: transition shrink-0 cursor-pointer"
                    title="Enviar mensagem"
                    aria-label="Enviar mensagem"
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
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
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface/20 border border-line/40 text-ink text-2xl mb-4">
                <MessageSquare className="h-7 w-7 text-ink" />
              </div>
              <h3 className="text-sm font-bold text-ink font-heading mb-1">
                Central de Atendimento
              </h3>
              <p className="text-sm text-ink max-w-xs leading-relaxed">
                Selecione um contato na lista lateral para visualizar as interações e o histórico do
                WhatsApp.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* COLUMN 3: CONTACT SUMMARY SIDEBAR */}
      {isContactPanelOpen && (
        <button
          type="button"
          aria-label="Fechar ficha do contato"
          onClick={() => {
            setIsContactPanelOpen(false);
            contactPanelTriggerRef.current?.focus();
          }}
          className="absolute inset-0 z-40 bg-surface/60 xl:hidden"
        />
      )}
      <section
        id="contact-details-panel"
        role={isContactPanelOpen ? "dialog" : undefined}
        aria-modal={isContactPanelOpen ? true : undefined}
        aria-label={isContactPanelOpen ? "Ficha do contato" : undefined}
        className={`${isContactPanelOpen ? "absolute inset-y-0 right-0 z-50 flex w-80 max-w-full " : "hidden"} xl:static xl:z-auto xl:flex xl:w-72 xl:max-w-none xl:shrink-0 xl:border-l xl:border-line flex-col overflow-y-auto bg-surface/95 xl:bg-surface/45`}
      >
        <div className="flex items-center justify-between border-b border-line/40 p-4 flex-none bg-surface/50">
          <h2 className="text-sm font-bold tracking-wider uppercase text-ink-soft font-heading">
            Ficha do Contato
          </h2>
          <button
            ref={contactPanelCloseRef}
            type="button"
            onClick={() => {
              setIsContactPanelOpen(false);
              contactPanelTriggerRef.current?.focus();
            }}
            aria-label="Fechar ficha do contato"
            className="bubble p-1.5 text-ink hover:bg-line/45 xl:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeConversation || startModeContact ? (
          <div className="p-5 space-y-6">
            {/* Identity Group */}
            <div className="text-center pb-4 border-b border-line/20">
              <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-canvas border-2 border-line/50 text-xl font-bold text-ink mb-3  font-heading">
                {getInitials(
                  activeConversation
                    ? activeConversation.contact.name
                    : startModeContact?.name || "",
                )}
              </div>
              <h3 className="text-base font-bold text-ink tracking-tight">
                {activeConversation
                  ? activeConversation.contact.name
                  : startModeContact?.name || ""}
              </h3>
              <p className="text-sm text-ink font-mono mt-0.5">
                {activeConversation
                  ? activeConversation.contact.phoneE164 || "Número oculto"
                  : startModeContact?.phoneE164 || ""}
              </p>
            </div>

            {/* Informational Fields */}
            <div className="space-y-4 text-sm">
              <div>
                <span className="block text-ink-soft font-bold uppercase tracking-wider mb-1 text-sm">
                  Responsável
                </span>
                <div className="bubble bg-surface/50 border border-line/40 px-3.5 py-2.5 text-ink font-medium">
                  {activeConversation ? (
                    activeConversation.assigneeId === crmUser?.id ? (
                      <div>
                        <p className="font-bold text-success font-heading">Você</p>
                        <p className="text-sm text-ink mt-0.5 leading-normal">
                          Você está atendendo esta conversa
                        </p>
                      </div>
                    ) : activeConversation.assignee ? (
                      <div>
                        <p className="font-bold text-ink font-heading font-bold">
                          {activeConversation.assignee.name}
                        </p>
                        <p className="text-sm text-ink font-mono mt-0.5 truncate">
                          {activeConversation.assignee.email}
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <span className="italic text-ink font-semibold">Fila compartilhada</span>
                        <button
                          type="button"
                          onClick={() => void assumeConversation(activeConversation.id)}
                          disabled={assumingConversationId === activeConversation.id}
                          className="inline-flex items-center justify-center bubble border border-action/30 bg-action/15 px-3 py-1.5 text-sm font-bold text-ink transition hover:bg-action/25 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer font-heading"
                        >
                          {assumingConversationId === activeConversation.id ? (
                            <span className="flex items-center gap-1">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>Assumindo...</span>
                            </span>
                          ) : (
                            "Assumir"
                          )}
                        </button>
                      </div>
                    )
                  ) : (
                    <span className="italic text-ink">Sem responsável (nova conversa)</span>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-ink-soft font-bold uppercase tracking-wider mb-1 text-sm">
                  E-mail
                </span>
                <div className="bubble bg-surface/50 border border-line/40 px-3.5 py-2.5 text-ink font-medium truncate">
                  {(activeConversation
                    ? activeConversation.contact.email
                    : startModeContact?.email) || (
                    <span className="italic text-ink">Sem e-mail cadastrado</span>
                  )}
                </div>
              </div>

              {activeConversation &&
                (contactTags.length > 0 || activeWorkspace?.role === "ADMIN") && (
                  <div>
                    <span className="block text-ink-soft font-bold uppercase tracking-wider mb-2 text-sm">
                      Tags
                    </span>
                    <div className="space-y-2">
                      {contactTags.map((tag) => (
                        <label
                          key={tag.id}
                          className="flex items-center gap-2 text-sm text-ink cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={tag.applied}
                            onChange={() => void toggleContactTag(tag)}
                          />
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: tag.color }}
                          />
                          {tag.name}
                        </label>
                      ))}
                    </div>
                    {activeWorkspace?.role === "ADMIN" && (
                      <form
                        className="mt-3 flex flex-wrap gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void createContactTag();
                        }}
                      >
                        <label className="sr-only" htmlFor="new-contact-tag">
                          Nome da nova tag
                        </label>
                        <input
                          id="new-contact-tag"
                          value={newTagName}
                          onChange={(event) => setNewTagName(event.target.value)}
                          maxLength={50}
                          placeholder="Nova tag"
                          className="h-11 min-w-0 flex-1 bubble border border-line bg-canvas px-3 text-base"
                        />
                        <button
                          type="submit"
                          disabled={isCreatingTag || !newTagName.trim()}
                          className="h-11 bubble border border-action/30 bg-action/15 px-3 text-sm font-bold text-ink disabled:opacity-50"
                        >
                          {isCreatingTag ? "Salvando…" : "Criar tag"}
                        </button>
                      </form>
                    )}
                    {tagError && <p className="mt-2 text-sm text-danger">{tagError}</p>}
                  </div>
                )}

              {activeConversation && (
                <>
                  <div>
                    <span className="block text-ink-soft font-bold uppercase tracking-wider mb-1 text-sm">
                      Última Interação
                    </span>
                    <div className="bubble bg-surface/50 border border-line/40 px-3.5 py-2.5 text-ink font-mono font-medium">
                      {formatDateTime(activeConversation.lastMessageAt) || (
                        <span className="italic text-ink">Sem interações</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="block text-ink-soft font-bold uppercase tracking-wider mb-1 text-sm">
                      Status da conversa
                    </span>
                    <div className="bubble bg-surface/50 border border-line/40 px-3.5 py-2.5 text-ink font-medium">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-bold text-ink font-heading">
                          {getConversationStatusLabel(activeConversation.status)}
                        </span>
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            activeConversation.status === "OPEN"
                              ? "bg-success"
                              : activeConversation.status === "RESOLVED"
                                ? "bg-action"
                                : "bg-on-chrome"
                          }`}
                        />
                      </div>
                      <div className="mt-3.5">
                        {activeConversation.status === "ARCHIVED" ? (
                          <button
                            type="button"
                            onClick={() =>
                              void updateConversationStatus(activeConversation.id, "OPEN")
                            }
                            disabled={statusUpdatingConversationId === activeConversation.id}
                            className="w-full inline-flex items-center justify-center bubble border border-line bg-surface/40 px-3.5 py-2 text-sm font-bold text-ink hover:bg-line/45 disabled:cursor-not-allowed disabled:opacity-50 transition cursor-pointer font-heading"
                          >
                            {statusUpdatingConversationId === activeConversation.id ? (
                              <span className="flex items-center gap-1.5">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                <span>Reabrindo...</span>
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
                            className="w-full inline-flex items-center justify-center bubble border border-line bg-surface/40 px-3.5 py-2 text-sm font-bold text-ink hover:bg-line/45 disabled:cursor-not-allowed disabled:opacity-50 transition cursor-pointer font-heading"
                          >
                            {statusUpdatingConversationId === activeConversation.id ? (
                              <span className="flex items-center gap-1.5">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                <span>Arquivando...</span>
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
              <div className="pt-4 border-t border-line/20 text-center">
                <span className="inline-block rounded-full bg-canvas border border-line/40 px-2.5 py-1 text-sm font-bold text-ink-soft font-mono tracking-wider">
                  ID ATENDIMENTO: {activeConversation.id.substring(0, 8).toUpperCase()}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-ink text-sm italic select-none">
            Sem detalhes cadastrados.
          </div>
        )}
      </section>
    </div>
  );
}
