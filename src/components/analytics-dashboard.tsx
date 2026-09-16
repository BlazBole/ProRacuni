"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Banknote, CalendarClock, CircleAlert, FileText, Gauge, ReceiptText, TrendingUp, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { formatEuro } from "@/lib/format";

type MonthlyMetric = {
  month: number;
  shortLabel: string;
  label: string;
  issued: number;
  payments: number;
  outstanding: number;
  invoiceCount: number;
  averageInvoice: number;
};

type AnalyticsDashboardProps = {
  companyId: string;
  year: number;
  defaultMonth: number;
  summary: {
    issued: number;
    recordedPayments: number;
    outstanding: number;
    invoiceCount: number;
    averageInvoice: number;
    medianInvoice: number;
    paymentRate: number;
    averagePaymentDays: number;
    overdueAmount: number;
    overdueCount: number;
    unknownPaymentCount: number;
    growth: number | null;
    comparisonLabel: string;
  };
  monthly: MonthlyMetric[];
  topClients: Array<{ id: string; name: string; total: number; invoiceCount: number; share: number }>;
  lineTypes: Array<{ type: string; label: string; total: number; share: number }>;
  paymentHealth: Array<{ key: string; label: string; count: number; amount: number; tone: string }>;
};

function Growth({ value, label }: { value: number | null; label: string }) {
  if (value === null) return <small className="analytics-comparison neutral">Novo primerljivo obdobje · {label}</small>;
  const rounded = Math.round(value * 10) / 10;
  const positive = rounded >= 0;
  return <small className={`analytics-comparison ${positive ? "positive" : "negative"}`}>{positive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(rounded).toLocaleString("sl-SI")} % {positive ? "več" : "manj"} · {label}</small>;
}

