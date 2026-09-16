import { CalendarRange } from "lucide-react";
import { AnalyticsDashboard } from "@/components/analytics-dashboard";
import { differenceInDays, median, percentage, percentageChange } from "@/domain/analytics/metrics";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";

const monthNames = ["Januar", "Februar", "Marec", "April", "Maj", "Junij", "Julij", "Avgust", "September", "Oktober", "November", "December"];
const monthShortNames = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Avg", "Sep", "Okt", "Nov", "Dec"];
const includedStatuses = ["ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE"] as const;

function firstQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export const metadata = { title: "Statistika" };

export default async function AnalyticsPage({ params, searchParams }: PageProps<"/companies/[companyId]/analytics">) {
  const { companyId } = await params;
  await requireCompanyAccess(companyId);
  const query = await searchParams;
  const now = new Date();
  const currentYear = now.getFullYear();

  const yearRows = await db.invoice.findMany({
    where: { companyId, year: { not: null } },
    distinct: ["year"],
    orderBy: { year: "desc" },
    select: { year: true },
  });
  const years = [...new Set([currentYear, ...yearRows.flatMap(({ year }) => year ? [year] : [])])].sort((left, right) => right - left);
  const requestedYear = Number(firstQueryValue(query.year));
  const year = Number.isInteger(requestedYear) && years.includes(requestedYear) ? requestedYear : currentYear;
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
  const previousYearStart = new Date(Date.UTC(year - 1, 0, 1));
  const previousYearEnd = yearStart;

  const [invoices, payments, previousInvoices, lines] = await Promise.all([
    db.invoice.findMany({
      where: { companyId, issueDate: { gte: yearStart, lt: yearEnd }, status: { in: [...includedStatuses] } },
      select: { id: true, total: true, paidAmount: true, paymentStatusKnown: true, issueDate: true, dueDate: true, paidAt: true, issuedAt: true, status: true, clientId: true, client: { select: { displayName: true } } },
    }),
    db.payment.findMany({
      where: { invoice: { companyId }, paidAt: { gte: yearStart, lt: yearEnd } },
      select: { amount: true, paidAt: true },
    }),
    db.invoice.findMany({
      where: { companyId, issueDate: { gte: previousYearStart, lt: previousYearEnd }, status: { in: [...includedStatuses] } },
      select: { total: true, issueDate: true },
    }),
    db.invoiceLine.findMany({
      where: { invoice: { companyId, issueDate: { gte: yearStart, lt: yearEnd }, status: { in: [...includedStatuses] } } },
      select: { type: true, lineTotal: true },
    }),
  ]);

  const issued = invoices.reduce((sum, invoice) => sum + Number(invoice.total), 0);
  const recordedPayments = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const knownInvoices = invoices.filter((invoice) => invoice.paymentStatusKnown);
  const knownTotal = knownInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0);
  const knownPaid = knownInvoices.reduce((sum, invoice) => sum + Math.min(Number(invoice.total), Number(invoice.paidAmount)), 0);
  const outstanding = knownInvoices.reduce((sum, invoice) => sum + Math.max(0, Number(invoice.total) - Number(invoice.paidAmount)), 0);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const overdueInvoices = knownInvoices.filter((invoice) => Math.max(0, Number(invoice.total) - Number(invoice.paidAmount)) > 0 && (invoice.status === "OVERDUE" || invoice.dueDate < today));
  const overdueAmount = overdueInvoices.reduce((sum, invoice) => sum + Math.max(0, Number(invoice.total) - Number(invoice.paidAmount)), 0);
  const paymentDays = knownInvoices.flatMap((invoice) => invoice.paidAt && invoice.issuedAt ? [differenceInDays(invoice.paidAt, invoice.issuedAt)] : []);

  const monthly = Array.from({ length: 12 }, (_, month) => ({
    month,
    shortLabel: monthShortNames[month],
    label: monthNames[month],
    issued: 0,
    payments: 0,
    outstanding: 0,
    invoiceCount: 0,
    averageInvoice: 0,
  }));
  for (const invoice of invoices) {
    const month = invoice.issueDate.getUTCMonth();
    monthly[month].issued += Number(invoice.total);
    monthly[month].invoiceCount += 1;
    if (invoice.paymentStatusKnown) monthly[month].outstanding += Math.max(0, Number(invoice.total) - Number(invoice.paidAmount));
  }
  for (const payment of payments) monthly[payment.paidAt.getUTCMonth()].payments += Number(payment.amount);
  for (const month of monthly) month.averageInvoice = month.invoiceCount ? month.issued / month.invoiceCount : 0;

  const comparableMonthCount = year === currentYear ? now.getMonth() + 1 : 12;
  const comparableIssued = monthly.slice(0, comparableMonthCount).reduce((sum, month) => sum + month.issued, 0);
  const previousComparableIssued = previousInvoices.filter((invoice) => invoice.issueDate.getUTCMonth() < comparableMonthCount).reduce((sum, invoice) => sum + Number(invoice.total), 0);

  const clientMap = new Map<string, { id: string; name: string; total: number; invoiceCount: number }>();
  for (const invoice of invoices) {
    const current = clientMap.get(invoice.clientId) ?? { id: invoice.clientId, name: invoice.client.displayName, total: 0, invoiceCount: 0 };
    current.total += Number(invoice.total);
    current.invoiceCount += 1;
    clientMap.set(invoice.clientId, current);
  }
  const topClients = [...clientMap.values()].sort((left, right) => right.total - left.total).slice(0, 5).map((client) => ({ ...client, share: percentage(client.total, issued) }));

  const lineTypeLabels = { SERVICE: "Storitve", MATERIAL: "Material", EXPENSE: "Stroški", OTHER: "Drugo" } as const;
  const lineTotals = new Map<string, number>(Object.keys(lineTypeLabels).map((type) => [type, 0]));
  for (const line of lines) lineTotals.set(line.type, (lineTotals.get(line.type) ?? 0) + Number(line.lineTotal));
  const allLineTotal = [...lineTotals.values()].reduce((sum, value) => sum + value, 0);
  const lineTypes = Object.entries(lineTypeLabels).map(([type, label]) => ({ type, label, total: lineTotals.get(type) ?? 0, share: percentage(lineTotals.get(type) ?? 0, allLineTotal) })).sort((left, right) => right.total - left.total);

  const paidInvoices = knownInvoices.filter((invoice) => Number(invoice.total) - Number(invoice.paidAmount) <= 0 || invoice.status === "PAID");
  const openInvoices = knownInvoices.filter((invoice) => !paidInvoices.includes(invoice) && !overdueInvoices.includes(invoice));
  const unknownInvoices = invoices.filter((invoice) => !invoice.paymentStatusKnown);
  const paymentHealth = [
    { key: "paid", label: "Plačano", count: paidInvoices.length, amount: paidInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0), tone: "green" },
    { key: "open", label: "Odprto", count: openInvoices.length, amount: openInvoices.reduce((sum, invoice) => sum + Math.max(0, Number(invoice.total) - Number(invoice.paidAmount)), 0), tone: "amber" },
    { key: "overdue", label: "Zapadlo", count: overdueInvoices.length, amount: overdueAmount, tone: "red" },
    { key: "unknown", label: "Plačilo ni znano", count: unknownInvoices.length, amount: unknownInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0), tone: "violet" },
  ];

  const lastMonthWithData = monthly.reduce((last, month) => month.issued || month.payments ? month.month : last, 0);
  const defaultMonth = year === currentYear ? now.getMonth() : lastMonthWithData;

  return <>
    <section className="page-heading analytics-page-heading"><div><span className="eyebrow">Poslovanje</span><h1>Statistika</h1><p>Podroben pregled izdanih računov, plačil, strank in postavk.</p></div><form className="analytics-year-picker" method="get"><CalendarRange size={17} /><label htmlFor="analytics-year">Leto</label><select id="analytics-year" name="year" defaultValue={year}>{years.map((availableYear) => <option value={availableYear} key={availableYear}>{availableYear}</option>)}</select><button type="submit">Prikaži</button></form></section>
    <AnalyticsDashboard
      companyId={companyId}
      year={year}
      defaultMonth={defaultMonth}
      summary={{
        issued,
        recordedPayments,
        outstanding,
        invoiceCount: invoices.length,
        averageInvoice: invoices.length ? issued / invoices.length : 0,
        medianInvoice: median(invoices.map((invoice) => Number(invoice.total))),
        paymentRate: percentage(knownPaid, knownTotal),
        averagePaymentDays: paymentDays.length ? Math.round(paymentDays.reduce((sum, days) => sum + days, 0) / paymentDays.length) : 0,
        overdueAmount,
        overdueCount: overdueInvoices.length,
        unknownPaymentCount: unknownInvoices.length,
        growth: percentageChange(comparableIssued, previousComparableIssued),
        comparisonLabel: year === currentYear ? `enako obdobje ${year - 1}` : `leto ${year - 1}`,
      }}
      monthly={monthly}
      topClients={topClients}
      lineTypes={lineTypes}
      paymentHealth={paymentHealth}
    />
  </>;
}
