"use client";

import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { useState } from "react";

interface ManualLeadResult {
  contact: {
    id: string;
    name: string;
    phoneE164: string;
  };
  leadEvent: {
    id: string;
    sourcePlatform: string;
    sourceChannel: string;
  };
  deal: {
    id: string;
    status: string;
  };
  touchpoint: {
    id: string;
    touchpointType: string;
  };
  action: string;
}

interface ManualLeadFormState {
  name: string;
  phone: string;
  sourcePlatform: string;
  sourceChannel: string;
  email: string;
  sourcePlatformRaw: string;
  sourceChannelRaw: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  campaignName: string;
  adSetName: string;
  adName: string;
  observation: string;
}

interface ApiErrorResponse {
  message?: string | string[];
}

const SOURCE_PLATFORM_OPTIONS = [
  { value: "META_ADS", label: "Meta Ads" },
  { value: "GOOGLE_ADS", label: "Google Ads" },
  { value: "LINKEDIN_ADS", label: "LinkedIn Ads" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "REFERRAL", label: "Indicação" },
  { value: "EVENT", label: "Evento" },
  { value: "ORGANIC", label: "Orgânico" },
  { value: "DIRECT", label: "Direto" },
  { value: "COLD_OUTREACH", label: "Prospecção ativa" },
  { value: "CHECKOUT", label: "Checkout" },
  { value: "UNKNOWN", label: "Não sei informar" },
  { value: "OTHER", label: "Outro" },
] as const;

const SOURCE_CHANNEL_OPTIONS = [
  { value: "PAID_SOCIAL", label: "Social pago" },
  { value: "PAID_SEARCH", label: "Busca paga" },
  { value: "ORGANIC_SOCIAL", label: "Social orgânico" },
  { value: "ORGANIC_SEARCH", label: "Busca orgânica" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "REFERRAL", label: "Indicação" },
  { value: "DIRECT", label: "Direto" },
  { value: "EVENT", label: "Evento" },
  { value: "EMAIL", label: "E-mail" },
  { value: "UNKNOWN", label: "Não sei informar" },
  { value: "OTHER", label: "Outro" },
] as const;

const initialForm: ManualLeadFormState = {
  name: "",
  phone: "",
  sourcePlatform: "",
  sourceChannel: "",
  email: "",
  sourcePlatformRaw: "",
  sourceChannelRaw: "",
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  campaignName: "",
  adSetName: "",
  adName: "",
  observation: "",
};

