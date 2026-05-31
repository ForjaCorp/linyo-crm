"use client";

import { useAuth } from "@/context/auth-context";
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
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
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
          setAccount(list[0]);
          accountStatusRef.current = list[0].status;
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

        if (accountStatusRef.current === "CONNECTED" || accountStatusRef.current === "ERROR") {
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

        if (updatedAccount.status === "CONNECTED") {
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

    if (accountStatus === "CONNECTED") {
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

    if (!isReady || !accountId || accountStatus === "CONNECTED") {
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

        if (updatedAccount?.status !== "CONNECTED") {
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

  if (isLoading) {
    return (
      <div className="p-4 text-center text-xs text-slate-500">Carregando status do WhatsApp...</div>
    );
  }

  if (!account) {
    return (
      <div className="m-4 rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center shadow-lg">
        <h3 className="mb-2 text-sm font-bold text-white">Conectar WhatsApp</h3>
        <p className="mb-4 text-xs text-slate-400">
          Nenhuma conta conectada. Conecte seu WhatsApp para enviar e receber mensagens.
        </p>
        {error && <p className="mb-3 text-xs text-red-400">{error}</p>}
        <button
          type="button"
          onClick={() => void handleCreateAccount()}
          disabled={isCreating}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 transition"
        >
          {isCreating ? "Criando..." : "Conectar Agora"}
        </button>
      </div>
    );
  }

  const statusColors = {
    CONNECTED: "text-emerald-400",
    CONNECTING: "text-yellow-400",
    DISCONNECTED: "text-slate-400",
    ERROR: "text-red-400",
    PENDING: "text-indigo-400",
  };

  const statusLabel = {
    CONNECTED: "Conectado",
    CONNECTING: "Conectando...",
    DISCONNECTED: "Desconectado",
    ERROR: "Erro",
    PENDING: "Pendente",
  };

  return (
    <div className="m-4 rounded-xl border border-slate-800 bg-slate-900/50 p-6 shadow-lg flex flex-col items-center">
      <div className="mb-4 flex w-full min-w-0 items-start justify-between gap-3">
        <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-white">WhatsApp</h3>
        <span
          className={`shrink-0 whitespace-nowrap text-xs font-bold uppercase tracking-wider ${statusColors[account.status] || "text-slate-400"}`}
        >
          {statusLabel[account.status] || account.status}
        </span>
      </div>

      {error && <p className="mb-3 w-full text-center text-xs text-red-400">{error}</p>}

      {account.status !== "CONNECTED" && qrCodeBase64 ? (
        <div className="mb-4 rounded-lg bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={
              qrCodeBase64.startsWith("data:")
                ? qrCodeBase64
                : `data:image/png;base64,${qrCodeBase64}`
            }
            alt="QR Code WhatsApp"
            className="h-48 w-48 object-contain"
          />
        </div>
      ) : account.status !== "CONNECTED" ? (
        <div className="mb-4 flex flex-col h-48 w-48 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 p-4 text-center">
          <p className="text-xs text-slate-400">
            Aguardando QR Code da Evolution. Se demorar, clique em Atualizar Status.
          </p>
          {refreshCount >= 2 && (
            <p className="text-[10px] text-yellow-500/80 mt-3">
              A Evolution local ainda não retornou o QR Code. Isso pode ser instabilidade do
              Baileys/infra local.
            </p>
          )}
        </div>
      ) : (
        <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500/20 border-4 border-emerald-500/30">
          <span className="text-4xl">✅</span>
        </div>
      )}

      {account.status !== "CONNECTED" && (
        <p className="mb-4 text-center text-xs text-slate-400">
          Abra o WhatsApp no seu celular, vá em "Aparelhos conectados" e escaneie o código acima.
        </p>
      )}

      <button
        type="button"
        onClick={() => void handleRefreshStatus()}
        disabled={isRefreshing}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-700 disabled:opacity-50 transition"
      >
        {isRefreshing ? "Atualizando..." : "Atualizar Status"}
      </button>

      {account.status === "CONNECTED" && (
        <button
          type="button"
          onClick={() => void handleDisconnect()}
          disabled={isDisconnecting}
          className="mt-3 w-full rounded-lg border border-slate-700 bg-transparent px-4 py-2 text-xs font-semibold text-slate-300 shadow-sm hover:border-slate-500 hover:bg-slate-800 disabled:opacity-50 transition"
        >
          {isDisconnecting ? "Desconectando..." : "Desconectar"}
        </button>
      )}
    </div>
  );
}
