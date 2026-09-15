import Link from "next/link";
import { Plus, Search, Users } from "lucide-react";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";

export default async function ClientsPage({ params }: PageProps<"/companies/[companyId]/clients">) {
  const { companyId } = await params;
  await requireCompanyAccess(companyId);
  const clients = await db.client.findMany({ where: { companyId, archivedAt: null }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true, type: true, taxNumber: true, city: true, email: true, _count: { select: { invoices: true } } } });
  return <><section className="page-heading"><div><span className="eyebrow">Imenik</span><h1>Stranke</h1><p>Fizične in pravne osebe izbranega podjetja.</p></div><Link className="primary-button" href={`/companies/${companyId}/clients/new`}><Plus size={18} />Dodaj stranko</Link></section><article className="panel list-panel"><div className="list-toolbar"><label className="search-box"><Search size={17} /><input aria-label="Išči" placeholder="Išči po imenu, davčni številki ali e-pošti ..." /></label><span>{clients.length} zapisov</span></div>{clients.length ? <div className="record-list">{clients.map((client) => <div className="record-row" key={client.id}><div className="record-avatar">{client.displayName.slice(0, 2).toUpperCase()}</div><div className="record-copy"><strong>{client.displayName}</strong><span>{client.type === "BUSINESS" ? "Pravna oseba" : "Fizična oseba"}{client.taxNumber ? ` · ${client.taxNumber}` : ""}</span></div><div className="record-meta">{client.email || client.city || "Brez kontakta"}</div><strong className="record-value">{client._count.invoices} računov</strong></div>)}</div> : <div className="empty-list"><Users size={25} /><strong>Ni še dodanih strank</strong><span>Dodajte prvo stranko za pripravo računa.</span></div>}</article></>;
}
