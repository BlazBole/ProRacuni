import { BarChart3, CalendarRange, TrendingUp } from "lucide-react";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { formatEuro } from "@/lib/format";

const monthNames = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Avg", "Sep", "Okt", "Nov", "Dec"];

export default async function AnalyticsPage({ params }: PageProps<"/companies/[companyId]/analytics">) {
  const { companyId } = await params;
  await requireCompanyAccess(companyId);
  const year = new Date().getFullYear();
  const invoices = await db.invoice.findMany({ where: { companyId, issueDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) }, status: { notIn: ["DRAFT", "CANCELED"] } }, select: { total: true, paidAmount: true, paymentStatusKnown: true, issueDate: true, paidAt: true, issuedAt: true } });
  const revenue = invoices.reduce((sum, invoice) => sum + Number(invoice.total), 0);
  const paymentKnownInvoices = invoices.filter((invoice) => invoice.paymentStatusKnown);
  const knownRevenue = paymentKnownInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0);
  const paid = paymentKnownInvoices.reduce((sum, invoice) => sum + Number(invoice.paidAmount), 0);
  const monthly = Array.from({ length: 12 }, () => 0);
  invoices.forEach((invoice) => { monthly[invoice.issueDate.getUTCMonth()] += Number(invoice.total); });
  const maximum = Math.max(...monthly, 1);
  const paymentDays = paymentKnownInvoices.filter((invoice) => invoice.paidAt && invoice.issuedAt).map((invoice) => Math.max(0, Math.round((invoice.paidAt!.getTime() - invoice.issuedAt!.getTime()) / 86_400_000)));
  const averagePaymentDays = paymentDays.length ? Math.round(paymentDays.reduce((sum, days) => sum + days, 0) / paymentDays.length) : 0;

  return <><section className="page-heading"><div><span className="eyebrow">Poslovanje</span><h1>Statistika</h1><p>Prihodki in plačila v letu {year}.</p></div></section><section className="stats-grid analytics-cards"><article className="stat-card"><div className="stat-icon green"><TrendingUp size={20} /></div><span>Prihodki {year}</span><strong>{formatEuro(revenue)}</strong><small>{invoices.length} izdanih računov</small></article><article className="stat-card"><div className="stat-icon blue"><BarChart3 size={20} /></div><span>Povprečen račun</span><strong>{formatEuro(invoices.length ? revenue / invoices.length : 0)}</strong><small>{knownRevenue ? `${Math.round((paid / knownRevenue) * 100)} % znane vrednosti plačane` : "Ni podatkov o plačilih"}</small></article><article className="stat-card"><div className="stat-icon amber"><CalendarRange size={20} /></div><span>Povprečno plačilo</span><strong>{averagePaymentDays} dni</strong><small>Na podlagi plačanih računov</small></article></section><article className="panel chart-placeholder"><div className="panel-heading"><div><h2>Prihodki po mesecih</h2><p>Vrednost izdanih računov</p></div></div><div className="bars">{monthly.map((value, index) => <div key={monthNames[index]}><span title={formatEuro(value)} style={{ height: `${value ? Math.max(5, (value / maximum) * 100) : 2}%` }} /><small>{monthNames[index]}</small></div>)}</div></article></>;
}
