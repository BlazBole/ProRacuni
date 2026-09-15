import Link from "next/link";
import { ArrowRight, CircleAlert, ClipboardList, Clock3, Eye, FileCheck2, Plus, TrendingUp, Users } from "lucide-react";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { formatDate, formatEuro, invoiceStatus } from "@/lib/format";

export default async function CompanyDashboardPage({ params }: PageProps<"/companies/[companyId]">) {
  const { companyId } = await params;
  const { company } = await requireCompanyAccess(companyId);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [monthRevenue, invoiceCount, clientCount, openRows, overdueCount, recentInvoices] = await Promise.all([
    db.invoice.aggregate({ where: { companyId, issueDate: { gte: monthStart }, status: { notIn: ["DRAFT", "CANCELED"] } }, _sum: { total: true } }),
    db.invoice.count({ where: { companyId } }),
    db.client.count({ where: { companyId, archivedAt: null } }),
    db.invoice.findMany({ where: { companyId, status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] } }, select: { total: true, paidAmount: true } }),
    db.invoice.count({ where: { companyId, OR: [{ status: "OVERDUE" }, { status: "ISSUED", dueDate: { lt: now } }] } }),
    db.invoice.findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, number: true, status: true, issueDate: true, dueDate: true, total: true, client: { select: { displayName: true } } } }),
  ]);
  const openAmount = openRows.reduce((sum, row) => sum + Number(row.total) - Number(row.paidAmount), 0);
  const base = `/companies/${companyId}`;

  return <>
    <section className="page-heading dashboard-heading"><div><span className="eyebrow">Pregled podjetja</span><h1>{company.name}</h1><p>{company.addressLine1}, {company.postalCode} {company.city}</p></div><Link className="primary-button desktop-action" href={`${base}/invoices/new`}><Plus size={18} />Ustvari račun</Link></section>
    <section className="stats-grid" aria-label="Ključni podatki"><article className="stat-card"><div className="stat-icon green"><TrendingUp size={20} /></div><span>Prihodki ta mesec</span><strong>{formatEuro(monthRevenue._sum.total)}</strong><small>Izdani in plačani računi</small></article><article className="stat-card"><div className="stat-icon blue"><FileCheck2 size={20} /></div><span>Vsi računi</span><strong>{invoiceCount}</strong><small>Osnutki in izdani računi</small></article><article className="stat-card"><div className="stat-icon amber"><Clock3 size={20} /></div><span>Odprte terjatve</span><strong>{formatEuro(openAmount)}</strong><small>{openRows.length} računov čaka na plačilo</small></article><article className="stat-card"><div className="stat-icon violet"><Users size={20} /></div><span>Aktivne stranke</span><strong>{clientCount}</strong><small>Fizične in pravne osebe</small></article></section>
    <section className="content-grid"><article className="panel invoice-panel"><div className="panel-heading"><div><h2>Zadnji računi</h2><p>Najnovejša aktivnost podjetja</p></div><Link className="text-link" href={`${base}/invoices`}>Vsi računi <ArrowRight size={16} /></Link></div>{recentInvoices.length ? <div className="table-wrap"><table><thead><tr><th>Račun</th><th>Stranka</th><th>Datum</th><th>Zapade</th><th>Znesek</th><th>Status</th><th>Pregled</th></tr></thead><tbody>{recentInvoices.map((invoice) => { const state = invoiceStatus(invoice.status, invoice.dueDate); return <tr key={invoice.id}><td><strong>{invoice.number || "Osnutek"}</strong></td><td>{invoice.client.displayName}</td><td>{formatDate(invoice.issueDate)}</td><td>{formatDate(invoice.dueDate)}</td><td><strong>{formatEuro(invoice.total)}</strong></td><td><span className={`status ${state.tone}`}>{state.label}</span></td><td><Link className="table-action preview" href={`${base}/invoices/${invoice.id}`}><Eye size={14} />Odpri</Link></td></tr>; })}</tbody></table></div> : <div className="inline-empty">Podjetje še nima računov.</div>}</article><aside className="right-column"><article className="panel attention-panel"><div className="panel-heading compact"><div><h2>Zahteva pozornost</h2><p>Stvari, ki jih je dobro urediti</p></div></div><div className="attention-item"><span className={`attention-icon ${overdueCount ? "red" : "green"}`}><CircleAlert size={18} /></span><div><strong>{overdueCount ? `${overdueCount} zapadlih računov` : "Brez zapadlih računov"}</strong><small>{overdueCount ? "Preverite odprte terjatve" : "Vse je urejeno"}</small></div><ArrowRight size={17} /></div></article><article className="panel quick-panel"><div className="panel-heading compact"><div><h2>Hitri dostop</h2></div></div><Link href={`${base}/invoices/new`}><span className="mini-icon blue"><FileCheck2 size={18} /></span><span><strong>Nov račun</strong><small>Pripravite nov osnutek</small></span><ArrowRight size={17} /></Link><Link href={`${base}/quotes/new`}><span className="mini-icon amber"><ClipboardList size={18} /></span><span><strong>Nova ponudba</strong><small>Pripravite ponudbo ali predračun</small></span><ArrowRight size={17} /></Link><Link href={`${base}/clients/new`}><span className="mini-icon violet"><Users size={18} /></span><span><strong>Dodaj stranko</strong><small>Fizična ali pravna oseba</small></span><ArrowRight size={17} /></Link></article></aside></section>
  </>;
}
