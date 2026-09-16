import { requireCompanyAccess } from "@/server/auth/session";
import { CompanySettingsForm } from "@/components/company-settings-form";

export default async function CompanySettingsPage({ params }: PageProps<"/companies/[companyId]/settings">) {
  const { companyId } = await params;
  const { company, role } = await requireCompanyAccess(companyId);
  return <><section className="page-heading"><div><span className="eyebrow">Podjetje</span><h1>Nastavitve</h1><p>Uredite podatke, logotip, privzete vrednosti in računovodska obvestila.</p></div><span className="role-badge">{role === "OWNER" ? "Lastnik" : role === "ACCOUNTANT" ? "Računovodja" : "Vpogled"}</span></section>{role === "VIEWER" ? <div className="form-message error page-message">Imate dovoljenje samo za vpogled. Podatke lahko spremeni lastnik ali računovodja.</div> : <CompanySettingsForm company={company} />}</>;
}
