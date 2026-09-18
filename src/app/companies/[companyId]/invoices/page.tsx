import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Eye, FileText, Filter, Pencil, Plus, Search, X } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { formatDate, formatEuro, invoiceStatus } from "@/lib/format";
import { parseInvoiceFilters } from "@/domain/invoices/filters";
import { issueInvoiceAction, markInvoicePaidAction } from "./actions";

const PAGE_SIZE = 50;

function utcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function pageHref(companyId: string, filters: ReturnType<typeof parseInvoiceFilters>, page: number) {
  const parameters = new URLSearchParams();
  if (filters.q) parameters.set("q", filters.q);
  if (filters.status !== "ALL") parameters.set("status", filters.status);
  if (filters.source !== "ALL") parameters.set("source", filters.source);
  if (filters.year) parameters.set("year", String(filters.year));
  if (filters.from) parameters.set("from", filters.from);
  if (filters.to) parameters.set("to", filters.to);
  if (page > 1) parameters.set("page", String(page));
  const query = parameters.toString();
  return `/companies/${companyId}/invoices${query ? `?${query}` : ""}`;
}

export default async function InvoicesPage({ params, searchParams }: PageProps<"/companies/[companyId]/invoices">) {
  const { companyId } = await params;
  const { role } = await requireCompanyAccess(companyId);
  const query = await searchParams;
  const filters = parseInvoiceFilters(query);
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const where: Prisma.InvoiceWhereInput = { companyId };

  if (filters.q) {
    where.OR = [
      { number: { contains: filters.q, mode: "insensitive" } },
      { client: { is: { displayName: { contains: filters.q, mode: "insensitive" } } } },
    ];
  }
  if (filters.year) where.year = filters.year;
  if (filters.source === "LEGACY") where.isLegacyReadOnly = true;
  if (filters.source === "CURRENT") where.isLegacyReadOnly = false;
  if (filters.from || filters.to) {
    const issueDate: Prisma.DateTimeFilter = {};
    if (filters.from) issueDate.gte = utcDate(filters.from);
    if (filters.to) {
      const exclusiveEnd = utcDate(filters.to);
      exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
      issueDate.lt = exclusiveEnd;
    }
    where.issueDate = issueDate;
  }
  if (filters.status === "OPEN") {
    where.paymentStatusKnown = true;
    where.status = { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] };
  } else if (filters.status === "OVERDUE") {
    where.paymentStatusKnown = true;
    where.AND = [{ OR: [{ status: "OVERDUE" }, { status: { in: ["ISSUED", "PARTIALLY_PAID"] }, dueDate: { lt: today } }] }];
  } else if (filters.status === "UNKNOWN") {
    where.paymentStatusKnown = false;
  } else if (filters.status !== "ALL") {
    where.status = filters.status;
  }

  const [total, years] = await Promise.all([
    db.invoice.count({ where }),
    db.invoice.findMany({ where: { companyId, year: { not: null } }, distinct: ["year"], orderBy: { year: "desc" }, select: { year: true } }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(filters.page, pageCount);
  const invoices = await db.invoice.findMany({
    where,
    orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { id: true, number: true, status: true, paymentStatusKnown: true, isLegacyReadOnly: true, issueDate: true, dueDate: true, total: true, paidAmount: true, client: { select: { displayName: true } } },
  });
  const hasFilters = Boolean(filters.q || filters.year || filters.from || filters.to || filters.status !== "ALL" || filters.source !== "ALL");
  const issueForCompany = issueInvoiceAction.bind(null, companyId);
  const paidForCompany = markInvoicePaidAction.bind(null, companyId);

  return <>
    <section className="page-heading"><div><span className="eyebrow">Prodaja</span><h1>Računi</h1><p>Pregled, iskanje in filtriranje računov.</p></div><Link className="primary-button" href={`/companies/${companyId}/invoices/new`}><Plus size={18} />Nov račun</Link></section>
    {query.created === "1" && <div className="form-message success page-message">Osnutek računa je shranjen.</div>}
    {query.deleted === "1" && <div className="form-message success page-message">Račun je bil izbrisan. Naslednja številka je pravilno posodobljena.</div>}
    <form className="invoice-filters panel" method="get">
      <div className="filter-heading"><span><Filter size={18} />Filtri računov</span>{hasFilters && <Link href={`/companies/${companyId}/invoices`}><X size={15} />Počisti filtre</Link>}</div>
      <div className="filter-grid">
        <label className="filter-search"><span>Številka ali stranka</span><div className="input-with-icon"><Search size={16} /><input name="q" defaultValue={filters.q} placeholder="npr. 2026-12 ali Novak" /></div></label>
        <label><span>Status</span><select name="status" defaultValue={filters.status}><option value="ALL">Vsi statusi</option><option value="DRAFT">Osnutek</option><option value="OPEN">Odprto za plačilo</option><option value="PAID">Plačano</option><option value="OVERDUE">Zapadlo</option><option value="CANCELED">Preklicano</option><option value="UNKNOWN">Plačilo ni znano</option></select></label>
        <label><span>Leto</span><select name="year" defaultValue={filters.year ?? ""}><option value="">Vsa leta</option>{years.flatMap(({ year }) => year ? [<option value={year} key={year}>{year}</option>] : [])}</select></label>
        <label><span>Vrsta zapisa</span><select name="source" defaultValue={filters.source}><option value="ALL">Vsi zapisi</option><option value="CURRENT">Novi računi</option><option value="LEGACY">Arhivski računi</option></select></label>
        <label><span>Od datuma</span><input name="from" type="date" defaultValue={filters.from} /></label>
        <label><span>Do datuma</span><input name="to" type="date" defaultValue={filters.to} /></label>
      </div>
      <button className="primary-button filter-submit" type="submit"><Search size={16} />Prikaži rezultate</button>
    </form>
    <article className="panel">
      <div className="result-summary"><strong>{total}</strong> {total === 1 ? "račun" : total === 2 ? "računa" : "računov"}{hasFilters && <span>ustreza izbranim filtrom</span>}</div>
      <div className="table-wrap">{invoices.length ? <table className="responsive-data-table"><thead><tr><th>Račun</th><th>Stranka</th><th>Datum</th><th>Zapade</th><th>Znesek</th><th>Status</th><th>Dejanje</th></tr></thead><tbody>{invoices.map((invoice) => { const state = invoiceStatus(invoice.status, invoice.dueDate, invoice.paymentStatusKnown); return <tr key={invoice.id}><td data-label="Račun"><strong>{invoice.number || "Osnutek"}</strong>{invoice.isLegacyReadOnly && <small className="invoice-line-notes">Arhivski zapis</small>}</td><td data-label="Stranka" className="responsive-primary-cell">{invoice.client.displayName}</td><td data-label="Datum">{formatDate(invoice.issueDate)}</td><td data-label="Zapade">{formatDate(invoice.dueDate)}</td><td data-label="Znesek"><strong>{formatEuro(invoice.total)}</strong></td><td data-label="Status"><span className={`status ${state.tone}`}>{state.label}</span></td><td data-label="Dejanje" className="responsive-actions-cell"><div className="table-actions"><Link className="table-action preview" href={`/companies/${companyId}/invoices/${invoice.id}`}><Eye size={14} />Pregled</Link>{!invoice.isLegacyReadOnly && role !== "VIEWER" && invoice.status === "DRAFT" ? <><Link className="table-action" href={`/companies/${companyId}/invoices/${invoice.id}/edit`}><Pencil size={14} />Uredi</Link><form action={issueForCompany}><input type="hidden" name="invoiceId" value={invoice.id} /><button className="table-action" type="submit">Izdaj račun</button></form></> : !invoice.isLegacyReadOnly && invoice.paymentStatusKnown && role !== "VIEWER" && ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) ? <form action={paidForCompany}><input type="hidden" name="invoiceId" value={invoice.id} /><button className="table-action paid" type="submit"><Check size={14} />Označi plačano</button></form> : null}</div></td></tr>; })}</tbody></table> : <div className="empty-list"><FileText size={25} /><strong>Ni najdenih računov</strong><span>{hasFilters ? "Spremenite ali počistite filtre." : "Ustvarite prvi osnutek računa."}</span></div>}</div>
      {pageCount > 1 && <nav className="pagination" aria-label="Strani računov"><Link className={currentPage <= 1 ? "disabled" : ""} aria-disabled={currentPage <= 1} href={pageHref(companyId, filters, Math.max(1, currentPage - 1))}><ChevronLeft size={16} />Prejšnja</Link><span>Stran {currentPage} od {pageCount}</span><Link className={currentPage >= pageCount ? "disabled" : ""} aria-disabled={currentPage >= pageCount} href={pageHref(companyId, filters, Math.min(pageCount, currentPage + 1))}>Naslednja<ChevronRight size={16} /></Link></nav>}
    </article>
  </>;
}
