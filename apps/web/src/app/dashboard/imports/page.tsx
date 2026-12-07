"use client";

import { useAuth } from "@/context/auth-context";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type UploadResult = { id: string; fileName: string; headers: string[]; totalRows: number };
type ImportItem = {
  id: string;
  fileName: string;
  status: string;
  totalRows: number;
  processedRows: number;
  successCount: number;
  errorCount: number;
  duplicateCount: number;
  createdAt: string;
};
type MappingField =
  | "phone"
  | "name"
  | "email"
  | "source"
  | "campaign"
  | "tags"
  | "notes"
  | "dealValue";
const fields: Array<{ key: MappingField; label: string; required?: boolean }> = [
  { key: "phone", label: "Telefone", required: true },
  { key: "name", label: "Nome" },
  { key: "email", label: "E-mail" },
  { key: "source", label: "Origem" },
  { key: "campaign", label: "Campanha" },
  { key: "tags", label: "Tags (separadas por vírgula ou ponto e vírgula)" },
  { key: "notes", label: "Observação" },
  { key: "dealValue", label: "Valor da oportunidade" },
];
const statusLabel: Record<string, string> = {
  UPLOADED: "Aguardando confirmação",
  PROCESSING: "Processando",
  COMPLETED: "Concluída",
  FAILED: "Falhou",
};

