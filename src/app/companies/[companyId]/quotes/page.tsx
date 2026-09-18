import Link from "next/link";
import { Eye, FileCheck2, Pencil, Plus } from "lucide-react";
import { quoteStatus } from "@/domain/quotes/quote-status";
import { formatDate, formatEuro } from "@/lib/format";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { expireQuotes } from "./actions";

type QuotesPageProps = { params: Promise<{ companyId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function QuotesPage({ params, searchParams }: QuotesPageProps) {
  const { companyId } = await params;
  const query = await searchParams;
  const { role } = await requireCompanyAccess(companyId);
  await expireQuotes(companyId);
  const quotes = await db.quote.findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, select: { id: true, number: true, status: true, issueDate: true, validUntil: true, total: true, client: { select: { displayName: true } }, convertedInvoice: { select: { id: true, number: true } } } });

  return <>
    <section className="page-heading"><div><span className="eyebrow">Prodaja</span><h1>Ponudbe</h1><p>Sledljive ponudbe in predračuni od osnutka do računa.</p></div>{role !== "VIEWER" && <Link className="primary-button" href={`/companies/${companyId}/quotes/new`}><Plus size={18} />Nova ponudba</Link>}</section>
    {query.deleted === "1" && <div className="form-message success page-message">Ponudba je bila izbrisana. Naslednja številka je pravilno posodobljena.</div>}
    <article className="panel"><div className="table-wrap">{quotes.length ? <table className="responsive-data-table"><thead><tr><th>Ponudba</th><th>Stranka</th><th>Datum</th><th>Velja do</th><th>Znesek</th><th>Status</th><th>Dejanje</th></tr></thead><tbody>{quotes.map((quote) => { const state = quoteStatus(quote.status, quote.validUntil); return <tr key={quote.id}><td data-label="Ponudba"><strong>{quote.number}</strong></td><td data-label="Stranka" className="responsive-primary-cell">{quote.client.displayName}</td><td data-label="Datum">{formatDate(quote.issueDate)}</td><td data-label="Velja do">{formatDate(quote.validUntil)}</td><td data-label="Znesek"><strong>{formatEuro(quote.total)}</strong></td><td data-label="Status"><span className={`status ${state.tone}`}>{state.label}</span></td><td data-label="Dejanje" className="responsive-actions-cell"><div className="table-actions"><Link className="table-action preview" href={`/companies/${companyId}/quotes/${quote.id}`}><Eye size={14} />Pregled</Link>{role !== "VIEWER" && quote.status === "DRAFT" && <Link className="table-action" href={`/companies/${companyId}/quotes/${quote.id}/edit`}><Pencil size={14} />Uredi</Link>}{quote.convertedInvoice && <Link className="table-action paid" href={`/companies/${companyId}/invoices/${quote.convertedInvoice.id}`}>Račun {quote.convertedInvoice.number ?? "osnutek"}</Link>}</div></td></tr>; })}</tbody></table> : <div className="empty-list"><FileCheck2 size={25} /><strong>Ni še nobene ponudbe</strong><span>Ustvarite prvo sledljivo ponudbo za stranko.</span></div>}</div></article>
  </>;
}
