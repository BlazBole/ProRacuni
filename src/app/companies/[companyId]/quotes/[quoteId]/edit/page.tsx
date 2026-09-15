import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { QuoteEditor } from "@/components/quote-editor";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";

function toDateInput(date: Date) { return date.toISOString().slice(0, 10); }

type EditQuotePageProps = { params: Promise<{ companyId: string; quoteId: string }> };

export default async function EditQuotePage({ params }: EditQuotePageProps) {
  const { companyId, quoteId } = await params;
  const { company, role } = await requireCompanyAccess(companyId);
  const quote = await db.quote.findFirst({ where: { id: quoteId, companyId }, include: { lines: { orderBy: { sortOrder: "asc" } } } });
  if (!quote) notFound();
  if (quote.status !== "DRAFT" || role === "VIEWER") redirect(`/companies/${companyId}/quotes/${quoteId}`);
  const clients = await db.client.findMany({ where: { companyId, archivedAt: null }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } });

  return <>
    <Link className="back-link" href={`/companies/${companyId}/quotes/${quoteId}`}><ArrowLeft size={17} />Nazaj na ponudbo</Link>
    <section className="page-heading"><div><span className="eyebrow">Ponudba {quote.number}</span><h1>Uredi osnutek ponudbe</h1><p>Spremenite stranko, veljavnost, postavke, objekt ali pogoje.</p></div></section>
    <QuoteEditor companyId={companyId} clients={clients} place={company.invoicePlace || company.city} numberPreview={quote.number} today={toDateInput(quote.issueDate)} validUntil={toDateInput(quote.validUntil)} initialQuote={{
      id: quote.id,
      number: quote.number,
      clientId: quote.clientId,
      place: quote.place,
      issueDate: toDateInput(quote.issueDate),
      validUntil: toDateInput(quote.validUntil),
      workLocationName: quote.workLocationName ?? "",
      workLocationAddress: quote.workLocationAddress ?? "",
      notes: quote.notes ?? "",
      terms: quote.terms ?? "",
      lines: quote.lines.map((line) => ({ id: line.id, type: line.type, description: line.description, notes: line.notes ?? "", quantity: Number(line.quantity), unit: line.unit, price: Number(line.unitPrice) })),
    }} />
  </>;
}
