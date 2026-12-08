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
    <div className="flex h-full w-full gap-4 overflow-x-auto pb-4 font-sans">
      {stages.map((stage) => (
        <div
          key={stage.id}
          className="flex h-full w-80 shrink-0 flex-col rounded-2xl border border-border-brand bg-brand-purple/10 backdrop-blur-md flex-none"
        >
          <div className="flex items-center justify-between border-b border-border-brand px-4 py-3.5 bg-brand-purple/30 rounded-t-2xl">
            <h3 className="font-heading font-bold text-sm text-brand-white tracking-tight">
              {stage.name}
            </h3>
            <span className="flex h-5 items-center justify-center rounded-lg bg-brand-purple-dark px-2 py-0.5 border border-border-brand/40 text-[10px] font-mono font-bold text-brand-orange">
              {stage.deals.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {stage.deals.length === 0 ? (
              <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-border-brand/35 text-xs text-brand-white-muted italic">
                Nenhuma oportunidade
              </div>
            ) : (
              stage.deals.map((deal) => (
                <div key={deal.id} id={`deal-card-${deal.id}`} tabIndex={-1}>
                  <DealCard
                    deal={deal}
                    stages={stageOptions}
                    onMoveStage={onMoveStage}
                    onDiscard={onDiscard}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
