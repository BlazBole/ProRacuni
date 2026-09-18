import Link from "next/link";
import { Pencil, Plus, Search, Users } from "lucide-react";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { canMutateCompanyData } from "@/domain/auth/access-policy";

export default async function ClientsPage({ params, searchParams }: PageProps<"/companies/[companyId]/clients">) {
  const { companyId } = await params;
  const query = await searchParams;
  const { role } = await requireCompanyAccess(companyId);
  const canMutate = canMutateCompanyData(role);
  const clients = await db.client.findMany({ where: { companyId, archivedAt: null }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true, type: true, taxNumber: true, city: true, email: true, _count: { select: { invoices: true } } } });
  return <><section className="page-heading"><div><span className="eyebrow">Imenik</span><h1>Stranke</h1><p>Fizične in pravne osebe izbranega podjetja.</p></div>{canMutate && <Link className="primary-button" href={`/companies/${companyId}/clients/new`}><Plus size={18} />Dodaj stranko</Link>}</section>{query.updated === "1" && <div className="form-message success page-message">Podatki stranke so posodobljeni.</div>}{query.deleted === "1" && <div className="form-message success page-message">Stranka je bila trajno izbrisana.</div>}<article className="panel list-panel"><div className="list-toolbar"><label className="search-box"><Search size={17} /><input aria-label="Išči" placeholder="Išči po imenu, davčni številki ali e-pošti ..." /></label><span>{clients.length} zapisov</span></div>{clients.length ? <div className="record-list">{clients.map((client) => <div className="record-row" key={client.id}><div className="record-avatar">{client.displayName.slice(0, 2).toUpperCase()}</div><div className="record-copy"><strong>{client.displayName}</strong><span>{client.type === "BUSINESS" ? "Pravna oseba" : "Fizična oseba"}{client.taxNumber ? ` · ${client.taxNumber}` : ""}</span></div><div className="record-meta">{client.email || client.city || "Brez kontakta"}</div><strong className="record-value">{client._count.invoices} računov</strong>{canMutate && <Link className="table-action" href={`/companies/${companyId}/clients/${client.id}/edit`}><Pencil size={14} />Uredi</Link>}</div>)}</div> : <div className="empty-list"><Users size={25} /><strong>Ni še dodanih strank</strong><span>Dodajte prvo stranko za pripravo računa.</span></div>}</article></>;
}
