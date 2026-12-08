import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  defaultKeyboardCoordinateGetter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { ReactNode } from "react";
import { useRef } from "react";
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
  const keyboardCoordinateGetter: KeyboardCoordinateGetter = (
    event,
    { active, currentCoordinates, context },
  ) => {
    if (event.code !== "ArrowLeft" && event.code !== "ArrowRight") {
      return defaultKeyboardCoordinateGetter(event, { active, context, currentCoordinates });
    }

    // `over` is still empty right after pickup, so fall back to the card's own column.
    const currentIndex = stages.findIndex((stage) =>
      context.over ? stage.id === context.over.id : stage.deals.some((deal) => deal.id === active),
    );
    const direction = event.code === "ArrowRight" ? 1 : -1;
    const target = stages[currentIndex + direction];
    const targetRect = target && context.droppableRects.get(target.id);
    const activeRect = context.draggingNodeRect;

    if (!targetRect || !activeRect) return;
    return {
      x: targetRect.left + (targetRect.width - activeRect.width) / 2,
      y: targetRect.top + (targetRect.height - activeRect.height) / 2,
    };
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinateGetter }),
  );
  const isKeyboardDrag = useRef(false);
  const collisionDetection = (args: Parameters<typeof closestCenter>[0]) => {
    if (isKeyboardDrag.current) return closestCenter(args);
    const pointerCollisions = pointerWithin(args);
    return pointerCollisions.length ? pointerCollisions : closestCenter(args);
  };

  const getDealName = (dealId: string) => {
    const deal = stages
      .flatMap((stage) => stage.deals)
      .find((candidate) => candidate.id === dealId);
    return deal?.title || deal?.contact.name || "oportunidade";
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    isKeyboardDrag.current = false;
    if (!over || active.id === over.id) return;

    const stage = stages.find((candidate) => candidate.id === over.id);
    if (stage) onMoveStage(String(active.id), stage.id, stage.stageType);
  };

  const announcements: Announcements = {
    onDragStart({ active }) {
      return `${getDealName(String(active.id))} selecionada. Use as setas para escolher uma etapa.`;
    },
    onDragOver({ active, over }) {
      const stage = stages.find((candidate) => candidate.id === over?.id);
      return stage
        ? `${getDealName(String(active.id))} sobre a etapa ${stage.name}.`
        : `${getDealName(String(active.id))} fora de uma etapa.`;
    },
    onDragEnd({ active, over }) {
      const stage = stages.find((candidate) => candidate.id === over?.id);
      return stage
        ? `${getDealName(String(active.id))} solta na etapa ${stage.name}. Salvando alteração.`
        : `${getDealName(String(active.id))} não foi movida.`;
    },
    onDragCancel({ active }) {
      return `Movimentação de ${getDealName(String(active.id))} cancelada.`;
    },
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={({ activatorEvent }) => {
        isKeyboardDrag.current = activatorEvent.type === "keydown";
      }}
      onDragCancel={() => {
        isKeyboardDrag.current = false;
      }}
      onDragEnd={handleDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Para mover a oportunidade, pressione Espaço ou Enter. Use as setas para escolher uma etapa e pressione Espaço ou Enter para soltar. Pressione Escape para cancelar.",
        },
      }}
    >
      <div className="flex h-full w-full gap-4 overflow-x-auto pb-4 font-sans">
        {stages.map((stage) => (
          <KanbanColumn key={stage.id} stage={stage}>
            {stage.deals.map((deal) => (
              <div key={deal.id} id={`deal-card-${deal.id}`} tabIndex={-1}>
                <DealCard
                  deal={deal}
                  stages={stageOptions}
                  onMoveStage={onMoveStage}
                  onDiscard={onDiscard}
                />
              </div>
            ))}
          </KanbanColumn>
        ))}
      </div>
    </DndContext>
  );
}

function KanbanColumn({
  stage,
  children,
}: {
  stage: PipelineStage;
  children: ReactNode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: stage.id });

  return (
    <div
      ref={setNodeRef}
      data-stage-id={stage.id}
      className={`flex h-full w-80 shrink-0 flex-col rounded-2xl border bg-brand-purple/10 backdrop-blur-md flex-none transition-colors ${
        isOver ? "border-brand-orange bg-brand-orange/10" : "border-border-brand"
      }`}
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
          children
        )}
      </div>
    </div>
  );
}
