"use client";

import { useState } from "react";

export type DiscardReason =
  | "NOT_OPPORTUNITY"
  | "SPAM"
  | "PERSONAL"
  | "SUPPLIER"
  | "DUPLICATE"
  | "TEST"
  | "OTHER";

const DISCARD_REASON_LABELS: Record<DiscardReason, string> = {
  NOT_OPPORTUNITY: "Não era uma oportunidade",
  SPAM: "Spam / mensagem indesejada",
  PERSONAL: "Contato pessoal",
  SUPPLIER: "Fornecedor",
  DUPLICATE: "Oportunidade duplicada",
  TEST: "Teste",
  OTHER: "Outro motivo",
};

interface DiscardDealModalProps {
  isOpen: boolean;
  onConfirm: (reason: DiscardReason) => void;
  onCancel: () => void;
}

export function DiscardDealModal({ isOpen, onConfirm, onCancel }: DiscardDealModalProps) {
  const [reason, setReason] = useState<DiscardReason | "">("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    onConfirm(reason as DiscardReason);
    setReason("");
  };

  const handleCancel = () => {
    setReason("");
    onCancel();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 shadow-xl">
        <div className="border-b border-slate-800 px-6 py-4">
          <h3 className="text-lg font-bold text-white">Descartar oportunidade</h3>
          <p className="mt-1 text-sm text-slate-400">
            Ela sairá do funil e{" "}
            <span className="font-medium text-amber-300">não contará como perdida</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-300">Motivo do descarte *</span>
            <select
              required
              value={reason}
              onChange={(e) => setReason(e.target.value as DiscardReason | "")}
              className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-amber-500"
            >
              <option value="" disabled>
                Selecione um motivo
              </option>
              {(Object.entries(DISCARD_REASON_LABELS) as [DiscardReason, string][]).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>

          <div className="rounded-md border border-amber-900/40 bg-amber-900/10 px-4 py-3 text-xs text-amber-300/80">
            O histórico da oportunidade será preservado para auditoria.
          </div>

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
              disabled={!reason}
              className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
            >
              Descartar oportunidade
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
