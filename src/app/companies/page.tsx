import Link from "next/link";
import Image from "next/image";
import { Building2, FileText, Plus, UserRound, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { db } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const query = await searchParams;
  const user = await requireUser();
  const memberships = await db.companyMembership.findMany({
    where: { userId: user.id },
    orderBy: { company: { name: "asc" } },
    select: { role: true, company: { select: { id: true, name: true, taxNumber: true, city: true, logoDocumentId: true, _count: { select: { clients: true, invoices: true } } } } },
  });
  const companyIds = memberships.map((membership) => membership.company.id);
  const openInvoices = companyIds.length ? await db.invoice.count({ where: { companyId: { in: companyIds }, paymentStatusKnown: true, status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] } } }) : 0;
  const firstName = user.displayName.split(" ")[0];

  return <AppShell user={user}>
    <section className="page-heading dashboard-heading"><div><span className="eyebrow">Računovodski delovni prostor</span><h1>Dobrodošli, {firstName}.</h1><p>Izberite podjetje ali dodajte novo podjetje, ki ga vodite.</p></div><div className="heading-actions"><Link className="secondary-button" href="/profile"><UserRound size={18} />Moj profil</Link><Link className="primary-button" href="/companies/new"><Plus size={18} />Dodaj podjetje</Link></div></section>
    {query.deleted === "1" && <div className="form-message success page-message" role="status">Podjetje in vsi njegovi poslovni podatki so bili trajno izbrisani.</div>}
    <section className="workspace-stats"><article><span className="mini-icon green"><Building2 size={18} /></span><div><strong>{memberships.length}</strong><small>podjetij v upravljanju</small></div></article><article><span className="mini-icon blue"><FileText size={18} /></span><div><strong>{memberships.reduce((sum, item) => sum + item.company._count.invoices, 0)}</strong><small>vseh računov</small></div></article><article><span className="mini-icon amber"><FileText size={18} /></span><div><strong>{openInvoices}</strong><small>odprtih računov</small></div></article><article><span className="mini-icon violet"><Users size={18} /></span><div><strong>{memberships.reduce((sum, item) => sum + item.company._count.clients, 0)}</strong><small>strank</small></div></article></section>
    {memberships.length ? <section className="company-card-grid">{memberships.map(({ company, role }) => <Link className="company-card" href={`/companies/${company.id}`} key={company.id}><div className="company-card-top">{company.logoDocumentId ? <Image unoptimized src={`/api/documents/${company.logoDocumentId}`} width={47} height={47} alt={`Logotip podjetja ${company.name}`} /> : <span>{company.name.slice(0, 2).toUpperCase()}</span>}<span className="status green">Aktivno</span></div><h2>{company.name}</h2><p>Davčna št. {company.taxNumber} · {company.city}</p><div className="company-card-metrics"><span><strong>{company._count.invoices}</strong> računov</span><span><strong>{company._count.clients}</strong> strank</span><span>{role === "OWNER" ? "Lastnik" : role === "ACCOUNTANT" ? "Računovodja" : "Vpogled"}</span></div><div className="company-card-open">Odpri podjetje <span>→</span></div></Link>)}</section> : <article className="panel empty-state"><span className="empty-icon"><Building2 size={28} /></span><h2>Dodajte prvo podjetje</h2><p>Po dodajanju boste tukaj videli račune, stranke in statistiko vsakega podjetja.</p><Link className="primary-button" href="/companies/new"><Plus size={18} />Dodaj podjetje</Link></article>}
  </AppShell>;
}