export default function NewLeadPage() {
  const { activeWorkspace, apiFetch } = useAuth();
  const [form, setForm] = useState<ManualLeadFormState>(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ManualLeadResult | null>(null);

  const handleChange = (field: keyof ManualLeadFormState, value: string) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const trimmedName = form.name.trim();
      const trimmedPhone = form.phone.trim();
      const trimmedEmail = form.email.trim();
      const trimmedSourcePlatformRaw = form.sourcePlatformRaw.trim();
      const trimmedSourceChannelRaw = form.sourceChannelRaw.trim();
      const trimmedUtmSource = form.utmSource.trim();
      const trimmedUtmMedium = form.utmMedium.trim();
      const trimmedUtmCampaign = form.utmCampaign.trim();
      const trimmedCampaignName = form.campaignName.trim();
      const trimmedAdSetName = form.adSetName.trim();
      const trimmedAdName = form.adName.trim();
      const trimmedObservation = form.observation.trim();

      const response = await apiFetch("/v1/leads/manual", {
        method: "POST",
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
          sourcePlatform: form.sourcePlatform.trim(),
          sourceChannel: form.sourceChannel.trim(),
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
          ...(trimmedSourcePlatformRaw ? { sourcePlatformRaw: trimmedSourcePlatformRaw } : {}),
          ...(trimmedSourceChannelRaw ? { sourceChannelRaw: trimmedSourceChannelRaw } : {}),
          ...(trimmedUtmSource ? { utmSource: trimmedUtmSource } : {}),
          ...(trimmedUtmMedium ? { utmMedium: trimmedUtmMedium } : {}),
          ...(trimmedUtmCampaign ? { utmCampaign: trimmedUtmCampaign } : {}),
          ...(trimmedCampaignName ? { campaignName: trimmedCampaignName } : {}),
          ...(trimmedAdSetName ? { adSetName: trimmedAdSetName } : {}),
          ...(trimmedAdName ? { adName: trimmedAdName } : {}),
          ...(trimmedObservation ? { observation: trimmedObservation } : {}),
        }),
      });

      const data = (await response.json()) as ManualLeadResult | ApiErrorResponse;

      if (!response.ok) {
        const message =
          typeof data === "object" && data !== null && "message" in data
            ? Array.isArray(data.message)
              ? data.message.join(", ")
              : data.message
            : undefined;
        throw new Error(message || "Não foi possível criar o lead.");
      }

      setResult(data as ManualLeadResult);
      setForm(initialForm);
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Não foi possível criar o lead.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="space-y-1">
        <h2 className="font-heading text-3xl font-bold tracking-tight text-ink">Novo Lead</h2>
        <p className="text-sm text-ink">Adicione um novo lead manualmente.</p>
      </div>

      <div className="bubble border border-line bg-surface/20  p-6  relative overflow-hidden">
        <div className="mb-6 bubble border border-line/40 bg-surface/50 px-4 py-3 text-sm text-ink font-medium">
          Empresa:{" "}
          <span className="font-heading font-bold text-ink ml-1">
            {activeWorkspace?.name || "Carregando..."}
          </span>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          {error ? (
            <div className="bubble border border-danger/20 bg-danger/5 p-4.5 text-sm text-danger">
              {error}
            </div>
          ) : null}

          {result ? (
            <div className="bubble border border-success/20 bg-success/5 p-5 text-sm text-success">
              <p className="font-bold text-base font-heading">Lead criado com sucesso!</p>
              <p className="mt-1 text-sm text-ink">
                Os registros internos foram gerados automaticamente.
              </p>
              <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
                <Link
                  className="text-ink hover:text-ink-hover hover:underline transition"
                  href="/dashboard/contacts"
                >
                  Ir para contatos
                </Link>
                <Link
                  className="text-ink hover:text-ink-hover hover:underline transition"
                  href={`/dashboard/contacts/${result.contact.id}`}
                >
                  Abrir contato criado
                </Link>
              </div>
            </div>
          ) : null}

          <div className="grid gap-5 md:grid-cols-2">
            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-ink">Nome *</span>
              <input
                required
                value={form.name}
                onChange={(event) => handleChange("name", event.target.value)}
                className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action placeholder-ink-soft transition-colors"
                placeholder="Ex: João Silva"
              />
            </label>

            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-ink">Telefone *</span>
              <input
                required
                value={form.phone}
                onChange={(event) => handleChange("phone", event.target.value)}
                className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action placeholder-ink-soft transition-colors"
                placeholder="Ex: 82999999999"
              />
            </label>

            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-ink">Origem comercial *</span>
              <select
                required
                value={form.sourcePlatform}
                onChange={(event) => handleChange("sourcePlatform", event.target.value)}
                className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
              >
                <option value="" disabled className="bg-canvas">
                  Selecione uma origem
                </option>
                {SOURCE_PLATFORM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value} className="bg-canvas">
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-sm text-ink">
                Se escolher <strong className="text-ink">Outro</strong>, detalhe a origem nos campos
                avançados.
              </p>
            </label>

            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-ink">Canal comercial *</span>
              <select
                required
                value={form.sourceChannel}
                onChange={(event) => handleChange("sourceChannel", event.target.value)}
                className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
              >
                <option value="" disabled className="bg-canvas">
                  Selecione um canal
                </option>
                {SOURCE_CHANNEL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value} className="bg-canvas">
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-sm text-ink">
                Se escolher <strong className="text-ink">Outro</strong>, detalhe o canal nos campos
                avançados.
              </p>
            </label>

            <label className="space-y-2 text-sm block md:col-span-2">
              <span className="block font-semibold text-ink">Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(event) => handleChange("email", event.target.value)}
                className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action placeholder-ink-soft transition-colors"
                placeholder="Ex: joao@email.com"
              />
            </label>
          </div>

          <details className="bubble border border-line/40 bg-surface/20 overflow-hidden">
            <summary className="cursor-pointer px-4 py-3.5 text-sm font-bold uppercase tracking-wider text-ink-soft hover:text-ink transition-colors outline-none select-none">
              Campos avançados de marketing
            </summary>
            <div className="grid gap-5 border-t border-line/35 px-4 py-5 md:grid-cols-2 bg-surface/30">
              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">Origem (texto livre)</span>
                <input
                  value={form.sourcePlatformRaw}
                  onChange={(event) => handleChange("sourcePlatformRaw", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">Canal (texto livre)</span>
                <input
                  value={form.sourceChannelRaw}
                  onChange={(event) => handleChange("sourceChannelRaw", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">UTM Source</span>
                <input
                  value={form.utmSource}
                  onChange={(event) => handleChange("utmSource", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">UTM Medium</span>
                <input
                  value={form.utmMedium}
                  onChange={(event) => handleChange("utmMedium", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">UTM Campaign</span>
                <input
                  value={form.utmCampaign}
                  onChange={(event) => handleChange("utmCampaign", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">Nome da Campanha</span>
                <input
                  value={form.campaignName}
                  onChange={(event) => handleChange("campaignName", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">Conjunto de Anúncios</span>
                <input
                  value={form.adSetName}
                  onChange={(event) => handleChange("adSetName", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-ink">Nome do Anúncio</span>
                <input
                  value={form.adName}
                  onChange={(event) => handleChange("adName", event.target.value)}
                  className="h-10 w-full bubble border border-line bg-surface/80 px-3 text-ink outline-none focus:border-action transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block md:col-span-2">
                <span className="block font-semibold text-ink">Observação</span>
                <textarea
                  rows={4}
                  value={form.observation}
                  onChange={(event) => handleChange("observation", event.target.value)}
                  className="min-h-28 w-full bubble border border-line bg-surface/80 px-3 py-3 text-ink outline-none focus:border-action placeholder-ink-soft transition-colors resize-y"
                  placeholder="Contexto adicional do lead"
                />
              </label>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center justify-center bubble    px-5 py-2.5 text-sm font-bold text-ink  hover: hover: disabled:opacity-50 transition cursor-pointer font-heading tracking-wide"
            >
              {isSubmitting ? "Criando lead..." : "Criar lead"}
            </button>

            <Link
              className="text-sm font-semibold text-ink hover:text-ink transition"
              href="/dashboard/contacts"
            >
              Ver contatos
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
