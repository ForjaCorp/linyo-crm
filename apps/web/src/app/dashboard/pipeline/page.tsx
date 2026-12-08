"use client";

import { DiscardDealModal, type DiscardReason } from "@/components/kanban/DiscardDealModal";
import {
  type DealWithContact,
  KanbanBoard,
  type PipelineStage,
} from "@/components/kanban/KanbanBoard";
import { LostDealModal } from "@/components/kanban/LostDealModal";
import { useAuth } from "@/context/auth-context";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

interface BoardResult {
  pipeline: {
    id: string;
    name: string;
  };
  stages: PipelineStage[];
}

interface LostReason {
  id: string;
  name: string;
}

export default function PipelinePage() {
  const { apiFetch, activeWorkspace } = useAuth();
  const searchParams = useSearchParams();
  const focusedDealId = searchParams.get("dealId");

  const [board, setBoard] = useState<BoardResult | null>(null);
  const [lostReasons, setLostReasons] = useState<LostReason[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const boardRef = useRef<BoardResult | null>(null);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  const [lostModalState, setLostModalState] = useState<{
    isOpen: boolean;
    dealId: string | null;
    stageId: string | null;
  }>({ isOpen: false, dealId: null, stageId: null });

  const [discardModalState, setDiscardModalState] = useState<{
    isOpen: boolean;
    dealId: string | null;
  }>({ isOpen: false, dealId: null });

  const loadBoard = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;

      if (!silent) {
        setIsLoading(true);
        setBoardError(null);
      }
      try {
        const response = await apiFetch("/v1/pipelines/default/board");
        if (!response.ok) {
          throw new Error("Não foi possível carregar o funil.");
        }
        const data = await response.json();
        setBoard(data);
        setBoardError(null); // Clear board error on successful fetch
      } catch (err) {
        // Only set boardError if not silent or if we do not have a board rendered yet
        if (!silent || !boardRef.current) {
          setBoardError(err instanceof Error ? err.message : "Erro desconhecido");
        }
        console.error("Failed to load pipeline board:", err);
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [apiFetch],
  );

  const loadLostReasons = useCallback(async () => {
    try {
      const response = await apiFetch("/v1/lost-reasons");
      if (response.ok) {
        const data = await response.json();
        setLostReasons(data);
      }
    } catch (err) {
      console.error("Failed to load lost reasons:", err);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadBoard();
    loadLostReasons();
  }, [loadBoard, loadLostReasons]);

  useEffect(() => {
    if (!board || !focusedDealId) return;
    const card = document.getElementById(`deal-card-${focusedDealId}`);
    card?.scrollIntoView({ block: "center", behavior: "smooth" });
    card?.focus({ preventScroll: true });
  }, [board, focusedDealId]);

  const moveStage = async (
    dealId: string,
    pipelineStageId: string,
    lostReasonId?: string,
    lostReasonNote?: string,
  ) => {
    setActionError(null);
    const previousBoard = boardRef.current;

    // Optimistically move the deal in local board state
    setBoard((prev) => {
      if (!prev) return null;

      let movedDeal: DealWithContact | null = null;

      // Find and remove deal from its current stage
      const updatedStages = prev.stages.map((stage) => {
        const dealIndex = stage.deals.findIndex((d) => d.id === dealId);
        if (dealIndex !== -1) {
          movedDeal = { ...stage.deals[dealIndex], pipelineStageId };
          return {
            ...stage,
            deals: stage.deals.filter((d) => d.id !== dealId),
          };
        }
        return stage;
      });

      // Insert deal into the new stage
      if (movedDeal) {
        const dealToInsert: DealWithContact = movedDeal;
        return {
          ...prev,
          stages: updatedStages.map((stage) => {
            if (stage.id === pipelineStageId) {
              return {
                ...stage,
                deals: [...stage.deals, dealToInsert],
              };
            }
            return stage;
          }),
        };
      }

      return prev;
    });

    try {
      const response = await apiFetch(`/v1/deals/${dealId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ pipelineStageId, lostReasonId, lostReasonNote }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.message || "Não foi possível mover a oportunidade.");
      }
      await loadBoard({ silent: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erro ao mover oportunidade");
      setBoard(previousBoard);
      await loadBoard({ silent: true });
    }
  };

  const handleMoveStage = (
    dealId: string,
    newStageId: string,
    stageType: "OPEN" | "WON" | "LOST",
  ) => {
    if (stageType === "LOST") {
      setLostModalState({ isOpen: true, dealId, stageId: newStageId });
    } else {
      void moveStage(dealId, newStageId);
    }
  };

  const handleLostConfirm = (reasonId: string, note?: string) => {
    if (lostModalState.dealId && lostModalState.stageId) {
      void moveStage(lostModalState.dealId, lostModalState.stageId, reasonId, note);
    }
    setLostModalState({ isOpen: false, dealId: null, stageId: null });
  };

  const handleOpenDiscard = (dealId: string) => {
    setDiscardModalState({ isOpen: true, dealId });
  };

  const handleDiscardConfirm = async (reason: DiscardReason) => {
    const { dealId } = discardModalState;
    setDiscardModalState({ isOpen: false, dealId: null });

    if (!dealId) return;

    setActionError(null);

    // Optimistically remove the deal from local board state
    setBoard((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        stages: prev.stages.map((stage) => ({
          ...stage,
          deals: stage.deals.filter((deal) => deal.id !== dealId),
        })),
      };
    });

    try {
      const response = await apiFetch(`/v1/deals/${dealId}/discard`, {
        method: "PATCH",
        body: JSON.stringify({ reason }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.message || "Não foi possível descartar a oportunidade.");
      }
      setSuccessMessage("Oportunidade descartada com sucesso.");
      setTimeout(() => setSuccessMessage(null), 4000);
      await loadBoard({ silent: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erro ao descartar oportunidade");
      // Revert optimistic update on failure by pulling fresh state
      await loadBoard({ silent: true });
    }
  };

  return (
    <div className="flex h-[calc(100vh-140px)] flex-col space-y-4">
      <div className="flex-none">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
          {activeWorkspace?.name}
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-white">Funil de Vendas</h2>
        <p className="text-sm text-slate-400">
          Gerencie as oportunidades e feche negócios no {board?.pipeline?.name || "funil"}.
        </p>
      </div>

      {boardError && !board && (
        <div className="rounded-md border border-red-800 bg-red-900/40 p-4 text-sm text-red-200 shadow-sm flex-none">
          {boardError}
        </div>
      )}

      {actionError && (
        <div className="rounded-md border border-red-800 bg-red-900/40 p-4 text-sm text-red-200 shadow-sm flex-none flex items-center justify-between">
          <span role="alert">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs underline text-red-300 hover:text-red-200"
          >
            Fechar
          </button>
        </div>
      )}

      {successMessage && (
        <div className="rounded-md border border-emerald-800 bg-emerald-900/30 p-4 text-sm text-emerald-200 shadow-sm flex-none">
          {successMessage}
        </div>
      )}

      <div className="flex-1 overflow-hidden">
        {isLoading ? (
          <div className="flex h-full items-center justify-center rounded-xl border border-slate-800 bg-slate-900/50">
            <div className="flex flex-col items-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent mb-4" />
              <p className="text-sm text-slate-400">Carregando funil...</p>
            </div>
          </div>
        ) : board?.stages ? (
          <KanbanBoard
            stages={board.stages}
            onMoveStage={handleMoveStage}
            onDiscard={handleOpenDiscard}
          />
        ) : (
          <div className="flex h-full items-center justify-center rounded-xl border border-slate-800 bg-slate-900/50 text-slate-400">
            Nenhum funil encontrado.
          </div>
        )}
      </div>

      <LostDealModal
        isOpen={lostModalState.isOpen}
        lostReasons={lostReasons}
        onConfirm={handleLostConfirm}
        onCancel={() => setLostModalState({ isOpen: false, dealId: null, stageId: null })}
      />

      <DiscardDealModal
        isOpen={discardModalState.isOpen}
        onConfirm={(reason) => void handleDiscardConfirm(reason)}
        onCancel={() => setDiscardModalState({ isOpen: false, dealId: null })}
      />
    </div>
  );
}
