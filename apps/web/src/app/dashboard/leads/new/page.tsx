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
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">EPIC-02</p>
        <h2 className="text-3xl font-bold tracking-tight text-white">Criação manual de lead</h2>
        <p className="text-sm text-slate-400">
          Registre um lead no workspace ativo sem expor detalhes técnicos por padrão.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm">
        <div className="mb-6 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm text-slate-300">
          Workspace atual:{" "}
          <span className="font-mono text-xs text-slate-100">{activeWorkspace?.id}</span>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          {error ? (
            <div className="rounded-md border border-red-800 bg-red-900/40 p-3 text-sm text-red-200">
              {error}
            </div>
          ) : null}

          {result ? (
            <div className="rounded-md border border-emerald-800 bg-emerald-900/30 p-4 text-sm text-emerald-100">
              <p className="font-semibold">Lead criado com sucesso.</p>
              <div className="mt-3 space-y-1 font-mono text-xs text-emerald-200/90">
                <p>contact.id: {result.contact.id}</p>
                <p>deal.id: {result.deal.id}</p>
                <p>leadEvent.id: {result.leadEvent.id}</p>
                <p>touchpoint.id: {result.touchpoint.id}</p>
                <p>action: {result.action}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <Link className="text-emerald-300 underline" href="/dashboard/contacts">
                  Ir para contatos
                </Link>
                <Link
                  className="text-emerald-300 underline"
                  href={`/dashboard/contacts/${result.contact.id}`}
                >
                  Abrir contato criado
                </Link>
              </div>
            </div>
          ) : null}

          <div className="grid gap-5 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="block font-medium text-slate-300">Nome *</span>
              <input
                required
                value={form.name}
                onChange={(event) => handleChange("name", event.target.value)}
                className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                placeholder="Ex: João Silva"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="block font-medium text-slate-300">Telefone *</span>
              <input
                required
                value={form.phone}
                onChange={(event) => handleChange("phone", event.target.value)}
                className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                placeholder="Ex: 82999999999"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span className="block font-medium text-slate-300">Origem comercial *</span>
              <select
                required
                value={form.sourcePlatform}
                onChange={(event) => handleChange("sourcePlatform", event.target.value)}
                className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
              >
                <option value="" disabled>
                  Selecione uma origem
                </option>
                {SOURCE_PLATFORM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-sm text-slate-500">
                Se escolher <span className="font-semibold text-slate-300">Outro</span>, detalhe a
                origem nos campos avançados.
              </p>
            </label>

            <label className="space-y-1 text-sm">
              <span className="block font-medium text-slate-300">Canal comercial *</span>
              <select
                required
                value={form.sourceChannel}
                onChange={(event) => handleChange("sourceChannel", event.target.value)}
                className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
              >
                <option value="" disabled>
                  Selecione um canal
                </option>
                {SOURCE_CHANNEL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-sm text-slate-500">
                Se escolher <span className="font-semibold text-slate-300">Outro</span>, detalhe o
                canal nos campos avançados.
              </p>
            </label>

            <label className="space-y-1 text-sm md:col-span-2">
              <span className="block font-medium text-slate-300">Email</span>
              <input
                type="email"
                value={form.email}
                onChange={(event) => handleChange("email", event.target.value)}
                className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                placeholder="Ex: joao@email.com"
              />
            </label>
          </div>

          <details className="rounded-lg border border-slate-800 bg-slate-950/40">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-200">
              Campos avançados de marketing
            </summary>
            <div className="grid gap-5 border-t border-slate-800 px-4 py-4 md:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">sourcePlatformRaw</span>
                <input
                  value={form.sourcePlatformRaw}
                  onChange={(event) => handleChange("sourcePlatformRaw", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">sourceChannelRaw</span>
                <input
                  value={form.sourceChannelRaw}
                  onChange={(event) => handleChange("sourceChannelRaw", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">utmSource</span>
                <input
                  value={form.utmSource}
                  onChange={(event) => handleChange("utmSource", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">utmMedium</span>
                <input
                  value={form.utmMedium}
                  onChange={(event) => handleChange("utmMedium", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">utmCampaign</span>
                <input
                  value={form.utmCampaign}
                  onChange={(event) => handleChange("utmCampaign", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">campaignName</span>
                <input
                  value={form.campaignName}
                  onChange={(event) => handleChange("campaignName", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">adSetName</span>
                <input
                  value={form.adSetName}
                  onChange={(event) => handleChange("adSetName", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm">
                <span className="block font-medium text-slate-300">adName</span>
                <input
                  value={form.adName}
                  onChange={(event) => handleChange("adName", event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1 text-sm md:col-span-2">
                <span className="block font-medium text-slate-300">Observação</span>
                <textarea
                  rows={4}
                  value={form.observation}
                  onChange={(event) => handleChange("observation", event.target.value)}
                  className="min-h-28 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-white outline-none focus:border-indigo-500"
                  placeholder="Contexto adicional do lead"
                />
              </label>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? "Criando lead..." : "Criar lead"}
            </button>

            <Link className="text-sm text-slate-400 underline" href="/dashboard/contacts">
              Ver contatos
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
