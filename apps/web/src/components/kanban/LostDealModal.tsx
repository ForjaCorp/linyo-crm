import { useState } from "react";

interface LostReason {
  id: string;
  name: string;
}

interface LostDealModalProps {
  isOpen: boolean;
  lostReasons: LostReason[];
  onConfirm: (reasonId: string, note?: string) => void;
  onCancel: () => void;
}

export function LostDealModal({ isOpen, lostReasons, onConfirm, onCancel }: LostDealModalProps) {
  const [reasonId, setReasonId] = useState("");
  const [note, setNote] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonId) return;
    onConfirm(reasonId, note);
    setReasonId("");
    setNote("");
  };

  const handleCancel = () => {
    setReasonId("");
    setNote("");
    onCancel();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-soft/80  p-4">
      <div className="w-full max-w-md bubble border border-ink-soft bg-ink-soft ">
        <div className="border-b border-ink-soft px-6 py-4">
          <h3 className="text-lg font-bold text-ink">Marcar como Perdido</h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink-soft">Motivo da perda *</span>
            <select
              required
              value={reasonId}
              onChange={(e) => setReasonId(e.target.value)}
              className="h-10 w-full bubble border border-ink-soft bg-ink-soft px-3 text-ink outline-none focus:border-danger"
            >
              <option value="" disabled>
                Selecione um motivo
              </option>
              {lostReasons.map((reason) => (
                <option key={reason.id} value={reason.id}>
                  {reason.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink-soft">Observação adicional (opcional)</span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bubble border border-ink-soft bg-ink-soft px-3 py-2 text-ink outline-none focus:border-danger"
              placeholder="Ex: Achou muito caro..."
            />
          </label>

          <div className="mt-6 flex justify-end gap-3 pt-2 border-t border-ink-soft">
            <button
              type="button"
              onClick={handleCancel}
              className="bubble border border-ink-soft px-4 py-2 text-sm font-medium text-ink-soft hover:bg-ink-soft"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!reasonId}
              className="bubble bg-danger px-4 py-2 text-sm font-semibold text-ink transition hover:bg-danger disabled:opacity-50"
            >
              Confirmar perda
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
