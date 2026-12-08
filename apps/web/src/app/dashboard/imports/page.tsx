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
type TagOption = { id: string; name: string };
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
  const [availableTags, setAvailableTags] = useState<TagOption[]>([]);
  const [bulkTagIds, setBulkTagIds] = useState<string[]>([]);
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
    void apiFetch("/v1/contacts/tags").then(async (response) => {
      if (response.ok) setAvailableTags((await response.json()) as TagOption[]);
    });
  }, [apiFetch]);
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
      setBulkTagIds([]);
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
        body: JSON.stringify({ mapping, createDeals, bulkTagIds }),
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
        <p className="text-sm font-bold uppercase tracking-widest text-ink">Contatos</p>
        <h1 className="mt-1 font-heading text-3xl font-bold">Importar planilha</h1>
        <p className="mt-2 text-sm text-ink">
          Envie CSV ou XLSX de até 10 MiB e 50 mil linhas. A planilha serve para organizar leads;
          não envia mensagens.
        </p>
      </header>
      <section className="bubble border border-line bg-surface/20 p-6">
        <form onSubmit={submitFile} className="flex flex-wrap items-end gap-3">
          <label className="min-w-64 flex-1 text-sm font-semibold">
            Arquivo CSV ou XLSX
            <input
              aria-label="Arquivo CSV ou XLSX"
              type="file"
              accept=".csv,.xlsx"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="mt-2 block w-full text-sm text-ink file:mr-3 file:bubble file:border-0 file:bg-action file:px-4 file:py-2 file:font-bold file:text-ink"
            />
          </label>
          <button
            type="submit"
            disabled={!file || busy}
            className="inline-flex items-center gap-2 bubble bg-action px-4 py-2.5 text-sm font-bold disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Enviar arquivo
          </button>
        </form>
        {upload && (
          <div className="mt-6 border-t border-line pt-5">
            <p className="flex items-center gap-2 text-sm">
              <FileSpreadsheet className="h-4 w-4 text-ink" />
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
                    onChange={(event) => {
                      setMapping((current) => ({
                        ...current,
                        [key]: event.target.value || undefined,
                      }));
                      setPreview(null);
                    }}
                    className="mt-1 block w-full bubble border border-line bg-canvas px-3 py-2"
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
                onChange={(event) => {
                  setCreateDeals(event.target.checked);
                  setPreview(null);
                }}
              />
              Criar oportunidades para os contatos importados
            </label>
            {availableTags.length > 0 && (
              <fieldset className="mt-4">
                <legend className="text-sm font-semibold">
                  Aplicar estas tags a toda a importação
                </legend>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                  {availableTags.map((tag) => (
                    <label key={tag.id} className="flex min-h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={bulkTagIds.includes(tag.id)}
                        onChange={(event) => {
                          setBulkTagIds((current) =>
                            event.target.checked
                              ? [...current, tag.id]
                              : current.filter((id) => id !== tag.id),
                          );
                          setPreview(null);
                        }}
                      />
                      {tag.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!mapping.phone || busy}
                onClick={() => void saveMapping()}
                className="bubble border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Validar e ver prévia
              </button>
              {preview && (
                <button
                  type="button"
                  disabled={busy || preview.validRows < 1}
                  onClick={() => void confirmImport()}
                  className="bubble bg-action px-4 py-2 text-sm font-bold disabled:opacity-50"
                >
                  Confirmar importação
                </button>
              )}
            </div>
            {preview && (
              <p className="mt-3 text-sm text-ink">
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
          className="bubble border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
        >
          {error}
        </p>
      )}
      <section className="overflow-hidden bubble border border-line bg-surface/20">
        <h2 className="border-b border-line p-5 font-heading text-lg font-bold">
          Histórico de importações
        </h2>
        {imports.length === 0 ? (
          <p className="p-5 text-sm text-ink">Nenhuma importação ainda.</p>
        ) : (
          <ul className="divide-y divide-line">
            {imports.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold">{item.fileName}</p>
                  <p className="mt-1 text-sm text-ink">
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
                    className="inline-flex items-center gap-1 bubble border border-line px-3 py-2 text-sm font-semibold"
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
