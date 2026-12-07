"use client";

import { useAuth } from "@/context/auth-context";
import { useEffect, useState } from "react";

type Reports = {
  leads: number;
  openDeals: number;
  wonCount: number;
  lostCount: number;
  conversionRate: number;
  wonValue: number;
  lostValue: number;
  stages: { id: string; name: string; count: number }[];
  lossReasons: { id: string | null; name: string; count: number }[];
  sources: { name: string; count: number }[];
};

type Period = "7" | "30" | "month";

function getRange(period: Period) {
  const now = new Date();
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const from =
    period === "month"
      ? new Date(now.getFullYear(), now.getMonth(), 1)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - Number(period) + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function displayName(value: string) {
  const names: Record<string, string> = {
    META_ADS: "Meta Ads",
    GOOGLE_ADS: "Google Ads",
    WHATSAPP: "WhatsApp",
    REFERRAL: "Indicação",
    ORGANIC: "Orgânico",
    OTHER: "Outra origem",
    UNKNOWN: "Desconhecida",
  };
  return names[value] ?? value.replaceAll("_", " ").toLocaleLowerCase("pt-BR");
}

function BarList({
  items,
}: {
  items: { id?: string | null; name: string; count: number }[];
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  if (items.length === 0)
    return <p className="text-sm text-brand-white-muted">Sem dados neste período.</p>;
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.id ?? item.name}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-brand-white">{item.name}</span>
            <span className="shrink-0 text-brand-white-muted">{item.count}</span>
          </div>
          <div
            className="h-2 rounded-full bg-brand-purple-dark"
            role="img"
            aria-label={`${item.name}: ${item.count}`}
          >
            <div
              className="h-full rounded-full bg-brand-orange"
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DashboardReports() {
  const { apiFetch } = useAuth();
  const [period, setPeriod] = useState<Period>("30");
  const [reports, setReports] = useState<Reports | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const range = getRange(period);
    setReports(null);
    setError(false);
    void apiFetch(
      `/v1/dashboard/reports?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
    )
      .then(async (response) => {
        if (!response.ok) throw new Error("Falha ao carregar relatórios");
        return (await response.json()) as Reports;
      })
      .then((data) => {
        if (active) setReports(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, period]);

  const cardClass = "rounded-2xl border border-border-brand bg-brand-purple/20 p-5 shadow-lg";
  const value = (amount: number) => formatMoney(amount);

  return (
    <section className="space-y-5" aria-labelledby="reports-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 id="reports-title" className="font-heading text-xl font-bold text-brand-white">
            Relatórios comerciais
          </h3>
          <p className="mt-1 text-sm text-brand-white-muted">
            Leads e oportunidades do workspace no período.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-brand-white-muted">
          Período
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
            className="rounded-lg border border-border-brand bg-brand-purple-dark px-3 py-2 text-brand-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-orange"
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="month">Mês atual</option>
          </select>
        </label>
      </div>

      {error ? (
        <div className={`${cardClass} text-sm text-brand-white`} role="alert">
          Não foi possível carregar os relatórios. Tente novamente mais tarde.
        </div>
      ) : !reports ? (
        <div className={`${cardClass} text-sm text-brand-white-muted`} aria-live="polite">
          Carregando relatórios…
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              ["Novos leads", reports.leads.toLocaleString("pt-BR")],
              ["Oportunidades abertas", reports.openDeals.toLocaleString("pt-BR")],
              [
                "Conversão",
                `${(reports.conversionRate * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
              ],
              ["Oportunidades ganhas", `${reports.wonCount} · ${value(reports.wonValue)}`],
              ["Oportunidades perdidas", `${reports.lostCount} · ${value(reports.lostValue)}`],
            ].map(([label, amount]) => (
              <article className={cardClass} key={label}>
                <h4 className="text-xs font-bold uppercase tracking-wider text-brand-purple-muted">
                  {label}
                </h4>
                <p className="mt-3 break-words font-heading text-2xl font-extrabold text-brand-white">
                  {amount}
                </p>
              </article>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <article className={cardClass}>
              <h4 className="mb-5 font-heading text-base font-bold text-brand-white">
                Funil atual
              </h4>
              <BarList
                items={reports.stages.map((stage) => ({
                  id: stage.id,
                  name: stage.name,
                  count: stage.count,
                }))}
              />
            </article>
            <article className={cardClass}>
              <h4 className="mb-5 font-heading text-base font-bold text-brand-white">
                Origem dos leads
              </h4>
              <BarList
                items={reports.sources.map((source) => ({
                  ...source,
                  name: displayName(source.name),
                }))}
              />
            </article>
            <article className={`${cardClass} lg:col-span-2`}>
              <h4 className="mb-5 font-heading text-base font-bold text-brand-white">
                Motivos de perda
              </h4>
              <BarList items={reports.lossReasons} />
            </article>
          </div>
        </>
      )}
    </section>
  );
}
