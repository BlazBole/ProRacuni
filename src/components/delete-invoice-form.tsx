"use client";

import { useActionState, useState } from "react";
import { Trash2, X } from "lucide-react";
import { deleteInvoiceAction } from "@/app/companies/[companyId]/invoices/actions";
import { initialActionState } from "@/lib/action-state";

export function DeleteInvoiceForm({
  companyId,
  invoiceId,
  expectedConfirmation,
}: {
  companyId: string;
  invoiceId: string;
  expectedConfirmation: string;
}) {
  const deleteForCompany = deleteInvoiceAction.bind(null, companyId, invoiceId);
  const [state, action, pending] = useActionState(deleteForCompany, initialActionState);
  const [confirmation, setConfirmation] = useState("");
  const [open, setOpen] = useState(false);
  const visible = open || Boolean(state.message);

  if (!visible) {
    return <button className="danger-button wide-button" type="button" onClick={() => setOpen(true)}><Trash2 size={16} />Izbriši račun</button>;
  }

  return <form className="delete-invoice-form" action={action}>
    <div className="delete-invoice-heading"><strong>Trajni izbris</strong><button type="button" aria-label="Prekliči brisanje" onClick={() => { setOpen(false); setConfirmation(""); }}><X size={16} /></button></div>
    <p>Izbrisani bodo tudi povezane postavke in plačila. Tega dejanja ni mogoče razveljaviti.</p>
    <label>
      <span>Za potrditev vpišite <strong>{expectedConfirmation}</strong></span>
      <input name="confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" spellCheck={false} required />
    </label>
    {state.message && <div className="form-message error" role="alert">{state.message}</div>}
    <button className="danger-button wide-button" disabled={pending || confirmation.trim() !== expectedConfirmation} type="submit"><Trash2 size={16} />{pending ? "Brisanje ..." : "Trajno izbriši račun"}</button>
  </form>;
}
