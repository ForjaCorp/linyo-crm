"use client";

import { useAuth } from "@/context/auth-context";
import { useEffect, useState } from "react";

type Reports = {
  leads: number;
  leadTrendGranularity: "day" | "week";
  leadTrend: { period: string; count: number }[];
  whatsapp: {
    received: number;
    sent: number;
    averageFirstResponseMinutes: number | null;
  };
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

type Period = "today" | "yesterday" | "7" | "30" | "month" | "custom";

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getRange(period: Period, customFrom: string, customTo: string) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const from =
    period === "custom"
      ? new Date(`${customFrom}T00:00:00`)
      : period === "yesterday"
        ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
        : period === "month"
          ? new Date(today.getFullYear(), today.getMonth(), 1)
          : new Date(
              today.getFullYear(),
              today.getMonth(),
              today.getDate() - (period === "today" ? 0 : Number(period) - 1),
            );
  const endDay =
    period === "custom" ? new Date(`${customTo}T00:00:00`) : period === "yesterday" ? from : today;
  const to = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

function initialCustomRange() {
  const today = new Date();
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  return { from: localDateValue(from), to: localDateValue(today) };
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
  if (items.length === 0) return <p className="text-sm text-ink">Sem dados neste período.</p>;
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.id ?? item.name}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-ink">{item.name}</span>
            <span className="shrink-0 text-ink">{item.count}</span>
          </div>
          <div
            className="h-2 rounded-full bg-canvas"
            role="img"
            aria-label={`${item.name}: ${item.count}`}
          >
            <div
              className="h-full rounded-full bg-action"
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
  const [customRange, setCustomRange] = useState(initialCustomRange);
  const [reports, setReports] = useState<Reports | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    if (
      period === "custom" &&
      (!customRange.from || !customRange.to || customRange.from > customRange.to)
    ) {
      setReports(null);
      return;
    }
    const range = getRange(period, customRange.from, customRange.to);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setReports(null);
    setError(false);
    void apiFetch(
      `/v1/dashboard/reports?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}&timeZone=${encodeURIComponent(timeZone)}`,
    )
      .then(async (response) => {
        if (!response.ok) throw new Error("Falha ao carregar relatórios");
        return (await response.json()) as Reports;
      })
      .then((data) => {
        // During a deploy the web can reach an API that predates these fields.
        if (!data.leadTrend || !data.whatsapp) throw new Error("API desatualizada");
        if (active) setReports(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, period, customRange]);

  const cardClass = "bubble border border-line bg-surface/20 p-5 ";
  const value = (amount: number) => formatMoney(amount);

  return (
    <section className="space-y-5" aria-labelledby="reports-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 id="reports-title" className="font-heading text-xl font-bold text-ink">
            Relatórios comerciais
          </h3>
          <p className="mt-1 text-sm text-ink">Leads e oportunidades da empresa no período.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          Período
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
            className="bubble border border-line bg-canvas px-3 py-2 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-action"
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="month">Mês atual</option>
            <option value="today">Hoje</option>
            <option value="yesterday">Ontem</option>
            <option value="custom">Período personalizado</option>
          </select>
        </label>
      </div>
      {period === "custom" && (
        <div className="flex flex-wrap gap-3 text-sm">
          <label className="flex items-center gap-2">
            De
            <input
              type="date"
              value={customRange.from}
              max={customRange.to}
              onChange={(event) =>
                setCustomRange((value) => ({ ...value, from: event.target.value }))
              }
              className="bubble border border-line bg-canvas px-3 py-2"
            />
          </label>
          <label className="flex items-center gap-2">
            Até
            <input
              type="date"
              value={customRange.to}
              min={customRange.from}
              max={localDateValue(new Date())}
              onChange={(event) =>
                setCustomRange((value) => ({ ...value, to: event.target.value }))
              }
              className="bubble border border-line bg-canvas px-3 py-2"
            />
          </label>
        </div>
      )}

      {error ? (
        <div className={`${cardClass} text-sm text-ink`} role="alert">
          Não foi possível carregar os relatórios. Tente novamente mais tarde.
        </div>
      ) : !reports ? (
        <div className={`${cardClass} text-sm text-ink`} aria-live="polite">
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
                <h4 className="text-sm font-bold uppercase tracking-wider text-ink-soft">
                  {label}
                </h4>
                <p className="mt-3 break-words font-heading text-2xl font-extrabold text-ink">
                  {amount}
                </p>
              </article>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <article className={cardClass}>
              <h4 className="mb-5 font-heading text-base font-bold text-ink">
                Novos leads por {reports.leadTrendGranularity === "week" ? "semana" : "dia"}
              </h4>
              {reports.leadTrend.length === 0 ? (
                <p className="text-sm text-ink">Sem dados neste período.</p>
              ) : (
                <ol
                  className="flex min-h-40 items-end gap-1 overflow-x-auto"
                  aria-label="Novos leads por período"
                >
                  {reports.leadTrend.map((item) => {
                    const max = Math.max(1, ...reports.leadTrend.map((point) => point.count));
                    return (
                      <li
                        key={item.period}
                        className="flex min-w-8 flex-1 flex-col items-center justify-end gap-1"
                        title={`${item.period}: ${item.count} leads`}
                      >
                        <span className="text-sm text-ink">{item.count}</span>
                        <div
                          className="w-full rounded-t bg-action"
                          style={{ height: `${Math.max(4, (item.count / max) * 112)}px` }}
                          aria-hidden="true"
                        />
                        <span className="text-sm text-ink-soft">
                          {new Date(`${item.period}T12:00:00`).toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                          })}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </article>
            <article className={cardClass}>
              <h4 className="mb-5 font-heading text-base font-bold text-ink">
                Atendimento no WhatsApp
              </h4>
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-ink-soft">Recebidas</dt>
                  <dd className="mt-1 font-heading text-2xl font-bold">
                    {reports.whatsapp.received}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-soft">Enviadas</dt>
                  <dd className="mt-1 font-heading text-2xl font-bold">{reports.whatsapp.sent}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-sm text-ink-soft">Primeira resposta média</dt>
                  <dd className="mt-1 font-heading text-2xl font-bold">
                    {reports.whatsapp.averageFirstResponseMinutes === null
                      ? "Sem dados"
                      : `${Math.round(reports.whatsapp.averageFirstResponseMinutes)} min`}
                  </dd>
                </div>
              </dl>
            </article>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <article className={cardClass}>
              <h4 className="mb-5 font-heading text-base font-bold text-ink">Funil atual</h4>
              <BarList
                items={reports.stages.map((stage) => ({
                  id: stage.id,
                  name: stage.name,
                  count: stage.count,
                }))}
              />
            </article>
            <article className={cardClass}>
              <h4 className="mb-5 font-heading text-base font-bold text-ink">Origem dos leads</h4>
              <BarList
                items={reports.sources.map((source) => ({
                  ...source,
                  name: displayName(source.name),
                }))}
              />
            </article>
            <article className={`${cardClass} lg:col-span-2`}>
              <h4 className="mb-5 font-heading text-base font-bold text-ink">Motivos de perda</h4>
              <BarList items={reports.lossReasons} />
            </article>
          </div>
        </>
      )}
    </section>
  );
}
