"use client";

import { useActionState, useState } from "react";
import { ShieldAlert, Trash2, X } from "lucide-react";
import { deleteCompanyAction } from "@/app/companies/actions";
import { initialActionState } from "@/lib/action-state";

export function DeleteCompanyForm({ companyId, companyName, taxNumber }: {
  companyId: string;
  companyName: string;
  taxNumber: string;
}) {
  const deleteForCompany = deleteCompanyAction.bind(null, companyId);
  const [state, action, pending] = useActionState(deleteForCompany, initialActionState);
  const [confirmation, setConfirmation] = useState("");
  const [open, setOpen] = useState(false);
  const visible = open || Boolean(state.message);

  return <article className="panel company-danger-card">
    <div className="form-section-heading">
      <div><h2>Izbris podjetja</h2><p>Trajno odstranite podjetje in vse njegove poslovne podatke.</p></div>
      <span className="form-heading-icon danger"><ShieldAlert size={20} /></span>
    </div>
    {!visible ? <>
      <p className="company-danger-description">Izbrisani bodo podjetje <strong>{companyName}</strong>, stranke, računi, ponudbe, plačila, dokumenti, obvestila in naložene datoteke. Tega dejanja ni mogoče razveljaviti.</p>
      <button className="danger-button" type="button" onClick={() => setOpen(true)}><Trash2 size={16} />Izbriši podjetje</button>
    </> : <form className="delete-invoice-form" action={action}>
      <div className="delete-invoice-heading"><strong>Trajni izbris podjetja</strong><button type="button" aria-label="Prekliči brisanje" onClick={() => { setOpen(false); setConfirmation(""); }}><X size={16} /></button></div>
      <p>Za potrditev izbrisa podjetja <strong>{companyName}</strong> vpišite njegovo davčno številko. Izbris je dokončen.</p>
      <label>
        <span>Vpišite davčno številko <strong>{taxNumber}</strong></span>
        <input name="confirmation" inputMode="numeric" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" spellCheck={false} required />
      </label>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <button className="danger-button wide-button" disabled={pending || confirmation.trim() !== taxNumber} type="submit"><Trash2 size={16} />{pending ? "Brisanje ..." : "Trajno izbriši podjetje"}</button>
    </form>}
  </article>;
}
