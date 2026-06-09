"use client";

import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface FormState {
  name: string;
  status: "ACTIVE" | "INACTIVE";
  contactPhone: string;
  contactName: string;
  contactEmail: string;
  leadEventType: string;
  leadEventSourcePlatform: string;
  leadEventSourceChannel: string;
}

const pathRegex = /^[a-zA-Z0-9_.-]+$/;

export default function EditIncomingWebhookPage() {
  const { apiFetch } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [form, setForm] = useState<FormState>({
    name: "",
    status: "ACTIVE",
    contactPhone: "",
    contactName: "",
    contactEmail: "",
    leadEventType: "",
    leadEventSourcePlatform: "",
    leadEventSourceChannel: "",
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokenLast4, setTokenLast4] = useState<string>("");

  useEffect(() => {
    const fetchWebhook = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await apiFetch(`/v1/integrations/incoming-webhooks/${id}`);
        if (!response.ok) {
          throw new Error("Erro ao carregar o webhook.");
        }
        const data = await response.json();

        // Extract mappings
        const mapping = data.fieldMappingJson || {};
        const contact = mapping.contact || {};
        const leadEvent = mapping.leadEvent || {};

        setForm({
          name: data.name || "",
          status: data.status || "ACTIVE",
          contactPhone: contact.phone || "",
          contactName: contact.name || "",
          contactEmail: contact.email || "",
          leadEventType: leadEvent.eventType || "",
          leadEventSourcePlatform: leadEvent.sourcePlatform || "",
          leadEventSourceChannel: leadEvent.sourceChannel || "",
        });
        setTokenLast4(data.tokenLast4 || "");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro desconhecido.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchWebhook();
  }, [id, apiFetch]);

  const handleChange = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validateForm = (): string | null => {
    if (!form.name.trim()) {
      return "O nome do webhook é obrigatório.";
    }

    if (!form.contactPhone.trim()) {
      return "O mapeamento de telefone (contact.phone) é obrigatório.";
    }

    if (!pathRegex.test(form.contactPhone.trim())) {
      return "O mapeamento de telefone deve ser um dot-path válido (ex: contact.phone).";
    }

    if (form.contactName.trim() && !pathRegex.test(form.contactName.trim())) {
      return "O mapeamento de nome deve ser um dot-path válido.";
    }

    if (form.contactEmail.trim() && !pathRegex.test(form.contactEmail.trim())) {
      return "O mapeamento de e-mail deve ser um dot-path válido.";
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);

    try {
      // Build field mapping JSON payload
      const fieldMappingJson: Record<string, unknown> = {
        contact: {
          phone: form.contactPhone.trim(),
        },
      };

      const contactObj = fieldMappingJson.contact as Record<string, string>;
      if (form.contactName.trim()) {
        contactObj.name = form.contactName.trim();
      }
      if (form.contactEmail.trim()) {
        contactObj.email = form.contactEmail.trim();
      }

      if (
        form.leadEventType.trim() ||
        form.leadEventSourcePlatform.trim() ||
        form.leadEventSourceChannel.trim()
      ) {
        fieldMappingJson.leadEvent = {};
        const leadEventObj = fieldMappingJson.leadEvent as Record<string, string>;
        if (form.leadEventType.trim()) {
          leadEventObj.eventType = form.leadEventType.trim();
        }
        if (form.leadEventSourcePlatform.trim()) {
          leadEventObj.sourcePlatform = form.leadEventSourcePlatform.trim();
        }
        if (form.leadEventSourceChannel.trim()) {
          leadEventObj.sourceChannel = form.leadEventSourceChannel.trim();
        }
      }

      const response = await apiFetch(`/v1/integrations/incoming-webhooks/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name.trim(),
          status: form.status,
          fieldMappingJson,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erro ao salvar as alterações.");
      }

      router.push(`/dashboard/integrations/incoming-webhooks/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
        <div className="flex h-64 items-center justify-center">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </RoleGuard>
    );
  }

  return (
    <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
      <div className="space-y-6">
        {/* Breadcrumb */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Link href="/dashboard/integrations" className="hover:text-indigo-400 transition">
              Integrações
            </Link>
            <span>/</span>
            <Link
              href="/dashboard/integrations/incoming-webhooks"
              className="hover:text-indigo-400 transition"
            >
              Webhooks de Entrada
            </Link>
            <span>/</span>
            <span className="text-slate-200">Editar Webhook</span>
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-white">Editar Webhook</h2>
          <p className="text-sm text-slate-400">
            Altere as configurações do webhook e regras de mapeamento.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-800 bg-red-900/30 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="grid gap-6 md:grid-cols-2">
            {/* General Info */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 space-y-4">
              <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2">
                Informações Gerais
              </h3>

              <div className="space-y-4">
                <label className="block space-y-1 text-sm">
                  <span className="block font-medium text-slate-300">Nome do Webhook *</span>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <span className="block font-medium text-slate-300">Status</span>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      handleChange("status", e.target.value as "ACTIVE" | "INACTIVE")
                    }
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                  >
                    <option value="ACTIVE">Ativo</option>
                    <option value="INACTIVE">Inativo</option>
                  </select>
                </label>

                <div>
                  <span className="block text-sm font-medium text-slate-300 mb-1">Token</span>
                  <div className="rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-500">
                    ****{tokenLast4}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Por motivos de segurança, o token de acesso completo não pode ser visualizado ou
                    redefinido.
                  </p>
                </div>
              </div>
            </div>

            {/* Contact Mappings (Paths) */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 space-y-4">
              <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2">
                Mapeamento do Contato (Dot-path)
              </h3>

              <div className="space-y-4">
                <label className="block space-y-1 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="block font-medium text-slate-300">Caminho do Telefone *</span>
                    <span className="text-xs text-slate-500 font-mono">contact.phone</span>
                  </div>
                  <input
                    required
                    type="text"
                    value={form.contactPhone}
                    onChange={(e) => handleChange("contactPhone", e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="block font-medium text-slate-300">Caminho do Nome</span>
                    <span className="text-xs text-slate-500 font-mono">contact.name</span>
                  </div>
                  <input
                    type="text"
                    value={form.contactName}
                    onChange={(e) => handleChange("contactName", e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="block font-medium text-slate-300">Caminho do E-mail</span>
                    <span className="text-xs text-slate-500 font-mono">contact.email</span>
                  </div>
                  <input
                    type="text"
                    value={form.contactEmail}
                    onChange={(e) => handleChange("contactEmail", e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500 font-mono text-xs"
                  />
                </label>
              </div>
            </div>

            {/* LeadEvent Mappings (Literals) */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 space-y-4 md:col-span-2">
              <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2">
                Valores Fixos do Evento de Lead (Opcionais)
              </h3>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block space-y-1 text-sm">
                  <span className="block font-medium text-slate-300">Tipo de Evento</span>
                  <input
                    type="text"
                    value={form.leadEventType}
                    onChange={(e) => handleChange("leadEventType", e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <span className="block font-medium text-slate-300">Plataforma de Origem</span>
                  <input
                    type="text"
                    value={form.leadEventSourcePlatform}
                    onChange={(e) => handleChange("leadEventSourcePlatform", e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <span className="block font-medium text-slate-300">Canal de Origem</span>
                  <input
                    type="text"
                    value={form.leadEventSourceChannel}
                    onChange={(e) => handleChange("leadEventSourceChannel", e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              disabled={isSubmitting}
              type="submit"
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-750 disabled:opacity-60"
            >
              {isSubmitting ? "Salvando..." : "Salvar Alterações"}
            </button>
            <Link
              href={`/dashboard/integrations/incoming-webhooks/${id}`}
              className="rounded-lg border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-350 transition hover:bg-slate-700"
            >
              Cancelar
            </Link>
          </div>
        </form>
      </div>
    </RoleGuard>
  );
}
