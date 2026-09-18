import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Download, ExternalLink, FileText, Pencil, ReceiptText, Send, X } from "lucide-react";
import { DeleteQuoteForm } from "@/components/delete-quote-form";
import { quoteStatus } from "@/domain/quotes/quote-status";
import { formatDate, formatEuro } from "@/lib/format";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { approveQuoteAction, convertQuoteToInvoiceAction, expireQuotes, markQuoteSentAction, rejectQuoteAction } from "../actions";

function snapshotValue(snapshot: unknown, key: string, fallback = "-") {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)) {
    const value = (snapshot as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return fallback;
}

type QuoteDetailPageProps = {
  params: Promise<{ companyId: string; quoteId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function QuoteDetailPage({ params, searchParams }: QuoteDetailPageProps) {
  const { companyId, quoteId } = await params;
  const query = await searchParams;
  const { role } = await requireCompanyAccess(companyId);
  await expireQuotes(companyId, quoteId);
  const quote = await db.quote.findFirst({ where: { id: quoteId, companyId }, include: { lines: { orderBy: { sortOrder: "asc" } }, client: { select: { displayName: true } }, convertedInvoice: { select: { id: true, number: true } } } });
  if (!quote) notFound();

  const state = quoteStatus(quote.status, quote.validUntil);
  const pdfUrl = `/api/companies/${companyId}/quotes/${quote.id}/pdf`;
  const editUrl = `/companies/${companyId}/quotes/${quote.id}/edit`;
  const sentForCompany = markQuoteSentAction.bind(null, companyId);
  const approveForCompany = approveQuoteAction.bind(null, companyId);
  const rejectForCompany = rejectQuoteAction.bind(null, companyId);
  const convertForCompany = convertQuoteToInvoiceAction.bind(null, companyId);

  return <>
    <Link className="back-link" href={`/companies/${companyId}/quotes`}><ArrowLeft size={17} />Nazaj na ponudbe</Link>
    <section className="page-heading invoice-detail-heading">
      <div><span className="eyebrow">Pregled ponudbe</span><h1>{quote.number}</h1><p>{quote.client.displayName} · velja do {formatDate(quote.validUntil)}</p></div>
      <div className="heading-actions">{quote.status === "DRAFT" && role !== "VIEWER" && <Link className="secondary-button" href={editUrl}><Pencil size={16} />Uredi ponudbo</Link>}<a className="secondary-button" href={pdfUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} />Odpri PDF</a><a className="primary-button" href={`${pdfUrl}?download=1`}><Download size={16} />Prenesi PDF</a></div>
    </section>
    {query.created === "1" && <div className="form-message success page-message">Ponudba {quote.number} je shranjena.</div>}
    {query.updated === "1" && <div className="form-message success page-message">Spremembe ponudbe so shranjene.</div>}
    <section className="invoice-detail-grid">
      <article className="panel invoice-preview-card">
        <div className="invoice-preview-top"><div><span className="eyebrow">Ponudnik</span><h2>{snapshotValue(quote.issuerSnapshot, "name")}</h2><p>{snapshotValue(quote.issuerSnapshot, "addressLine1")}<br />{snapshotValue(quote.issuerSnapshot, "postalCode", "")} {snapshotValue(quote.issuerSnapshot, "city", "")}</p></div><span className={`status ${state.tone}`}>{state.label}</span></div>
        <div className="invoice-party"><span>Prejemnik</span><strong>{snapshotValue(quote.clientSnapshot, "displayName", quote.client.displayName)}</strong><p>{snapshotValue(quote.clientSnapshot, "addressLine1")}<br />{snapshotValue(quote.clientSnapshot, "postalCode", "")} {snapshotValue(quote.clientSnapshot, "city", "")}</p></div>
        <div className="invoice-meta-row quote-meta-row"><div><span>Kraj izdaje</span><strong>{quote.place}</strong></div><div><span>Datum ponudbe</span><strong>{formatDate(quote.issueDate)}</strong></div><div><span>Velja do</span><strong>{formatDate(quote.validUntil)}</strong></div></div>
        {(quote.workLocationName || quote.workLocationAddress) && <div className="invoice-work-location"><span>Objekt / lokacija dela</span><strong>{quote.workLocationName}</strong><p>{quote.workLocationAddress}</p></div>}
        <div className="table-wrap"><table className="responsive-data-table line-detail-table"><thead><tr><th>Poz.</th><th>Opis</th><th>Količina</th><th>Enota</th><th>Cena</th><th>Skupaj</th></tr></thead><tbody>{quote.lines.map((line) => <tr key={line.id}><td data-label="Pozicija">{line.sortOrder}</td><td data-label="Opis" className="responsive-primary-cell"><strong>{line.description}</strong>{line.notes && <small className="invoice-line-notes">{line.notes}</small>}</td><td data-label="Količina">{Number(line.quantity).toLocaleString("sl-SI")}</td><td data-label="Enota">{line.unit}</td><td data-label="Cena">{formatEuro(line.unitPrice)}</td><td data-label="Skupaj"><strong>{formatEuro(line.lineTotal)}</strong></td></tr>)}</tbody></table></div>
        <div className="invoice-preview-bottom"><div>{quote.notes && <><span>Opomba</span><p>{quote.notes}</p></>}{quote.terms && <><span>Pogoji ponudbe</span><p>{quote.terms}</p></>}</div><div><span>Vmesni znesek <strong>{formatEuro(quote.subtotal)}</strong></span><span>DDV <strong>{formatEuro(quote.taxTotal)}</strong></span><span className="preview-total">Skupaj <strong>{formatEuro(quote.total)}</strong></span></div></div>
      </article>
      <aside className="right-column">
        <article className="panel settings-card"><h2>Dokumenti</h2><p>Predračun je jasno označen in ima svojo številko.</p><div className="document-actions"><a href={pdfUrl} target="_blank" rel="noreferrer"><FileText size={18} /><span><strong>Predogled PDF</strong><small>Odpri v novem zavihku</small></span><ExternalLink size={15} /></a><a href={`${pdfUrl}?download=1`}><Download size={18} /><span><strong>Prenesi ponudbo</strong><small>Datoteka PDF</small></span></a></div></article>
        <article className="panel settings-card legal-info-card"><h2>Pomembno</h2><p>Predračun ni račun. Po izvedbi storitve oziroma dobavi blaga je treba izdati račun.</p></article>
        {role !== "VIEWER" && <article className="panel settings-card invoice-actions-card"><h2>Potek ponudbe</h2><p>Status zagotavlja sledljivost od priprave do računa.</p><div className="invoice-state-actions">
          {quote.status === "DRAFT" && <><Link className="secondary-button wide-button" href={editUrl}><Pencil size={16} />Uredi ponudbo</Link><form action={sentForCompany}><input type="hidden" name="quoteId" value={quote.id} /><button className="secondary-button wide-button" type="submit"><Send size={16} />Označi kot poslano</button></form><form action={approveForCompany}><input type="hidden" name="quoteId" value={quote.id} /><button className="primary-button wide-button" type="submit"><Check size={16} />Odobri ponudbo</button></form></>}
          {quote.status === "SENT" && <><form action={approveForCompany}><input type="hidden" name="quoteId" value={quote.id} /><button className="primary-button wide-button" type="submit"><Check size={16} />Odobri ponudbo</button></form><form action={rejectForCompany}><input type="hidden" name="quoteId" value={quote.id} /><button className="danger-button wide-button" type="submit"><X size={16} />Zavrni ponudbo</button></form></>}
          {quote.status === "APPROVED" && <form action={convertForCompany}><input type="hidden" name="quoteId" value={quote.id} /><button className="primary-button wide-button" type="submit"><ReceiptText size={16} />Pretvori v osnutek računa</button></form>}
          {quote.status === "CONVERTED" && quote.convertedInvoice && <Link className="primary-button wide-button" href={`/companies/${companyId}/invoices/${quote.convertedInvoice.id}`}><ReceiptText size={16} />Odpri račun {quote.convertedInvoice.number ?? "(osnutek)"}</Link>}
          {["REJECTED", "EXPIRED"].includes(quote.status) && <p>Ta ponudba je zaključena in je ni mogoče pretvoriti v račun.</p>}
        </div><div className="danger-zone"><DeleteQuoteForm companyId={companyId} quoteId={quote.id} expectedConfirmation={quote.number} /></div></article>}
      </aside>
    </section>
  </>;
}
