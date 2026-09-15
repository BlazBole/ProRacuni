import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { QuoteEditor } from "@/components/quote-editor";
import { formatQuoteNumber } from "@/domain/quotes/quote-number";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";

function toDateInput(date: Date) { return date.toISOString().slice(0, 10); }

type NewQuotePageProps = { params: Promise<{ companyId: string }> };

export default async function NewQuotePage({ params }: NewQuotePageProps) {
  const { companyId } = await params;
  const { company } = await requireCompanyAccess(companyId);
  const clients = await db.client.findMany({ where: { companyId, archivedAt: null }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } });
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const validUntil = new Date(today);
  validUntil.setUTCDate(validUntil.getUTCDate() + 14);
  const year = today.getUTCFullYear();
  const series = await db.quoteSeries.findUnique({ where: { companyId_year_prefix: { companyId, year, prefix: "P" } }, select: { nextNumber: true } });

  return <>
    <Link className="back-link" href={`/companies/${companyId}/quotes`}><ArrowLeft size={17} />Nazaj na ponudbe</Link>
    <section className="page-heading"><div><span className="eyebrow">Prodaja</span><h1>Nova ponudba</h1><p>Pripravite sledljivo ponudbo oziroma predračun za stranko.</p></div></section>
    {clients.length === 0 && <div className="form-message error page-message">Pred ponudbo morate dodati vsaj eno stranko. <Link href={`/companies/${companyId}/clients/new`}>Dodaj stranko →</Link></div>}
    <QuoteEditor companyId={companyId} clients={clients} place={company.invoicePlace || company.city} numberPreview={formatQuoteNumber(year, series?.nextNumber ?? 1)} today={toDateInput(today)} validUntil={toDateInput(validUntil)} />
  </>;
}
