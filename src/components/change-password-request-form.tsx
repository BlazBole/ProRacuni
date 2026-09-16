"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { beginPasswordChangeAction } from "@/app/password-actions";
import { initialActionState } from "@/lib/action-state";

export function ChangePasswordRequestForm() {
  const [state, action, pending] = useActionState(beginPasswordChangeAction, initialActionState);
  return (
    <form className="settings-form" action={action}>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <p className="form-intro">Najprej potrdite trenutno geslo. Nato vam bomo na prijavni e-poštni naslov poslali enkratno kodo.</p>
      <label><span>Trenutno geslo</span><input name="currentPassword" type="password" autoComplete="current-password" required />{state.fieldErrors?.currentPassword?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
      <button className="secondary-button" disabled={pending} type="submit"><KeyRound size={17} />{pending ? "Preverjanje ..." : "Pošlji kodo za spremembo"}</button>
    </form>
  );
}
