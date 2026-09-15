import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { InvoiceEditor } from "@/components/invoice-editor";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { formatInvoiceNumber } from "@/domain/invoices/invoice-number";

function toDateInput(date: Date) { return date.toISOString().slice(0, 10); }

export default async function NewInvoicePage({ params }: PageProps<"/companies/[companyId]/invoices/new">) {
  const { companyId } = await params;
  const { company } = await requireCompanyAccess(companyId);
  const clients = await db.client.findMany({ where: { companyId, archivedAt: null }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } });
  const today = new Date();
  const year = today.getUTCFullYear();
  const series = await db.invoiceSeries.findUnique({ where: { companyId_year_prefix: { companyId, year, prefix: "" } }, select: { nextNumber: true } });
  const dueDate = new Date(today); dueDate.setUTCDate(dueDate.getUTCDate() + company.defaultPaymentDays);
  return <><Link className="back-link" href={`/companies/${companyId}/invoices`}><ArrowLeft size={17} />Nazaj na račune</Link><section className="page-heading"><div><span className="eyebrow">Prodaja</span><h1>Nov račun</h1><p>Pripravite postavke, podatke dela in plačilni nalog.</p></div></section>{clients.length === 0 && <div className="form-message error page-message">Pred računom morate dodati vsaj eno stranko. <Link href={`/companies/${companyId}/clients/new`}>Dodaj stranko →</Link></div>}<InvoiceEditor companyId={companyId} clients={clients} place={company.invoicePlace || company.city} paymentDays={company.defaultPaymentDays} numberPreview={formatInvoiceNumber(year, series?.nextNumber ?? 1)} today={toDateInput(today)} dueDate={toDateInput(dueDate)} /></>;
}
