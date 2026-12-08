"use client";

import { useAuth } from "@/context/auth-context";
import { isWhatsAppConnected } from "@/lib/whatsapp-status";
import { Loader2, QrCode, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface WhatsAppAccount {
  id: string;
  name: string;
  status: "CONNECTING" | "CONNECTED" | "DISCONNECTED" | "ERROR" | "PENDING";
  createdAt: string;
}

const WHATSAPP_STATUS_POLL_INTERVAL_MS = 4000;
const WHATSAPP_QR_REFRESH_INTERVAL_MS = 30000;

function shouldFetchQrForStatus(status: WhatsAppAccount["status"]) {
  return status === "DISCONNECTED" || status === "CONNECTING";
}

export function WhatsAppConnection() {
  const { apiFetch, isReady } = useAuth();
  const [account, setAccount] = useState<WhatsAppAccount | null>(null);
  const [qrCodeBase64, setQrCodeBase64] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isBackfilling, setIsBackfilling] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const qrRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightStatusRequestRef = useRef(false);
  const inFlightQrRequestRef = useRef(false);
  const accountStatusRef = useRef<WhatsAppAccount["status"] | null>(null);
  const accountId = account?.id ?? null;
  const accountStatus = account?.status ?? null;

  const loadAccount = useCallback(async () => {
    try {
      const res = await apiFetch("/v1/whatsapp/accounts");
      if (res.ok) {
        setError(null);
        const data = await res.json();
        // data might be { items: [] } or []
        const list = Array.isArray(data) ? data : data.items || [];
        if (list.length > 0) {
          const selectedAccount = list.find(isWhatsAppConnected) ?? list[0];
          setAccount(selectedAccount);
          accountStatusRef.current = selectedAccount.status;
        }
      }
    } catch {
      setError("Erro ao carregar conta.");
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    accountStatusRef.current = account?.status ?? null;
  }, [account?.status]);

  useEffect(() => {
    if (!isReady) return;
    void loadAccount();
  }, [isReady, loadAccount]);

  const invalidateQrCode = useCallback(() => {
    setQrCodeBase64(null);
    setRefreshCount(0);
  }, []);

  const fetchQRCode = useCallback(
    async (accountId: string) => {
      if (inFlightQrRequestRef.current) {
        return false;
      }

      inFlightQrRequestRef.current = true;

      try {
        const res = await apiFetch(`/v1/whatsapp/accounts/${accountId}/qr-code`);
        if (!res.ok) {
          setRefreshCount((prev) => prev + 1);
          return false;
        }

        const data = await res.json();
        const nextQrCode = data.qrCode || null;

        if (isWhatsAppConnected(accountStatusRef.current) || accountStatusRef.current === "ERROR") {
          return false;
        }

        setQrCodeBase64(nextQrCode);
        if (nextQrCode) {
          setRefreshCount(0);
        } else {
          setRefreshCount((prev) => prev + 1);
        }
        return Boolean(nextQrCode);
      } catch {
        setRefreshCount((prev) => prev + 1);
        return false;
      } finally {
        inFlightQrRequestRef.current = false;
      }
    },
    [apiFetch],
  );

  const stopStatusPolling = useCallback(() => {
    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current);
      pollTimeoutRef.current = null;
    }
  }, []);

  const stopQrRefreshPolling = useCallback(() => {
    if (qrRefreshTimeoutRef.current) {
      clearTimeout(qrRefreshTimeoutRef.current);
      qrRefreshTimeoutRef.current = null;
    }
  }, []);

  const refreshAccountStatus = useCallback(
    async (options?: { manual?: boolean }): Promise<WhatsAppAccount | null> => {
      if (!account || inFlightStatusRequestRef.current) {
        return null;
      }

      const manual = options?.manual ?? true;

      if (manual) {
        setIsRefreshing(true);
      }

      inFlightStatusRequestRef.current = true;

      try {
        const previousStatus = account.status;
        const res = await apiFetch(`/v1/whatsapp/accounts/${account.id}/status`);
        if (!res.ok) {
          return null;
        }

        const updatedAccount = (await res.json()) as WhatsAppAccount;
        setAccount(updatedAccount);
        accountStatusRef.current = updatedAccount.status;

        if (isWhatsAppConnected(updatedAccount.status)) {
          invalidateQrCode();
          stopStatusPolling();
          stopQrRefreshPolling();
          return updatedAccount;
        }

        if (updatedAccount.status === "ERROR") {
          if (manual || previousStatus !== "ERROR") {
            invalidateQrCode();
          }
          stopQrRefreshPolling();
          return updatedAccount;
        }

        if (shouldFetchQrForStatus(updatedAccount.status)) {
          if (manual || previousStatus !== updatedAccount.status) {
            invalidateQrCode();
          }

          if (manual) {
            void fetchQRCode(updatedAccount.id);
          }
        }

        return updatedAccount;
      } catch {
        return null;
      } finally {
        inFlightStatusRequestRef.current = false;
        if (manual) {
          setIsRefreshing(false);
        }
      }
    },
    [account, apiFetch, fetchQRCode, invalidateQrCode, stopStatusPolling, stopQrRefreshPolling],
  );

  useEffect(() => {
    if (!accountId || !accountStatus) {
      return;
    }

    if (isWhatsAppConnected(accountStatus)) {
      invalidateQrCode();
      stopStatusPolling();
      stopQrRefreshPolling();
      return;
    }

    if (accountStatus === "ERROR") {
      invalidateQrCode();
      stopQrRefreshPolling();
      return;
    }

    if (shouldFetchQrForStatus(accountStatus)) {
      invalidateQrCode();
    }
  }, [accountId, accountStatus, invalidateQrCode, stopStatusPolling, stopQrRefreshPolling]);

  useEffect(() => {
    stopQrRefreshPolling();

    if (!isReady || !accountId || !shouldFetchQrForStatus(accountStatus ?? "PENDING")) {
      return;
    }

    let cancelled = false;

    const scheduleNextQrRefresh = () => {
      qrRefreshTimeoutRef.current = setTimeout(async () => {
        if (cancelled) {
          return;
        }

        await fetchQRCode(accountId);

        if (cancelled || !shouldFetchQrForStatus(accountStatus ?? "PENDING")) {
          return;
        }

        scheduleNextQrRefresh();
      }, WHATSAPP_QR_REFRESH_INTERVAL_MS);
    };

    void fetchQRCode(accountId);
    scheduleNextQrRefresh();

    return () => {
      cancelled = true;
      stopQrRefreshPolling();
    };
  }, [accountId, accountStatus, fetchQRCode, stopQrRefreshPolling, isReady]);

  useEffect(() => {
    stopStatusPolling();

    if (!isReady || !accountId || isWhatsAppConnected(accountStatus)) {
      return;
    }

    let cancelled = false;

    const scheduleNextPoll = () => {
      pollTimeoutRef.current = setTimeout(async () => {
        if (cancelled) {
          return;
        }

        const updatedAccount = await refreshAccountStatus({ manual: false });
        if (cancelled) {
          return;
        }

        if (!isWhatsAppConnected(updatedAccount?.status)) {
          scheduleNextPoll();
        }
      }, WHATSAPP_STATUS_POLL_INTERVAL_MS);
    };

    scheduleNextPoll();

    return () => {
      cancelled = true;
      stopStatusPolling();
    };
  }, [accountId, accountStatus, refreshAccountStatus, stopStatusPolling, isReady]);

  const handleCreateAccount = async () => {
    setIsCreating(true);
    setError(null);
    try {
      const res = await apiFetch("/v1/whatsapp/accounts", {
        method: "POST",
        body: JSON.stringify({ name: "WhatsApp Principal" }),
      });
      if (res.ok) {
        const newAccount = await res.json();
        setError(null);
        setAccount(newAccount);
        accountStatusRef.current = newAccount.status;
        void fetchQRCode(newAccount.id);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Erro ao criar conta.");
      }
    } catch {
      setError("Falha ao criar conta.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDisconnect = async () => {
    if (!account) {
      return;
    }

    const confirmed = window.confirm(
      "Desconectar este WhatsApp? Você poderá conectar outro número depois.",
    );

    if (!confirmed) {
      return;
    }

    setIsDisconnecting(true);
    setError(null);

    try {
      const res = await apiFetch(`/v1/whatsapp/accounts/${account.id}/disconnect`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Erro ao desconectar WhatsApp.");
        return;
      }

      const updatedAccount = (await res.json()) as WhatsAppAccount;
      setError(null);
      setAccount(updatedAccount);
      accountStatusRef.current = updatedAccount.status;
      invalidateQrCode();
      stopQrRefreshPolling();
    } catch {
      setError("Erro ao desconectar WhatsApp.");
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleRefreshStatus = async () => {
    await refreshAccountStatus({ manual: true });
  };

  const handleReset = async () => {
    if (
      !account ||
      !window.confirm("Isso vai apagar a sessão atual e gerar um novo QR Code. Deseja continuar?")
    )
      return;
    setIsResetting(true);
    setError(null);
    try {
      const res = await apiFetch(`/v1/whatsapp/accounts/${account.id}/reset`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Não foi possível recriar a conexão.");
      setAccount(data);
      accountStatusRef.current = data.status;
      invalidateQrCode();
      void fetchQRCode(data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível recriar a conexão.");
    } finally {
      setIsResetting(false);
    }
  };

  const handleBackfill = async () => {
    if (!account) return;
    setIsBackfilling(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/v1/whatsapp/accounts/${account.id}/backfill`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Não foi possível recuperar as mensagens.");
      setNotice(
        `Recuperação concluída: ${data.processed} mensagem(ns) processada(s) nas últimas 24 horas.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível recuperar as mensagens.");
    } finally {
      setIsBackfilling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 text-center text-sm text-ink font-medium font-sans flex items-center justify-center gap-2">
        <Loader2 className="h-4.5 w-4.5 animate-spin text-ink" />
        <span>Carregando status do WhatsApp...</span>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="m-4 bubble border border-line bg-surface/20  p-6 text-center  relative overflow-hidden font-sans">
        {/* Subtle glow */}
        <div className="absolute -top-10 -left-10 w-24 h-24 bg-action/10 rounded-full  pointer-events-none" />

        <h3 className="mb-2 text-sm font-bold text-ink font-heading">Conectar WhatsApp</h3>
        <p className="mb-5 text-sm text-ink leading-relaxed">
          Nenhum WhatsApp conectado. Conecte seu celular para começar a receber e responder
          mensagens.
        </p>
        {error && <p className="mb-3 text-sm text-danger font-semibold">{error}</p>}
        <button
          type="button"
          onClick={() => void handleCreateAccount()}
          disabled={isCreating}
          className="w-full flex items-center justify-center gap-2 bubble    px-4 py-2.5 text-sm font-semibold text-ink  hover: hover: disabled:opacity-50 transition cursor-pointer font-heading tracking-wide"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Criando...</span>
            </>
          ) : (
            <>
              <QrCode className="h-4 w-4" />
              <span>Conectar Agora</span>
            </>
          )}
        </button>
      </div>
    );
  }

  const statusColors = {
    CONNECTED: "text-success bg-success/10 border-success/25",
    CONNECTING: "text-warning bg-warning/10 border-warning/25",
    DISCONNECTED: "text-ink bg-ink-soft/10 border-line",
    ERROR: "text-danger bg-danger/10 border-danger/25",
    PENDING: "text-ink bg-action/10 border-action/25",
  };

  const statusLabel = {
    CONNECTED: "Conectado",
    CONNECTING: "Conectando...",
    DISCONNECTED: "Desconectado",
    ERROR: "Erro de Conexão",
    PENDING: "Aguardando...",
  };

  return (
    <div className="m-4 bubble border border-line bg-surface/20  p-6  flex flex-col items-center relative overflow-hidden font-sans">
      {/* Background decoration */}
      <div className="absolute -top-12 -right-12 w-28 h-28 bg-line/20 rounded-full  pointer-events-none" />

      <div className="mb-5 flex w-full min-w-0 items-center justify-between gap-3">
        <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-ink font-heading">
          WhatsApp
        </h3>
        <span
          className={`shrink-0 whitespace-nowrap bubble border px-2 py-0.5 text-sm font-bold uppercase tracking-wider ${
            statusColors[account.status] || "text-ink bg-ink-soft/10 border-line"
          }`}
        >
          {statusLabel[account.status] || account.status}
        </span>
      </div>

      {error && (
        <p className="mb-3 w-full text-center text-sm text-danger font-semibold">{error}</p>
      )}

      {!isWhatsAppConnected(account.status) && qrCodeBase64 ? (
        <div className="mb-4 bubble bg-surface p-3.5 border border-line">
          <img
            src={
              qrCodeBase64.startsWith("data:")
                ? qrCodeBase64
                : `data:image/png;base64,${qrCodeBase64}`
            }
            alt="QR Code WhatsApp"
            className="h-44 w-44 object-contain"
          />
        </div>
      ) : !isWhatsAppConnected(account.status) ? (
        <div className="mb-4 flex flex-col h-44 w-44 items-center justify-center bubble border border-line bg-surface/65 p-4 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-ink mb-3" />
          <p className="text-sm text-ink leading-relaxed">Preparando QR Code...</p>
          {refreshCount >= 2 && (
            <p className="text-sm text-ink mt-2">Isso pode levar alguns segundos.</p>
          )}
        </div>
      ) : (
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-success/10 border border-success/25">
          <Wifi className="h-10 w-10 text-success" />
        </div>
      )}

      {!isWhatsAppConnected(account.status) && (
        <p className="mb-5 text-center text-sm text-ink leading-relaxed">
          Abra o WhatsApp no celular, vá em{" "}
          <strong className="text-ink">Aparelhos Conectados</strong> e escaneie o QR Code.
        </p>
      )}

      {notice && <p className="mb-3 w-full text-center text-sm text-success">{notice}</p>}

      <div className="w-full space-y-2">
        <button
          type="button"
          onClick={() => void handleRefreshStatus()}
          disabled={isRefreshing}
          className="w-full flex items-center justify-center gap-1.5 bubble border border-line bg-surface/40 px-4 py-2 text-sm font-semibold text-ink  hover:bg-line/40 disabled:opacity-50 transition cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          <span>{isRefreshing ? "Atualizando..." : "Atualizar Status"}</span>
        </button>

        {isWhatsAppConnected(account.status) && (
          <>
            <button
              type="button"
              onClick={() => void handleBackfill()}
              disabled={isBackfilling}
              className="w-full bubble border border-line bg-surface/40 px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50"
            >
              {isBackfilling ? "Recuperando mensagens..." : "Recuperar mensagens recentes"}
            </button>
            <button
              type="button"
              onClick={() => void handleDisconnect()}
              disabled={isDisconnecting}
              className="w-full flex items-center justify-center gap-1.5 bubble border border-danger/20 bg-danger/5 px-4 py-2 text-sm font-semibold text-danger  hover:border-danger/30 hover:bg-danger/10 disabled:opacity-50 transition cursor-pointer group"
            >
              <WifiOff className="h-3.5 w-3.5 transition-transform group-hover:scale-105" />
              <span>{isDisconnecting ? "Desconectando..." : "Desconectar"}</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => void handleReset()}
          disabled={isResetting}
          className="w-full bubble border border-danger/20 px-4 py-2 text-sm font-semibold text-danger disabled:opacity-50"
        >
          {isResetting ? "Recriando conexão..." : "Trocar número / recriar conexão"}
        </button>
      </div>
    </div>
  );
}
