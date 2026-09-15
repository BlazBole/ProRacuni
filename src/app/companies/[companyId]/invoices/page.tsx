import Link from "next/link";
import { Check, Eye, FileText, Pencil, Plus } from "lucide-react";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { formatDate, formatEuro, invoiceStatus } from "@/lib/format";
import { issueInvoiceAction, markInvoicePaidAction } from "./actions";

export default async function InvoicesPage({ params, searchParams }: PageProps<"/companies/[companyId]/invoices">) {
  const { companyId } = await params;
  const { role } = await requireCompanyAccess(companyId);
  const query = await searchParams;
  const invoices = await db.invoice.findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, select: { id: true, number: true, status: true, issueDate: true, dueDate: true, total: true, paidAmount: true, client: { select: { displayName: true } } } });
  const issueForCompany = issueInvoiceAction.bind(null, companyId);
  const paidForCompany = markInvoicePaidAction.bind(null, companyId);
  return <><section className="page-heading"><div><span className="eyebrow">Prodaja</span><h1>Računi</h1><p>Pregled osnutkov, izdanih računov in plačil.</p></div><Link className="primary-button" href={`/companies/${companyId}/invoices/new`}><Plus size={18} />Nov račun</Link></section>{query.created === "1" && <div className="form-message success page-message">Osnutek računa je shranjen.</div>}{query.deleted === "1" && <div className="form-message success page-message">Račun je bil izbrisan. Naslednja številka je pravilno posodobljena.</div>}<article className="panel"><div className="table-wrap">{invoices.length ? <table><thead><tr><th>Račun</th><th>Stranka</th><th>Datum</th><th>Zapade</th><th>Znesek</th><th>Status</th><th>Dejanje</th></tr></thead><tbody>{invoices.map((invoice) => { const state = invoiceStatus(invoice.status, invoice.dueDate); return <tr key={invoice.id}><td><strong>{invoice.number || "Osnutek"}</strong></td><td>{invoice.client.displayName}</td><td>{formatDate(invoice.issueDate)}</td><td>{formatDate(invoice.dueDate)}</td><td><strong>{formatEuro(invoice.total)}</strong></td><td><span className={`status ${state.tone}`}>{state.label}</span></td><td><div className="table-actions"><Link className="table-action preview" href={`/companies/${companyId}/invoices/${invoice.id}`}><Eye size={14} />Pregled</Link>{role !== "VIEWER" && invoice.status === "DRAFT" ? <><Link className="table-action" href={`/companies/${companyId}/invoices/${invoice.id}/edit`}><Pencil size={14} />Uredi</Link><form action={issueForCompany}><input type="hidden" name="invoiceId" value={invoice.id} /><button className="table-action" type="submit">Izdaj račun</button></form></> : role !== "VIEWER" && ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) ? <form action={paidForCompany}><input type="hidden" name="invoiceId" value={invoice.id} /><button className="table-action paid" type="submit"><Check size={14} />Označi plačano</button></form> : null}</div></td></tr>; })}</tbody></table> : <div className="empty-list"><FileText size={25} /><strong>Ni še nobenega računa</strong><span>Ustvarite prvi osnutek računa.</span></div>}</div></article></>;
}
