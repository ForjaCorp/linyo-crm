"use client";

import { ContactActivity } from "@/components/ContactActivity";
import { useAuth } from "@/context/auth-context";
import { ArrowLeft, Calendar, Clock, Globe, Loader2, Mail, Phone, User } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

interface ContactDetail {
  id: string;
  workspaceId: string;
  name: string;
  phoneE164: string | null;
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
    <div className="space-y-6 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-ink">Contato</p>
          <h2 className="font-heading text-3xl font-bold tracking-tight text-ink">
            {contact?.name || "Carregando..."}
          </h2>
          <p className="text-sm text-ink">
            Informações do contato na empresa{" "}
            <strong className="text-ink">{activeWorkspace?.name}</strong>.
          </p>
        </div>

        <Link
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-ink transition"
          href="/dashboard/contacts"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para contatos</span>
        </Link>
      </div>

      <div className="bubble border border-line bg-surface/20  p-6  relative overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-sm text-ink font-medium flex items-center justify-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-ink" />
            <span>Carregando contato...</span>
          </div>
        ) : error ? (
          <div className="bubble border border-danger/20 bg-danger/5 p-4.5 text-sm text-danger">
            {error}
          </div>
        ) : !contact ? (
          <div className="py-16 text-center text-sm text-ink italic">Contato não encontrado.</div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            <DetailField
              label="Nome"
              value={contact.name}
              icon={<User className="h-4 w-4 text-ink" />}
            />
            <DetailField
              label="Telefone"
              value={contact.phoneE164 || "Número oculto"}
              icon={<Phone className="h-4 w-4 text-ink" />}
              mono
            />
            <DetailField
              label="Email"
              value={contact.email || "Não informado"}
              icon={<Mail className="h-4 w-4 text-ink" />}
            />
            <DetailField
              label="Origem original"
              value={contact.originalSource || "Não informado"}
              icon={<Globe className="h-4 w-4 text-ink" />}
            />
            <DetailField
              label="Última origem"
              value={contact.lastSource || "Não informada"}
              icon={<Globe className="h-4 w-4 text-ink" />}
            />
            <DetailField
              label="Criado em"
              value={new Date(contact.createdAt).toLocaleString("pt-BR")}
              icon={<Calendar className="h-4 w-4 text-ink" />}
            />
            <DetailField
              label="Atualizado em"
              value={new Date(contact.updatedAt).toLocaleString("pt-BR")}
              icon={<Calendar className="h-4 w-4 text-ink" />}
            />
            <DetailField
              label="Última interação"
              value={
                contact.lastInteractionAt
                  ? new Date(contact.lastInteractionAt).toLocaleString("pt-BR")
                  : "Nenhuma interação registrada"
              }
              icon={<Clock className="h-4 w-4 text-ink" />}
            />
          </div>
        )}
      </div>
      {contact && !error ? <ContactActivity contactId={contact.id} /> : null}
    </div>
  );
}

function DetailField({
  label,
  value,
  icon,
  mono = false,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="bubble border border-line/40 bg-surface/50 p-4.5 flex items-start gap-3.5">
      {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
      <div className="space-y-1 min-w-0">
        <div className="text-sm uppercase font-bold tracking-wider text-ink-soft">{label}</div>
        <div
          className={`break-all text-sm font-semibold text-ink leading-relaxed ${mono ? "font-mono" : ""}`}
        >
          {value}
        </div>
      </div>
    </div>
  );
}
