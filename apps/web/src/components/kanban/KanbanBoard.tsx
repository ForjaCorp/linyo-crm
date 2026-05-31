import { DealCard } from "./DealCard";

export interface DealWithContact {
  id: string;
  status: string;
  pipelineStageId: string;
  title: string | null;
  value: number | null;
  currency: string | null;
  sourcePlatform: string | null;
  sourceChannel: string | null;
  contact: {
    id: string;
    name: string;
    phoneE164: string;
    email: string | null;
  };
}

export interface PipelineStage {
  id: string;
  name: string;
  stageType: "OPEN" | "WON" | "LOST";
  deals: DealWithContact[];
}

export interface KanbanBoardProps {
  stages: PipelineStage[];
  onMoveStage: (dealId: string, newStageId: string, stageType: "OPEN" | "WON" | "LOST") => void;
  onDiscard: (dealId: string) => void;
}

export function KanbanBoard({ stages, onMoveStage, onDiscard }: KanbanBoardProps) {
  const stageOptions = stages.map((s) => ({ id: s.id, name: s.name, stageType: s.stageType }));

  return (
    <div className="flex h-full w-full gap-4 overflow-x-auto pb-4">
      {stages.map((stage) => (
        <div
          key={stage.id}
          className="flex h-full w-80 shrink-0 flex-col rounded-xl border border-slate-800 bg-slate-900/50 flex-none"
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 bg-slate-900/80 rounded-t-xl">
            <h3 className="font-semibold text-slate-200">{stage.name}</h3>
            <span className="flex h-6 items-center justify-center rounded-full bg-slate-800 px-2.5 text-xs font-medium text-slate-400">
              {stage.deals.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {stage.deals.length === 0 ? (
              <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-700/50 text-xs text-slate-500">
                Nenhuma oportunidade
              </div>
            ) : (
              stage.deals.map((deal) => (
                <DealCard
                  key={deal.id}
                  deal={deal}
                  stages={stageOptions}
                  onMoveStage={onMoveStage}
                  onDiscard={onDiscard}
                />
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
