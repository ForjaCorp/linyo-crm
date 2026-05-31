import { useAuth } from "@/context/auth-context";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DealWithContact } from "./KanbanBoard";

interface DealCardProps {
  deal: DealWithContact;
  stages: { id: string; name: string; stageType: "OPEN" | "WON" | "LOST" }[];
  onMoveStage: (dealId: string, newStageId: string, stageType: "OPEN" | "WON" | "LOST") => void;
  onDiscard: (dealId: string) => void;
}

export function DealCard({ deal, stages, onMoveStage, onDiscard }: DealCardProps) {
  const { apiFetch } = useAuth();
  const router = useRouter();
  const [chatLoading, setChatLoading] = useState(false);
  const [chatFeedback, setChatFeedback] = useState<string | null>(null);

  const handleStartChat = () => {
    const contactId = deal.contact.id;
    const phone = deal.contact.phoneE164;

    if (!phone) {
      setChatFeedback("Contato sem telefone!");
      setTimeout(() => setChatFeedback(null), 3000);
      return;
    }

    setChatLoading(true);
    setChatFeedback(null);

    apiFetch(`/v1/conversations?contactId=${contactId}&pageSize=1`)
      .then(async (res) => {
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
      })
      .catch(() => {
        router.push(`/dashboard/inbox?contactId=${contactId}&mode=start`);
      })
      .finally(() => {
        setChatLoading(false);
      });
  };

  const getDisplayName = () => {
    const title = deal.title?.trim() || "";
    if (!title || title.toLowerCase() === "nova oportunidade") {
      return deal.contact.name || "Oportunidade sem nome";
    }
    return title;
  };

  const displayName = getDisplayName();

  const formatCurrency = (value: number, currency = "BRL") => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(value);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "WON":
        return "bg-emerald-900/40 text-emerald-300 border-emerald-800";
      case "LOST":
        return "bg-red-900/40 text-red-300 border-red-800";
      default:
        return "bg-slate-800 text-slate-300 border-slate-700";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "OPEN":
        return "Aberto";
      case "WON":
        return "Ganho";
      case "LOST":
        return "Perdido";
      default:
        return status;
    }
  };

  const translateSource = (value: string | null | undefined, fallback: string) => {
    if (!value) return fallback;
    const map: Record<string, string> = {
      META_ADS: "Meta Ads",
      GOOGLE_ADS: "Google Ads",
      PAID_SOCIAL: "Social pago",
      PAID_SEARCH: "Busca paga",
      WHATSAPP: "WhatsApp",
      UNKNOWN: "Não informado",
      OTHER: "Outro",
    };
    return map[value] || value;
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-900 p-4 shadow-sm transition hover:border-slate-600">
      <div className="flex items-start justify-between">
        <h4 className="font-semibold text-slate-100 text-sm truncate" title={displayName}>
          {displayName}
        </h4>
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase border ${getStatusColor(deal.status)}`}
        >
          {getStatusText(deal.status)}
        </span>
      </div>

      <div className="text-xs text-slate-400 space-y-1">
        <div className="flex items-center justify-between gap-2" title="Telefone">
          <div className="flex items-center gap-2">
            <span>📞</span>
            <span className="font-mono">
              {deal.contact.phoneE164 || (
                <span className="text-slate-600 italic">Sem telefone</span>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={handleStartChat}
            disabled={chatLoading}
            className="text-emerald-400 hover:text-emerald-300 font-semibold transition flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0 text-[11px]"
          >
            {chatLoading ? (
              <span className="h-3 w-3 animate-spin rounded-full border border-emerald-400 border-t-transparent" />
            ) : (
              <span>💬 Conversar</span>
            )}
          </button>
        </div>
        {chatFeedback && (
          <div className="text-[10px] text-amber-400 font-medium bg-slate-950 border border-slate-800 rounded px-2 py-1 shadow-md">
            {chatFeedback}
          </div>
        )}
        {deal.contact.email && (
          <div className="flex items-center gap-2 truncate" title="Email">
            <span>✉️</span>
            <span className="truncate">{deal.contact.email}</span>
          </div>
        )}
        <div className="flex items-center gap-2 truncate" title="Origem / Canal">
          <span>🌍</span>
          <span className="truncate">
            {translateSource(deal.sourcePlatform, "Desconhecida")} /{" "}
            {translateSource(deal.sourceChannel, "Desconhecido")}
          </span>
        </div>
        {deal.value != null && (
          <div className="flex items-center gap-2 text-indigo-300 font-medium mt-1">
            <span>💰</span>
            <span>{formatCurrency(deal.value, deal.currency || "BRL")}</span>
          </div>
        )}
      </div>

      <div className="mt-2 border-t border-slate-800 pt-3">
        <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">
          Mover para etapa:
          <select
            value={deal.pipelineStageId}
            onChange={(e) => {
              const newStageId = e.target.value;
              if (newStageId === deal.pipelineStageId) return;
              const newStage = stages.find((s) => s.id === newStageId);
              if (newStage) {
                onMoveStage(deal.id, newStageId, newStage.stageType);
              }
            }}
            className="w-full mt-1 h-8 rounded border border-slate-700 bg-slate-950 px-2 text-xs text-white outline-none focus:border-indigo-500"
          >
            {stages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => onDiscard(deal.id)}
          className="mt-2 w-full flex items-center justify-center gap-1.5 rounded border border-amber-900/50 bg-amber-900/10 px-3 py-1.5 text-[11px] font-medium text-amber-400 transition hover:bg-amber-900/20 hover:border-amber-700"
          title="Descartar oportunidade (não conta como perdida)"
        >
          <span>🗑</span>
          Descartar oportunidade
        </button>
      </div>
    </div>
  );
}
