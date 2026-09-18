import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ClientForm } from "@/components/client-form";
import { canMutateCompanyData } from "@/domain/auth/access-policy";
import { requireCompanyAccess } from "@/server/auth/session";

export default async function NewClientPage({ params }: PageProps<"/companies/[companyId]/clients/new">) {
  const { companyId } = await params;
  const { role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) redirect(`/companies/${companyId}/clients`);
  return <><Link className="back-link" href={`/companies/${companyId}/clients`}><ArrowLeft size={17} />Nazaj na stranke</Link><section className="page-heading"><div><span className="eyebrow">Imenik</span><h1>Nova stranka</h1><p>Dodajte fizično ali pravno osebo.</p></div></section><ClientForm companyId={companyId} /></>;
}