export function AnalyticsDashboard({ companyId, year, defaultMonth, summary, monthly, topClients, lineTypes, paymentHealth }: AnalyticsDashboardProps) {
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const selected = monthly[selectedMonth];
  const chartMaximum = useMemo(() => Math.max(1, ...monthly.flatMap((month) => [month.issued, month.payments])), [monthly]);
  const bestMonth = monthly.reduce((best, month) => month.issued > best.issued ? month : best, monthly[0]);
  const topClient = topClients[0];

  return <>
    <section className="stats-grid analytics-kpis" aria-label="Ključni statistični podatki">
      <article className="stat-card analytics-stat-card"><div className="stat-icon green"><TrendingUp size={20} /></div><span>Vrednost izdanih računov</span><strong>{formatEuro(summary.issued)}</strong><Growth value={summary.growth} label={summary.comparisonLabel} /></article>
      <article className="stat-card analytics-stat-card"><div className="stat-icon blue"><Banknote size={20} /></div><span>Evidentirana plačila</span><strong>{formatEuro(summary.recordedPayments)}</strong><small>{summary.recordedPayments ? "Po datumih evidentiranih plačil" : "V tem letu še ni zapisov plačil"}</small></article>
      <article className="stat-card analytics-stat-card"><div className="stat-icon amber"><CalendarClock size={20} /></div><span>Odprte terjatve</span><strong>{formatEuro(summary.outstanding)}</strong><small>{summary.overdueCount ? `${summary.overdueCount} zapadlih · ${formatEuro(summary.overdueAmount)}` : "Brez zapadlih znanih terjatev"}</small></article>
      <article className="stat-card analytics-stat-card"><div className="stat-icon violet"><ReceiptText size={20} /></div><span>Povprečen račun</span><strong>{formatEuro(summary.averageInvoice)}</strong><small>Mediana {formatEuro(summary.medianInvoice)} · {summary.invoiceCount} računov</small></article>
    </section>

    <section className="analytics-main-grid">
      <article className="panel analytics-chart-panel">
        <div className="panel-heading analytics-chart-heading"><div><h2>Mesečni pregled</h2><p>Kliknite ali se dotaknite meseca za natančne vrednosti.</p></div><div className="chart-legend"><span><i className="issued" />Izdano</span><span><i className="payments" />Plačila</span></div></div>
        <div className="selected-month-summary" aria-live="polite">
          <div><span>{selected.label} {year}</span><strong>{formatEuro(selected.issued)}</strong><small>vrednost izdanih računov</small></div>
          <div><span>Evidentirana plačila</span><strong>{formatEuro(selected.payments)}</strong><small>po datumu plačila</small></div>
          <div><span>Računi</span><strong>{selected.invoiceCount}</strong><small>povprečno {formatEuro(selected.averageInvoice)}</small></div>
          <div><span>Še odprto</span><strong>{formatEuro(selected.outstanding)}</strong><small>iz računov tega meseca</small></div>
        </div>
        <div className="analytics-chart-scroll">
          <div className="analytics-chart" role="group" aria-label={`Mesečne vrednosti za leto ${year}`}>
            <div className="chart-grid-lines" aria-hidden="true"><span style={{ bottom: "100%" }} /><span style={{ bottom: "75%" }} /><span style={{ bottom: "50%" }} /><span style={{ bottom: "25%" }} /><span style={{ bottom: "0%" }} /></div>
            <div className="chart-y-axis" aria-hidden="true"><span>{formatEuro(chartMaximum)}</span><span>{formatEuro(chartMaximum * 0.75)}</span><span>{formatEuro(chartMaximum * 0.5)}</span><span>{formatEuro(chartMaximum * 0.25)}</span><span>0 €</span></div>
            <div className="monthly-bars">
              {monthly.map((month) => <button type="button" className={selectedMonth === month.month ? "monthly-bar-group selected" : "monthly-bar-group"} key={month.month} onClick={() => setSelectedMonth(month.month)} aria-pressed={selectedMonth === month.month} aria-label={`${month.label}: izdano ${formatEuro(month.issued)}, plačila ${formatEuro(month.payments)}`}>
                <span className="bar-pair"><i className="analytics-bar issued" style={{ height: `${(month.issued / chartMaximum) * 100}%` }} /><i className="analytics-bar payments" style={{ height: `${(month.payments / chartMaximum) * 100}%` }} /></span>
                <small>{month.shortLabel}</small>
              </button>)}
            </div>
          </div>
        </div>
        <div className="chart-explanation"><CircleAlert size={15} /><span>»Izdano« pomeni vrednost računov po datumu izdaje. »Plačila« prikazuje dejanske zapise v evidenci plačil po datumu plačila.</span></div>
      </article>

      <aside className="panel analytics-insights">
        <div className="panel-heading"><div><h2>Ključni vpogledi</h2><p>Kaj izstopa v izbranem letu</p></div><Gauge size={19} /></div>
        <div className="insight-list">
          <div><span className="mini-icon green"><TrendingUp size={17} /></span><p><small>Najmočnejši mesec</small><strong>{bestMonth.issued ? bestMonth.label : "Še brez podatkov"}</strong><em>{bestMonth.issued ? formatEuro(bestMonth.issued) : "—"}</em></p></div>
          <div><span className="mini-icon violet"><Users size={17} /></span><p><small>Največja stranka</small><strong>{topClient?.name || "Še brez podatkov"}</strong><em>{topClient ? `${formatEuro(topClient.total)} · ${topClient.share} %` : "—"}</em></p></div>
          <div><span className="mini-icon blue"><Banknote size={17} /></span><p><small>Plačan delež znanih računov</small><strong>{summary.paymentRate} %</strong><em>{summary.averagePaymentDays ? `Povprečno ${summary.averagePaymentDays} dni do plačila` : "Ni dovolj podatkov o času plačila"}</em></p></div>
          <div><span className={`mini-icon ${summary.overdueCount ? "red" : "green"}`}><CircleAlert size={17} /></span><p><small>Plačilna disciplina</small><strong>{summary.overdueCount ? `${summary.overdueCount} zapadlih računov` : "Brez zapadlih računov"}</strong><em>{summary.unknownPaymentCount ? `${summary.unknownPaymentCount} arhivskih računov brez znanega plačila` : "Vsa stanja plačil so znana"}</em></p></div>
        </div>
      </aside>
    </section>

    <section className="analytics-detail-grid">
      <article className="panel analytics-ranking"><div className="panel-heading"><div><h2>Največje stranke</h2><p>Po vrednosti izdanih računov v letu {year}</p></div></div>{topClients.length ? <div>{topClients.map((client, index) => <Link href={`/companies/${companyId}/invoices?year=${year}&q=${encodeURIComponent(client.name)}`} className="ranking-row" key={client.id}><span className="ranking-number">{index + 1}</span><span><strong>{client.name}</strong><small>{client.invoiceCount} {client.invoiceCount === 1 ? "račun" : client.invoiceCount === 2 ? "računa" : "računov"}</small></span><span><strong>{formatEuro(client.total)}</strong><small>{client.share} % letne vrednosti</small></span></Link>)}</div> : <div className="inline-empty">V izbranem letu ni izdanih računov.</div>}</article>

      <article className="panel analytics-breakdown"><div className="panel-heading"><div><h2>Struktura postavk</h2><p>Storitve, material, stroški in drugo</p></div></div><div className="breakdown-list">{lineTypes.map((line) => <div key={line.type}><div><span>{line.label}</span><strong>{formatEuro(line.total)} <small>{line.share} %</small></strong></div><span className="breakdown-track"><i style={{ width: `${line.share}%` }} /></span></div>)}</div></article>

      <article className="panel analytics-payment-health"><div className="panel-heading"><div><h2>Stanje računov</h2><p>Terjatve z znanim in neznanim plačilom</p></div></div><div className="payment-health-list">{paymentHealth.map((item) => <div key={item.key}><span className={`payment-health-dot ${item.tone}`} /><span><strong>{item.label}</strong><small>{item.count} {item.count === 1 ? "račun" : item.count === 2 ? "računa" : "računov"}</small></span><strong>{formatEuro(item.amount)}</strong></div>)}</div><Link className="analytics-invoices-link" href={`/companies/${companyId}/invoices?year=${year}`}><FileText size={15} />Odpri račune leta {year}</Link></article>
    </section>
  </>;
}
