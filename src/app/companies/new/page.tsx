import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CompanyForm } from "@/components/company-form";
import { requireUser } from "@/server/auth/session";

export default async function NewCompanyPage() {
  const user = await requireUser();
  return <AppShell user={user}><Link className="back-link" href="/companies"><ArrowLeft size={17} />Nazaj na podjetja</Link><section className="page-heading"><div><span className="eyebrow">Novo podjetje</span><h1>Dodajte podjetje</h1><p>Vnesite podatke, ki bodo prikazani na računih.</p></div></section><CompanyForm /></AppShell>;
}
