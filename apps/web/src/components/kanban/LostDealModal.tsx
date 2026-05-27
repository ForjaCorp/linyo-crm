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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 shadow-xl">
        <div className="border-b border-slate-800 px-6 py-4">
          <h3 className="text-lg font-bold text-white">Marcar como Perdido</h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-300">Motivo da perda *</span>
            <select
              required
              value={reasonId}
              onChange={(e) => setReasonId(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-red-500"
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
            <span className="font-medium text-slate-300">Observação adicional (opcional)</span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-red-500"
              placeholder="Ex: Achou muito caro..."
            />
          </label>

          <div className="mt-6 flex justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!reasonId}
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              Confirmar perda
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
