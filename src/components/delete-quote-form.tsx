"use client";

import { useActionState, useState } from "react";
import { Trash2, X } from "lucide-react";
import { deleteQuoteAction } from "@/app/companies/[companyId]/quotes/actions";
import { initialActionState } from "@/lib/action-state";

export function DeleteQuoteForm({
  companyId,
  quoteId,
  expectedConfirmation,
}: {
  companyId: string;
  quoteId: string;
  expectedConfirmation: string;
}) {
  const deleteForCompany = deleteQuoteAction.bind(null, companyId, quoteId);
  const [state, action, pending] = useActionState(deleteForCompany, initialActionState);
  const [confirmation, setConfirmation] = useState("");
  const [open, setOpen] = useState(false);
  const visible = open || Boolean(state.message);

  if (!visible) {
    return <button className="danger-button wide-button" type="button" onClick={() => setOpen(true)}><Trash2 size={16} />Izbriši ponudbo</button>;
  }

  return <form className="delete-invoice-form" action={action}>
    <div className="delete-invoice-heading"><strong>Trajni izbris</strong><button type="button" aria-label="Prekliči brisanje" onClick={() => { setOpen(false); setConfirmation(""); }}><X size={16} /></button></div>
    <p>Izbrisane bodo tudi vse postavke ponudbe. Tega dejanja ni mogoče razveljaviti.</p>
    <label>
      <span>Za potrditev vpišite <strong>{expectedConfirmation}</strong></span>
      <input name="confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" spellCheck={false} required />
    </label>
    {state.message && <div className="form-message error" role="alert">{state.message}</div>}
    <button className="danger-button wide-button" disabled={pending || confirmation.trim() !== expectedConfirmation} type="submit"><Trash2 size={16} />{pending ? "Brisanje ..." : "Trajno izbriši ponudbo"}</button>
  </form>;
}
