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
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-orange">
          EPIC-02
        </p>
        <h2 className="font-heading text-3xl font-bold tracking-tight text-brand-white">
          Criação manual de lead
        </h2>
        <p className="text-sm text-brand-white-muted">
          Registre um lead no workspace ativo de forma simples e intuitiva.
        </p>
      </div>

      <div className="rounded-2xl border border-border-brand bg-brand-purple/20 backdrop-blur-md p-6 shadow-xl relative overflow-hidden">
        <div className="absolute -top-10 -left-10 w-24 h-24 bg-brand-orange/5 rounded-full blur-2xl pointer-events-none" />

        <div className="mb-6 rounded-xl border border-border-brand/40 bg-brand-purple-dark/50 px-4 py-3 text-sm text-brand-white-muted font-medium">
          Workspace atual:{" "}
          <span className="font-heading font-bold text-brand-white ml-1">
            {activeWorkspace?.name || "Carregando..."}
          </span>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          {error ? (
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4.5 text-sm text-red-400">
              {error}
            </div>
          ) : null}

          {result ? (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5 text-sm text-emerald-400">
              <p className="font-bold text-base font-heading">Lead criado com sucesso!</p>
              <p className="mt-1 text-xs text-brand-white-muted">
                Os registros internos foram gerados automaticamente.
              </p>
              <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
                <Link
                  className="text-brand-orange hover:text-brand-orange-hover hover:underline transition"
                  href="/dashboard/contacts"
                >
                  Ir para contatos
                </Link>
                <Link
                  className="text-brand-orange hover:text-brand-orange-hover hover:underline transition"
                  href={`/dashboard/contacts/${result.contact.id}`}
                >
                  Abrir contato criado
                </Link>
              </div>
            </div>
          ) : null}

          <div className="grid gap-5 md:grid-cols-2">
            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-brand-white-muted">Nome *</span>
              <input
                required
                value={form.name}
                onChange={(event) => handleChange("name", event.target.value)}
                className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange placeholder-brand-purple-muted transition-colors"
                placeholder="Ex: João Silva"
              />
            </label>

            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-brand-white-muted">Telefone *</span>
              <input
                required
                value={form.phone}
                onChange={(event) => handleChange("phone", event.target.value)}
                className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange placeholder-brand-purple-muted transition-colors"
                placeholder="Ex: 82999999999"
              />
            </label>

            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-brand-white-muted">Origem comercial *</span>
              <select
                required
                value={form.sourcePlatform}
                onChange={(event) => handleChange("sourcePlatform", event.target.value)}
                className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
              >
                <option value="" disabled className="bg-brand-purple-dark">
                  Selecione uma origem
                </option>
                {SOURCE_PLATFORM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value} className="bg-brand-purple-dark">
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-brand-white-muted">
                Se escolher <strong className="text-brand-white">Outro</strong>, detalhe a origem
                nos campos avançados.
              </p>
            </label>

            <label className="space-y-2 text-sm block">
              <span className="block font-semibold text-brand-white-muted">Canal comercial *</span>
              <select
                required
                value={form.sourceChannel}
                onChange={(event) => handleChange("sourceChannel", event.target.value)}
                className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
              >
                <option value="" disabled className="bg-brand-purple-dark">
                  Selecione um canal
                </option>
                {SOURCE_CHANNEL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value} className="bg-brand-purple-dark">
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-brand-white-muted">
                Se escolher <strong className="text-brand-white">Outro</strong>, detalhe o canal nos
                campos avançados.
              </p>
            </label>

            <label className="space-y-2 text-sm block md:col-span-2">
              <span className="block font-semibold text-brand-white-muted">Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(event) => handleChange("email", event.target.value)}
                className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange placeholder-brand-purple-muted transition-colors"
                placeholder="Ex: joao@email.com"
              />
            </label>
          </div>

          <details className="rounded-xl border border-border-brand/40 bg-brand-purple-dark/20 overflow-hidden">
            <summary className="cursor-pointer px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-brand-purple-muted hover:text-brand-white transition-colors outline-none select-none">
              Campos avançados de marketing
            </summary>
            <div className="grid gap-5 border-t border-border-brand/35 px-4 py-5 md:grid-cols-2 bg-brand-purple-dark/30">
              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">
                  sourcePlatformRaw
                </span>
                <input
                  value={form.sourcePlatformRaw}
                  onChange={(event) => handleChange("sourcePlatformRaw", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">sourceChannelRaw</span>
                <input
                  value={form.sourceChannelRaw}
                  onChange={(event) => handleChange("sourceChannelRaw", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">utmSource</span>
                <input
                  value={form.utmSource}
                  onChange={(event) => handleChange("utmSource", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">utmMedium</span>
                <input
                  value={form.utmMedium}
                  onChange={(event) => handleChange("utmMedium", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">utmCampaign</span>
                <input
                  value={form.utmCampaign}
                  onChange={(event) => handleChange("utmCampaign", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">campaignName</span>
                <input
                  value={form.campaignName}
                  onChange={(event) => handleChange("campaignName", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">adSetName</span>
                <input
                  value={form.adSetName}
                  onChange={(event) => handleChange("adSetName", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block">
                <span className="block font-semibold text-brand-white-muted">adName</span>
                <input
                  value={form.adName}
                  onChange={(event) => handleChange("adName", event.target.value)}
                  className="h-10 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 text-brand-white outline-none focus:border-brand-orange transition-colors"
                />
              </label>

              <label className="space-y-2 text-sm block md:col-span-2">
                <span className="block font-semibold text-brand-white-muted">Observação</span>
                <textarea
                  rows={4}
                  value={form.observation}
                  onChange={(event) => handleChange("observation", event.target.value)}
                  className="min-h-28 w-full rounded-xl border border-border-brand bg-brand-purple-dark/80 px-3 py-3 text-brand-white outline-none focus:border-brand-orange placeholder-brand-purple-muted transition-colors resize-y"
                  placeholder="Contexto adicional do lead"
                />
              </label>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center justify-center rounded-xl bg-gradient-to-r from-brand-orange to-amber-600 px-5 py-2.5 text-xs font-bold text-brand-white shadow hover:from-brand-orange-hover hover:to-amber-700 disabled:opacity-50 transition cursor-pointer font-heading tracking-wide"
            >
              {isSubmitting ? "Criando lead..." : "Criar lead"}
            </button>

            <Link
              className="text-xs font-semibold text-brand-white-muted hover:text-brand-white transition"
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