export default function ImportsPage() {
  const { apiFetch } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<UploadResult | null>(null);
  const [mapping, setMapping] = useState<Partial<Record<MappingField, string>>>({});
  const [createDeals, setCreateDeals] = useState(false);
  const [preview, setPreview] = useState<{
    totalRows: number;
    validRows: number;
    newCount: number;
    existingCount: number;
    duplicateCount: number;
    errorCount: number;
  } | null>(null);
  const [imports, setImports] = useState<ImportItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadImports = useCallback(async () => {
    const response = await apiFetch("/v1/imports");
    if (response.ok) setImports((await response.json()) as ImportItem[]);
  }, [apiFetch]);

  useEffect(() => {
    void loadImports();
  }, [loadImports]);
  useEffect(() => {
    if (!imports.some((item) => item.status === "PROCESSING")) return;
    const timer = setInterval(() => {
      void loadImports();
    }, 2500);
    return () => clearInterval(timer);
  }, [imports, loadImports]);

  async function submitFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const data = new FormData();
      data.append("file", file);
      const response = await apiFetch("/v1/imports/upload", { method: "POST", body: data });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Não foi possível enviar a planilha.");
      const uploaded = body as UploadResult;
      setUpload(uploaded);
      const guessed: Partial<Record<MappingField, string>> = {};
      for (const item of fields) {
        const match = uploaded.headers.find(
          (header) =>
            header.trim().toLocaleLowerCase("pt-BR") === item.key.toLocaleLowerCase("pt-BR") ||
            header.trim().toLocaleLowerCase("pt-BR") === item.label.toLocaleLowerCase("pt-BR"),
        );
        if (match) guessed[item.key] = match;
      }
      setMapping(guessed);
      setPreview(null);
      await loadImports();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao enviar planilha.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMapping() {
    if (!upload || !mapping.phone) return;
    setBusy(true);
    setError(null);
    try {
      const response = await apiFetch(`/v1/imports/${upload.id}/mapping`, {
        method: "PATCH",
        body: JSON.stringify({ mapping, createDeals }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Não foi possível validar as colunas.");
      setPreview(body as typeof preview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao validar colunas.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if (!upload) return;
    setBusy(true);
    setError(null);
    try {
      const response = await apiFetch(`/v1/imports/${upload.id}/confirm`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Não foi possível iniciar a importação.");
      setUpload(null);
      setFile(null);
      setPreview(null);
      await loadImports();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao iniciar importação.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-orange">Contatos</p>
        <h1 className="mt-1 font-heading text-3xl font-bold">Importar planilha</h1>
        <p className="mt-2 text-sm text-brand-white-muted">
          Envie CSV ou XLSX de até 10 MiB e 50 mil linhas. A planilha serve para organizar leads;
          não envia mensagens.
        </p>
      </header>
      <section className="rounded-2xl border border-border-brand bg-brand-purple/20 p-6">
        <form onSubmit={submitFile} className="flex flex-wrap items-end gap-3">
          <label className="min-w-64 flex-1 text-sm font-semibold">
            Arquivo CSV ou XLSX
            <input
              aria-label="Arquivo CSV ou XLSX"
              type="file"
              accept=".csv,.xlsx"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="mt-2 block w-full text-sm text-brand-white-muted file:mr-3 file:rounded-lg file:border-0 file:bg-brand-orange file:px-4 file:py-2 file:font-bold file:text-white"
            />
          </label>
          <button
            type="submit"
            disabled={!file || busy}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-orange px-4 py-2.5 text-sm font-bold disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Enviar arquivo
          </button>
        </form>
        {upload && (
          <div className="mt-6 border-t border-border-brand pt-5">
            <p className="flex items-center gap-2 text-sm">
              <FileSpreadsheet className="h-4 w-4 text-brand-orange" />
              {upload.fileName} · {upload.totalRows} linhas
            </p>
            <h2 className="mt-4 font-heading text-lg font-bold">Mapeie as colunas</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {fields.map(({ key, label, required }) => (
                <label key={key} className="text-sm">
                  {label}
                  {required ? " *" : " (opcional)"}
                  <select
                    value={mapping[key] ?? ""}
                    onChange={(event) =>
                      setMapping((current) => ({
                        ...current,
                        [key]: event.target.value || undefined,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-border-brand bg-brand-purple-dark px-3 py-2"
                  >
                    <option value="">Não importar</option>
                    {upload.headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={createDeals}
                onChange={(event) => setCreateDeals(event.target.checked)}
              />
              Criar oportunidades para os contatos importados
            </label>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!mapping.phone || busy}
                onClick={() => void saveMapping()}
                className="rounded-xl border border-border-brand px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Validar e ver prévia
              </button>
              {preview && (
                <button
                  type="button"
                  disabled={busy || preview.validRows < 1}
                  onClick={() => void confirmImport()}
                  className="rounded-xl bg-brand-orange px-4 py-2 text-sm font-bold disabled:opacity-50"
                >
                  Confirmar importação
                </button>
              )}
            </div>
            {preview && (
              <p className="mt-3 text-sm text-brand-white-muted">
                {preview.validRows} válidas · {preview.newCount} novos contatos ·{" "}
                {preview.existingCount} existentes · {preview.duplicateCount} duplicadas ·{" "}
                {preview.errorCount} com erro
              </p>
            )}
          </div>
        )}
      </section>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200"
        >
          {error}
        </p>
      )}
      <section className="overflow-hidden rounded-2xl border border-border-brand bg-brand-purple/20">
        <h2 className="border-b border-border-brand p-5 font-heading text-lg font-bold">
          Histórico de importações
        </h2>
        {imports.length === 0 ? (
          <p className="p-5 text-sm text-brand-white-muted">Nenhuma importação ainda.</p>
        ) : (
          <ul className="divide-y divide-border-brand">
            {imports.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold">{item.fileName}</p>
                  <p className="mt-1 text-xs text-brand-white-muted">
                    {statusLabel[item.status] ?? item.status} · {item.processedRows}/
                    {item.totalRows} linhas · {item.successCount} sucessos · {item.errorCount} erros
                    · {item.duplicateCount} duplicadas
                  </p>
                </div>
                {item.errorCount + item.duplicateCount > 0 && (
                  <a
                    href={`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"}/v1/imports/${item.id}/errors.csv`}
                    onClick={(event) => {
                      event.preventDefault();
                      void apiFetch(`/v1/imports/${item.id}/errors.csv`).then(async (response) => {
                        if (!response.ok) throw new Error("Não foi possível baixar o relatório.");
                        const blob = await response.blob();
                        const link = document.createElement("a");
                        link.href = URL.createObjectURL(blob);
                        link.download = `import-${item.id}-errors.csv`;
                        link.click();
                        URL.revokeObjectURL(link.href);
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-border-brand px-3 py-2 text-xs font-semibold"
                  >
                    <Download className="h-4 w-4" />
                    Baixar erros
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
