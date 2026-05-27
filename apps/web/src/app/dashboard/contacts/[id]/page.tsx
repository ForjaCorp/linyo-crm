"use client";

import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

interface ContactDetail {
  id: string;
  workspaceId: string;
  name: string;
  phoneE164: string;
  email: string | null;
  originalSource: string | null;
  lastSource: string | null;
  firstLeadEventId: string | null;
  lastLeadEventId: string | null;
  ownerId: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  lastInteractionAt: string | null;
}

interface ApiErrorResponse {
  message?: string | string[];
}

export default function ContactDetailPage() {
  const { apiFetch, activeWorkspace } = useAuth();
  const params = useParams<{ id: string }>();
  const [contact, setContact] = useState<ContactDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadContact() {
      setIsLoading(true);
      setError(null);

      try {
        const response = await apiFetch(`/v1/contacts/${params.id}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as ContactDetail | ApiErrorResponse;

        if (!response.ok) {
          const message =
            typeof data === "object" && data !== null && "message" in data
              ? Array.isArray(data.message)
                ? data.message.join(", ")
                : data.message
              : undefined;
          throw new Error(message || "Não foi possível carregar o contato.");
        }

        setContact(data as ContactDetail);
      } catch (loadError) {
        if (controller.signal.aborted) {
          return;
        }

        setError(loadError instanceof Error ? loadError.message : "Erro ao carregar contato.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadContact();

    return () => {
      controller.abort();
    };
  }, [apiFetch, params.id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
            Detalhe do contato
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-white">
            {contact?.name || "Carregando contato"}
          </h2>
          <p className="text-sm text-slate-400">
            Dados principais do contato dentro do workspace ativo.
          </p>
        </div>

        <Link className="text-sm text-indigo-300 underline" href="/dashboard/contacts">
          Voltar para contatos
        </Link>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm">
        {isLoading ? (
          <div className="py-10 text-center text-sm text-slate-400">Carregando contato...</div>
        ) : error ? (
          <div className="rounded-md border border-red-800 bg-red-900/40 p-3 text-sm text-red-200">
            {error}
          </div>
        ) : !contact ? (
          <div className="py-10 text-center text-sm text-slate-400">Contato não encontrado.</div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            <DetailField label="Nome" value={contact.name} />
            <DetailField label="Telefone" value={contact.phoneE164} mono />
            <DetailField label="Email" value={contact.email || "-"} />
            <DetailField
              label="Workspace ID"
              value={activeWorkspace?.id || contact.workspaceId}
              mono
            />
            <DetailField label="Origem original" value={contact.originalSource || "-"} />
            <DetailField label="Última origem" value={contact.lastSource || "-"} />
            <DetailField label="Owner ID" value={contact.ownerId || "-"} mono />
            <DetailField label="Criado por" value={contact.createdById || "-"} mono />
            <DetailField label="Primeiro lead event" value={contact.firstLeadEventId || "-"} mono />
            <DetailField label="Ultimo lead event" value={contact.lastLeadEventId || "-"} mono />
            <DetailField
              label="Criado em"
              value={new Date(contact.createdAt).toLocaleString("pt-BR")}
            />
            <DetailField
              label="Atualizado em"
              value={new Date(contact.updatedAt).toLocaleString("pt-BR")}
            />
            <DetailField
              label="Última interação"
              value={
                contact.lastInteractionAt
                  ? new Date(contact.lastInteractionAt).toLocaleString("pt-BR")
                  : "-"
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

function DetailField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-2 break-all text-sm leading-6 text-slate-100 ${mono ? "font-mono" : ""}`}>
        {value}
      </div>
    </div>
  );
}
