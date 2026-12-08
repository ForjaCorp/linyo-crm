import { useAuth } from "@/context/auth-context";
import { useDraggable } from "@dnd-kit/core";
import {
  CircleDollarSign,
  Globe,
  GripVertical,
  Mail,
  MessageSquare,
  Phone,
  Trash2,
} from "lucide-react";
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
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useDraggable({ id: deal.id });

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
        return "bg-emerald-950/45 text-emerald-400 border-emerald-500/25";
      case "LOST":
        return "bg-red-950/45 text-red-400 border-red-500/25";
      default:
        return "bg-brand-purple-dark/65 text-brand-white-muted border-border-brand/40";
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
    <div
      ref={setNodeRef}
      style={
        transform
          ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 1 }
          : undefined
      }
      className={`flex flex-col gap-3.5 rounded-xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-4 shadow-md transition hover:border-brand-orange/45 hover:bg-brand-purple/35 font-sans relative overflow-hidden group ${isDragging ? "opacity-40" : ""}`}
    >
      {/* Glow on hover */}
      <div className="absolute top-0 right-0 w-16 h-16 bg-brand-orange/5 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Arrastar oportunidade ${displayName}`}
            className="shrink-0 cursor-grab touch-none rounded p-1 text-brand-white-muted hover:text-brand-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-orange active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" aria-hidden="true" />
          </button>
          <h4
            className="font-heading font-bold text-brand-white text-sm truncate leading-tight"
            title={displayName}
          >
            {displayName}
          </h4>
        </div>
        <span
          className={`px-2 py-0.5 rounded-lg text-[9px] font-bold tracking-wider uppercase border shrink-0 ${getStatusColor(deal.status)}`}
        >
          {getStatusText(deal.status)}
        </span>
      </div>

      <div className="text-xs text-brand-white-muted space-y-2">
        <div className="flex items-center justify-between gap-2" title="Telefone">
          <div className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 text-brand-purple-muted" />
            <span className="font-mono text-brand-white">
              {deal.contact.phoneE164 || (
                <span className="text-brand-purple-muted italic">Sem telefone</span>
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
              <>
                <MessageSquare className="h-3 w-3" />
                <span>Conversar</span>
              </>
            )}
          </button>
        </div>
        {chatFeedback && (
          <div className="text-[10px] text-brand-yellow font-medium bg-brand-purple-dark border border-border-brand/40 rounded-lg px-2.5 py-1.5 shadow-md">
            {chatFeedback}
          </div>
        )}
        {deal.contact.email && (
          <div className="flex items-center gap-2 truncate" title="E-mail">
            <Mail className="h-3.5 w-3.5 text-brand-purple-muted shrink-0" />
            <span className="truncate text-brand-white">{deal.contact.email}</span>
          </div>
        )}
        <div className="flex items-center gap-2 truncate" title="Origem / Canal">
          <Globe className="h-3.5 w-3.5 text-brand-purple-muted shrink-0" />
          <span className="truncate text-brand-white">
            {translateSource(deal.sourcePlatform, "Desconhecida")} /{" "}
            {translateSource(deal.sourceChannel, "Desconhecido")}
          </span>
        </div>
        {deal.value != null && (
          <div className="flex items-center gap-2 text-brand-yellow font-semibold mt-1">
            <CircleDollarSign className="h-3.5 w-3.5 text-brand-yellow shrink-0" />
            <span>{formatCurrency(deal.value, deal.currency || "BRL")}</span>
          </div>
        )}
      </div>

      <div className="mt-1 border-t border-border-brand/40 pt-3">
        <label className="text-[10px] uppercase font-bold tracking-wider text-brand-purple-muted mb-1 block">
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
            className="w-full mt-1.5 h-8 rounded-lg border border-border-brand bg-brand-purple-dark/80 px-2 text-xs text-brand-white outline-none focus:border-brand-orange transition-colors"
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
          className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-lg border border-brand-purple-muted/20 bg-brand-purple/20 px-3 py-1.5 text-[11px] font-semibold text-brand-white-muted transition hover:bg-brand-purple-light/35 hover:text-brand-white hover:border-brand-purple-muted/40 cursor-pointer group"
          title="Descartar oportunidade (não conta como perdida)"
        >
          <Trash2 className="h-3.5 w-3.5 transition-transform group-hover:scale-105" />
          <span>Descartar oportunidade</span>
        </button>
      </div>
    </div>
  );
}
