import { requireCompanyAccess } from "@/server/auth/session";
import { CompanySettingsForm } from "@/components/company-settings-form";
import { DeleteCompanyForm } from "@/components/delete-company-form";

export default async function CompanySettingsPage({ params }: PageProps<"/companies/[companyId]/settings">) {
  const { companyId } = await params;
  const { company, role } = await requireCompanyAccess(companyId);
  return <>
    <section className="page-heading"><div><span className="eyebrow">Podjetje</span><h1>Nastavitve</h1><p>Uredite podatke, logotip, privzete vrednosti in računovodska obvestila.</p></div><span className="role-badge">{role === "OWNER" ? "Lastnik" : role === "ACCOUNTANT" ? "Računovodja" : "Vpogled"}</span></section>
    {role === "VIEWER" ? <div className="form-message error page-message">Imate dovoljenje samo za vpogled. Podatke lahko spremeni lastnik ali računovodja.</div> : <CompanySettingsForm company={company} />}
    {role === "OWNER" && <DeleteCompanyForm companyId={company.id} companyName={company.name} taxNumber={company.taxNumber} />}
    {role === "ACCOUNTANT" && <article className="panel company-danger-card"><div className="form-section-heading"><div><h2>Izbris podjetja</h2><p>Podjetje lahko trajno izbriše samo njegov lastnik.</p></div><span className="form-heading-icon danger"><span aria-hidden="true">!</span></span></div></article>}
  </>;
}
