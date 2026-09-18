import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Download, ExternalLink, FileText, Pencil } from "lucide-react";
import { DeleteInvoiceForm } from "@/components/delete-invoice-form";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { formatDate, formatEuro, invoiceStatus } from "@/lib/format";
import { issueInvoiceAction, markInvoicePaidAction } from "../actions";

function snapshotValue(snapshot: unknown, key: string, fallback = "-") {
  if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)) {
    const value = (snapshot as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return fallback;
}

function legacyMaterialNames(metadata: unknown): string[] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return [];
  const materials = (metadata as Record<string, unknown>).materials;
  if (!Array.isArray(materials)) return [];
  return materials.flatMap((material) => {
    if (!material || typeof material !== "object" || Array.isArray(material)) return [];
    const name = (material as Record<string, unknown>).name;
    return typeof name === "string" && name.trim() ? [name] : [];
  });
}

export default async function InvoiceDetailPage({ params, searchParams }: PageProps<"/companies/[companyId]/invoices/[invoiceId]">) {
  const { companyId, invoiceId } = await params;
  const query = await searchParams;
  const { role } = await requireCompanyAccess(companyId);
  const invoice = await db.invoice.findFirst({
    where: { id: invoiceId, companyId },
    include: {
      lines: { orderBy: { sortOrder: "asc" } },
      client: { select: { displayName: true } },
      sourceQuote: { select: { id: true, number: true } },
    },
  });
  if (!invoice) notFound();

  const state = invoiceStatus(invoice.status, invoice.dueDate, invoice.paymentStatusKnown);
  const pdfUrl = `/api/companies/${companyId}/invoices/${invoice.id}/pdf`;
  const editUrl = `/companies/${companyId}/invoices/${invoice.id}/edit`;
  const issueForCompany = issueInvoiceAction.bind(null, companyId);
  const paidForCompany = markInvoicePaidAction.bind(null, companyId);
  const legacyMaterials = legacyMaterialNames(invoice.legacyMetadata);

  return <>
    <Link className="back-link" href={`/companies/${companyId}/invoices`}><ArrowLeft size={17} />Nazaj na račune</Link>
    <section className="page-heading invoice-detail-heading">
      <div><span className="eyebrow">Pregled računa</span><h1>{invoice.number ?? "Osnutek računa"}</h1><p>{invoice.client.displayName} · izdan {formatDate(invoice.issueDate)}</p></div>
      <div className="heading-actions">
        {!invoice.isLegacyReadOnly && invoice.status === "DRAFT" && role !== "VIEWER" && <Link className="secondary-button" href={editUrl}><Pencil size={16} />Uredi osnutek</Link>}
        {!invoice.isLegacyReadOnly && <><a className="secondary-button" href={pdfUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} />Odpri PDF</a><a className="primary-button" href={`${pdfUrl}?download=1`}><Download size={16} />Prenesi PDF</a></>}
      </div>
    </section>
    {query.updated === "1" && <div className="form-message success page-message">Spremembe osnutka so shranjene.</div>}
    {invoice.isLegacyReadOnly && <div className="form-message page-message">Arhivski račun je bil prenesen iz stare aplikacije. Omogočen je samo vpogled v razpoložljive podatke; urejanje, brisanje, spreminjanje plačila in PDF niso na voljo.</div>}
    {invoice.legacyOriginalNumber && invoice.legacyOriginalNumber !== invoice.number && <div className="form-message page-message">Izvorna številka v stari bazi je bila {invoice.legacyOriginalNumber}; ob potrjenem uvozu je bila popravljena na {invoice.number}.</div>}
    {invoice.sourceQuote && <div className="form-message success page-message">Ta osnutek je nastal iz ponudbe <Link href={`/companies/${companyId}/quotes/${invoice.sourceQuote.id}`}>{invoice.sourceQuote.number} →</Link></div>}
    <section className="invoice-detail-grid">
      <article className="panel invoice-preview-card">
        <div className="invoice-preview-top"><div><span className="eyebrow">Izdajatelj</span><h2>{snapshotValue(invoice.issuerSnapshot, "name")}</h2><p>{snapshotValue(invoice.issuerSnapshot, "addressLine1")}<br />{snapshotValue(invoice.issuerSnapshot, "postalCode", "")} {snapshotValue(invoice.issuerSnapshot, "city", "")}</p></div><span className={`status ${state.tone}`}>{state.label}</span></div>
        <div className="invoice-party"><span>Prejemnik</span><strong>{snapshotValue(invoice.clientSnapshot, "displayName", invoice.client.displayName)}</strong><p>{snapshotValue(invoice.clientSnapshot, "addressLine1")}<br />{snapshotValue(invoice.clientSnapshot, "postalCode", "")} {snapshotValue(invoice.clientSnapshot, "city", "")}</p></div>
        <div className="invoice-meta-row"><div><span>Kraj izdaje</span><strong>{invoice.place}</strong></div><div><span>Datum izdaje</span><strong>{formatDate(invoice.issueDate)}</strong></div><div><span>Datum storitve</span><strong>{formatDate(invoice.serviceDate)}</strong></div><div><span>Rok plačila</span><strong>{formatDate(invoice.dueDate)}</strong></div></div>
        {(invoice.workLocationName || invoice.workLocationAddress) && <div className="invoice-work-location"><span>Objekt / lokacija dela</span><strong>{invoice.workLocationName}</strong><p>{invoice.workLocationAddress}</p></div>}
        <div className="table-wrap"><table className="responsive-data-table line-detail-table"><thead><tr><th>Poz.</th><th>Opis</th><th>Količina</th><th>Enota</th><th>Cena</th><th>Skupaj</th></tr></thead><tbody>{invoice.lines.map((line) => <tr key={line.id}><td data-label="Pozicija">{line.sortOrder}</td><td data-label="Opis" className="responsive-primary-cell"><strong>{line.description}</strong>{line.notes && <small className="invoice-line-notes">{line.notes}</small>}</td><td data-label="Količina">{Number(line.quantity).toLocaleString("sl-SI")}</td><td data-label="Enota">{line.unit}</td><td data-label="Cena">{formatEuro(line.unitPrice)}</td><td data-label="Skupaj"><strong>{formatEuro(line.lineTotal)}</strong></td></tr>)}</tbody></table></div>
        {legacyMaterials.length > 0 && <div className="invoice-work-location"><span>Material iz stare baze</span><ul>{legacyMaterials.map((material, index) => <li key={`${index}-${material}`}>{material}</li>)}</ul><small>Količine in cene materiala v stari bazi niso bile shranjene.</small></div>}
        <div className="invoice-preview-bottom"><div>{invoice.notes && <><span>Opomba</span><p>{invoice.notes}</p></>}</div><div><span>Vmesni znesek <strong>{formatEuro(invoice.subtotal)}</strong></span><span>DDV <strong>{formatEuro(invoice.taxTotal)}</strong></span><span className="preview-total">Skupaj <strong>{formatEuro(invoice.total)}</strong></span></div></div>
      </article>
      <aside className="right-column">
        <article className="panel settings-card"><h2>Dokumenti</h2>{invoice.isLegacyReadOnly ? <p>Izvorni PDF ni bil shranjen v stari bazi, zato za ta arhivski zapis ni na voljo.</p> : <><p>PDF se ustvari iz shranjenih podatkov računa.</p><div className="document-actions"><a href={pdfUrl} target="_blank" rel="noreferrer"><FileText size={18} /><span><strong>Predogled PDF</strong><small>Odpri v novem zavihku</small></span><ExternalLink size={15} /></a><a href={`${pdfUrl}?download=1`}><Download size={18} /><span><strong>Prenesi račun</strong><small>Datoteka PDF</small></span></a></div></>}</article>
        {!invoice.isLegacyReadOnly && role !== "VIEWER" && <article className="panel settings-card invoice-actions-card">
          <h2>Dejanja</h2>
          <p>Uredite stanje ali trajno izbrišite račun.</p>
          <div className="invoice-state-actions">
            {invoice.status === "DRAFT" ? <>
              <Link className="secondary-button wide-button" href={editUrl}><Pencil size={16} />Uredi osnutek</Link>
              <form action={issueForCompany}><input type="hidden" name="invoiceId" value={invoice.id} /><button className="primary-button wide-button" type="submit">Izdaj račun</button></form>
            </> : ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) ? <form action={paidForCompany}><input type="hidden" name="invoiceId" value={invoice.id} /><button className="primary-button wide-button" type="submit"><Check size={16} />Označi plačano</button></form> : <p>Za stanje računa ni dodatnih dejanj.</p>}
          </div>
          <div className="danger-zone"><DeleteInvoiceForm companyId={companyId} invoiceId={invoice.id} expectedConfirmation={invoice.number ?? "OSNUTEK"} /></div>
        </article>}
      </aside>
    </section>
  </>;
}
