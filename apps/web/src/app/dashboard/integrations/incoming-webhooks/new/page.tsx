"use client";

import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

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

function getPublicWebhookUrl(token: string): { relativePath: string; absoluteUrl: string | null } {
  const relativePath = `/v1/webhooks/incoming/${token}`;
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!envUrl) {
    return { relativePath, absoluteUrl: null };
  }
  let cleanBase = envUrl.trim().replace(/\/+$/, "");
  if (cleanBase.endsWith("/v1")) {
    cleanBase = cleanBase.substring(0, cleanBase.length - 3);
  }
  return {
    relativePath,
    absoluteUrl: `${cleanBase}/v1/webhooks/incoming/${token}`,
  };
}

export default function NewIncomingWebhookPage() {
  const { apiFetch } = useAuth();
  const router = useRouter();

  const [form, setForm] = useState<FormState>({
    name: "",
    status: "ACTIVE",
    contactPhone: "data.phone",
    contactName: "data.name",
    contactEmail: "data.email",
    leadEventType: "",
    leadEventSourcePlatform: "",
    leadEventSourceChannel: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Success dialog state
  const [createdWebhook, setCreatedWebhook] = useState<{ id: string; name: string } | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedRelative, setCopiedRelative] = useState(false);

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
      // Build the field mapping JSON payload exactly matching backend expectations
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

      const response = await apiFetch("/v1/integrations/incoming-webhooks", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          status: form.status,
          fieldMappingJson,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erro ao criar o webhook.");
      }

      setCreatedWebhook(data.webhook);
      setGeneratedToken(data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async (text: string, type: "token" | "url" | "relative") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "token") {
        setCopiedToken(true);
        setTimeout(() => setCopiedToken(false), 2000);
      } else if (type === "url") {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
      } else {
        setCopiedRelative(true);
        setTimeout(() => setCopiedRelative(false), 2000);
      }
    } catch (err) {
      console.error("Falha ao copiar:", err);
    }
  };

  const handleCloseModal = () => {
    const targetId = createdWebhook?.id;
    setCreatedWebhook(null);
    setGeneratedToken(null);
    if (targetId) {
      router.push(`/dashboard/integrations/incoming-webhooks/${targetId}`);
    } else {
      router.push("/dashboard/integrations/incoming-webhooks");
    }
  };

  const { relativePath, absoluteUrl } = generatedToken
    ? getPublicWebhookUrl(generatedToken)
    : { relativePath: "", absoluteUrl: null };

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
            <span className="text-slate-200">Novo Webhook</span>
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-white">Criar Webhook</h2>
          <p className="text-sm text-slate-400 font-normal">
            Configure as regras de entrada e associação de contatos.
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
                    placeholder="Ex: RD Station - Conversões"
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
                    placeholder="Ex: data.phone_number"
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
                    placeholder="Ex: data.first_name"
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
                    placeholder="Ex: data.email"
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
                    placeholder="Ex: CONVERSION"
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <span className="block font-medium text-slate-300">Plataforma de Origem</span>
                  <input
                    type="text"
                    value={form.leadEventSourcePlatform}
                    onChange={(e) => handleChange("leadEventSourcePlatform", e.target.value)}
                    placeholder="Ex: RD_STATION"
                    className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <span className="block font-medium text-slate-300">Canal de Origem</span>
                  <input
                    type="text"
                    value={form.leadEventSourceChannel}
                    onChange={(e) => handleChange("leadEventSourceChannel", e.target.value)}
                    placeholder="Ex: INBOUND"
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
              {isSubmitting ? "Criando..." : "Criar Webhook"}
            </button>
            <Link
              href="/dashboard/integrations/incoming-webhooks"
              className="rounded-lg border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-350 transition hover:bg-slate-700"
            >
              Cancelar
            </Link>
          </div>
        </form>

        {/* Success Modal showing token only ONCE */}
        {createdWebhook && generatedToken && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm">
            <div className="w-full max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-6">
              <div className="space-y-2 text-center">
                <span className="text-4xl">🎉</span>
                <h3 className="text-xl font-bold text-white">Webhook Criado com Sucesso!</h3>
                <p className="text-sm text-slate-400">
                  Salve os dados de conexão abaixo. O token só será exibido esta vez.
                </p>
              </div>

              <div className="space-y-4">
                {/* Warning Card */}
                <div className="rounded-lg border border-amber-900/50 bg-amber-950/30 p-4 text-xs text-amber-200">
                  <span className="font-bold block uppercase mb-1">Atenção!</span>
                  Por questões de segurança, este token é criptografado no banco de dados e não
                  poderá ser recuperado ou visualizado novamente. Se você fechar este modal sem
                  salvar, precisará criar um novo webhook.
                </div>

                {/* Secret Token Field */}
                <div className="space-y-1">
                  <span className="block text-xs font-semibold text-slate-400">
                    Token de Acesso
                  </span>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                    <span className="flex-1 font-mono text-xs text-indigo-300 break-all select-all">
                      {generatedToken}
                    </span>
                    <button
                      onClick={() => handleCopy(generatedToken, "token")}
                      type="button"
                      className="rounded bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-750 transition"
                    >
                      {copiedToken ? "Copiado!" : "Copiar"}
                    </button>
                  </div>
                </div>

                {/* Absolute URL Field */}
                {absoluteUrl && (
                  <div className="space-y-1">
                    <span className="block text-xs font-semibold text-slate-400">
                      URL de Endpoint (Produção / Dev)
                    </span>
                    <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                      <span className="flex-1 font-mono text-xs text-slate-300 break-all select-all">
                        {absoluteUrl}
                      </span>
                      <button
                        onClick={() => handleCopy(absoluteUrl, "url")}
                        type="button"
                        className="rounded bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-750 transition"
                      >
                        {copiedUrl ? "Copiado!" : "Copiar"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Relative Endpoint Field */}
                <div className="space-y-1">
                  <span className="block text-xs font-semibold text-slate-400">
                    Endpoint Relativo
                  </span>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                    <span className="flex-1 font-mono text-xs text-slate-400 break-all select-all">
                      {relativePath}
                    </span>
                    <button
                      onClick={() => handleCopy(relativePath, "relative")}
                      type="button"
                      className="rounded bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-750 transition"
                    >
                      {copiedRelative ? "Copiado!" : "Copiar"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 text-right">
                <button
                  onClick={handleCloseModal}
                  type="button"
                  className="w-full sm:w-auto rounded-lg bg-indigo-650 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition"
                >
                  Entendi e Fechar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
