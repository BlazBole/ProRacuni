"use client";

import { useActionState, useState } from "react";
import { ShieldAlert, Trash2, X } from "lucide-react";
import { deleteClientAction } from "@/app/companies/[companyId]/clients/actions";
import { initialActionState } from "@/lib/action-state";

export function DeleteClientForm({ companyId, clientId, displayName, invoiceCount, quoteCount }: {
  companyId: string;
  clientId: string;
  displayName: string;
  invoiceCount: number;
  quoteCount: number;
}) {
  const deleteForClient = deleteClientAction.bind(null, companyId, clientId);
  const [state, action, pending] = useActionState(deleteForClient, initialActionState);
  const [confirmation, setConfirmation] = useState("");
  const [open, setOpen] = useState(false);
  const hasDocuments = invoiceCount > 0 || quoteCount > 0;
  const visible = open || Boolean(state.message);

  return <article className="panel company-danger-card client-danger-card">
    <div className="form-section-heading">
      <div><h2>Izbris stranke</h2><p>Trajno odstranite neuporabljeno stranko iz imenika.</p></div>
      <span className="form-heading-icon danger"><ShieldAlert size={20} /></span>
    </div>
    {hasDocuments ? <div className="protected-delete-note">
      <strong>Izbris ni dovoljen</strong>
      <p>Stranka je povezana z računi ({invoiceCount}) ali ponudbami ({quoteCount}). Zaradi ohranitve poslovne zgodovine jo lahko urejate, ne morete pa je izbrisati.</p>
    </div> : !visible ? <>
      <p className="company-danger-description">Izbrisana bo stranka <strong>{displayName}</strong>. Tega dejanja ni mogoče razveljaviti.</p>
      <button className="danger-button" type="button" onClick={() => setOpen(true)}><Trash2 size={16} />Izbriši stranko</button>
    </> : <form className="delete-invoice-form" action={action}>
      <div className="delete-invoice-heading"><strong>Trajni izbris stranke</strong><button type="button" aria-label="Prekliči brisanje" onClick={() => { setOpen(false); setConfirmation(""); }}><X size={16} /></button></div>
      <p>Za potrditev izbrisa ponovno vpišite prikazano ime stranke. Izbris je dokončen.</p>
      <label>
        <span>Vpišite <strong>{displayName}</strong></span>
        <input name="confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" spellCheck={false} required />
      </label>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <button className="danger-button wide-button" disabled={pending || confirmation.trim() !== displayName} type="submit"><Trash2 size={16} />{pending ? "Brisanje ..." : "Trajno izbriši stranko"}</button>
    </form>}
  </article>;
}
