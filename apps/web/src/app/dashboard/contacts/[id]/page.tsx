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
    <div className="space-y-6 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-orange">
            Contato
          </p>
          <h2 className="font-heading text-3xl font-bold tracking-tight text-brand-white">
            {contact?.name || "Carregando..."}
          </h2>
          <p className="text-sm text-brand-white-muted">
            Informações do contato na empresa{" "}
            <strong className="text-brand-white">{activeWorkspace?.name}</strong>.
          </p>
        </div>

        <Link
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-white-muted hover:text-brand-white transition"
          href="/dashboard/contacts"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para contatos</span>
        </Link>
      </div>

      <div className="rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-6 shadow-xl relative overflow-hidden">
        <div className="absolute -top-10 -left-10 w-24 h-24 bg-brand-orange/5 rounded-full blur-2xl pointer-events-none" />

        {isLoading ? (
          <div className="py-16 text-center text-xs text-brand-white-muted font-medium flex items-center justify-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-brand-orange" />
            <span>Carregando contato...</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4.5 text-sm text-red-400">
            {error}
          </div>
        ) : !contact ? (
          <div className="py-16 text-center text-sm text-brand-white-muted italic">
            Contato não encontrado.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            <DetailField
              label="Nome"
              value={contact.name}
              icon={<User className="h-4 w-4 text-brand-orange" />}
            />
            <DetailField
              label="Telefone"
              value={contact.phoneE164}
              icon={<Phone className="h-4 w-4 text-brand-orange" />}
              mono
            />
            <DetailField
              label="Email"
              value={contact.email || "Não informado"}
              icon={<Mail className="h-4 w-4 text-brand-orange" />}
            />
            <DetailField
              label="Origem original"
              value={contact.originalSource || "Não informado"}
              icon={<Globe className="h-4 w-4 text-brand-orange" />}
            />
            <DetailField
              label="Última origem"
              value={contact.lastSource || "Não informada"}
              icon={<Globe className="h-4 w-4 text-brand-orange" />}
            />
            <DetailField
              label="Criado em"
              value={new Date(contact.createdAt).toLocaleString("pt-BR")}
              icon={<Calendar className="h-4 w-4 text-brand-orange" />}
            />
            <DetailField
              label="Atualizado em"
              value={new Date(contact.updatedAt).toLocaleString("pt-BR")}
              icon={<Calendar className="h-4 w-4 text-brand-orange" />}
            />
            <DetailField
              label="Última interação"
              value={
                contact.lastInteractionAt
                  ? new Date(contact.lastInteractionAt).toLocaleString("pt-BR")
                  : "Nenhuma interação registrada"
              }
              icon={<Clock className="h-4 w-4 text-brand-orange" />}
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
    <div className="rounded-xl border border-border-brand/40 bg-brand-purple-dark/50 p-4.5 flex items-start gap-3.5">
      {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
      <div className="space-y-1 min-w-0">
        <div className="text-[10px] uppercase font-bold tracking-wider text-brand-purple-muted">
          {label}
        </div>
        <div
          className={`break-all text-sm font-semibold text-brand-white leading-relaxed ${mono ? "font-mono" : ""}`}
        >
          {value}
        </div>
      </div>
    </div>
  );
}
