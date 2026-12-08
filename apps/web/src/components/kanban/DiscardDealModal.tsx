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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-soft/80  p-4">
      <div className="w-full max-w-md bubble border border-ink-soft bg-ink-soft ">
        <div className="border-b border-ink-soft px-6 py-4">
          <h3 className="text-lg font-bold text-ink">Descartar oportunidade</h3>
          <p className="mt-1 text-sm text-ink-soft">
            Ela sairá do funil e{" "}
            <span className="font-medium text-warning">não contará como perdida</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-ink-soft">Motivo do descarte *</span>
            <select
              required
              value={reason}
              onChange={(e) => setReason(e.target.value as DiscardReason | "")}
              className="h-10 w-full bubble border border-ink-soft bg-ink-soft px-3 text-ink outline-none focus:border-warning"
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

          <div className="bubble border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning/80">
            O histórico da oportunidade será preservado para auditoria.
          </div>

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
              disabled={!reason}
              className="bubble bg-warning px-4 py-2 text-sm font-semibold text-ink transition hover:bg-warning disabled:opacity-50"
            >
              Descartar oportunidade
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
