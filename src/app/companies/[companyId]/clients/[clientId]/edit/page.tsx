import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ClientForm } from "@/components/client-form";
import { DeleteClientForm } from "@/components/delete-client-form";
import { canMutateCompanyData } from "@/domain/auth/access-policy";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";

type EditClientPageProps = { params: Promise<{ companyId: string; clientId: string }> };

export default async function EditClientPage({ params }: EditClientPageProps) {
  const { companyId, clientId } = await params;
  const { role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) redirect(`/companies/${companyId}/clients`);

  const client = await db.client.findFirst({
    where: { id: clientId, companyId, archivedAt: null },
    select: {
      id: true,
      type: true,
      displayName: true,
      firstName: true,
      lastName: true,
      businessName: true,
      taxNumber: true,
      registrationNumber: true,
      addressLine1: true,
      postalCode: true,
      city: true,
      countryCode: true,
      email: true,
      phone: true,
      notes: true,
      _count: { select: { invoices: true, quotes: true } },
    },
  });
  if (!client) notFound();

  return <>
    <Link className="back-link" href={`/companies/${companyId}/clients`}><ArrowLeft size={17} />Nazaj na stranke</Link>
    <section className="page-heading"><div><span className="eyebrow">Imenik</span><h1>Uredi stranko</h1><p>Uredite vse poslovne in kontaktne podatke za {client.displayName}.</p></div></section>
    <ClientForm companyId={companyId} initialClient={{
      id: client.id,
      type: client.type,
      firstName: client.firstName ?? "",
      lastName: client.lastName ?? "",
      businessName: client.businessName ?? "",
      taxNumber: client.taxNumber ?? "",
      registrationNumber: client.registrationNumber ?? "",
      addressLine1: client.addressLine1 ?? "",
      postalCode: client.postalCode ?? "",
      city: client.city ?? "",
      countryCode: client.countryCode,
      email: client.email ?? "",
      phone: client.phone ?? "",
      notes: client.notes ?? "",
    }} />
    <DeleteClientForm companyId={companyId} clientId={client.id} displayName={client.displayName} invoiceCount={client._count.invoices} quoteCount={client._count.quotes} />
  </>;
}
