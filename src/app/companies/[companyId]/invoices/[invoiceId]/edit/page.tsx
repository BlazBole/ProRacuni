import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { InvoiceEditor } from "@/components/invoice-editor";
import { formatInvoiceNumber } from "@/domain/invoices/invoice-number";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";

function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

type EditInvoicePageProps = {
  params: Promise<{ companyId: string; invoiceId: string }>;
};

export default async function EditInvoicePage({ params }: EditInvoicePageProps) {
  const { companyId, invoiceId } = await params;
  const { company, role } = await requireCompanyAccess(companyId);
  const invoice = await db.invoice.findFirst({
    where: { id: invoiceId, companyId },
    include: { lines: { orderBy: { sortOrder: "asc" } } },
  });

  if (!invoice) notFound();
  if (invoice.status !== "DRAFT" || invoice.isLegacyReadOnly || role === "VIEWER") {
    redirect(`/companies/${companyId}/invoices/${invoiceId}`);
  }

  const clients = await db.client.findMany({
    where: { companyId, archivedAt: null },
    orderBy: { displayName: "asc" },
    select: { id: true, displayName: true },
  });
  const year = invoice.issueDate.getUTCFullYear();
  const series = await db.invoiceSeries.findUnique({
    where: { companyId_year_prefix: { companyId, year, prefix: "" } },
    select: { nextNumber: true },
  });

  return <>
    <Link className="back-link" href={`/companies/${companyId}/invoices/${invoiceId}`}><ArrowLeft size={17} />Nazaj na osnutek</Link>
    <section className="page-heading"><div><span className="eyebrow">Prodaja</span><h1>Uredi osnutek</h1><p>Spremenite stranko, datume, postavke, objekt ali opombo.</p></div></section>
    <InvoiceEditor
      companyId={companyId}
      clients={clients}
      place={company.invoicePlace || company.city}
      paymentDays={company.defaultPaymentDays}
      numberPreview={formatInvoiceNumber(year, series?.nextNumber ?? 1)}
      today={toDateInput(invoice.issueDate)}
      dueDate={toDateInput(invoice.dueDate)}
      initialInvoice={{
        id: invoice.id,
        clientId: invoice.clientId,
        place: invoice.place,
        issueDate: toDateInput(invoice.issueDate),
        serviceDate: toDateInput(invoice.serviceDate),
        dueDate: toDateInput(invoice.dueDate),
        workLocationName: invoice.workLocationName ?? "",
        workLocationAddress: invoice.workLocationAddress ?? "",
        notes: invoice.notes ?? "",
        lines: invoice.lines.map((line) => ({
          id: line.id,
          type: line.type,
          description: line.description,
          notes: line.notes ?? "",
          quantity: Number(line.quantity),
          unit: line.unit,
          price: Number(line.unitPrice),
        })),
      }}
    />
  </>;
}
