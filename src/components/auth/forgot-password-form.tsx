"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Mail, Send } from "lucide-react";
import { requestPasswordResetAction } from "@/app/password-actions";
import { initialActionState } from "@/lib/action-state";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, initialActionState);
  return (
    <form className="auth-card" action={action}>
      <Link className="back-link" href="/login"><ArrowLeft size={16} />Nazaj na prijavo</Link>
      <div className="auth-lock"><Mail size={22} /></div>
      <h2>Pozabljeno geslo</h2>
      <p>Vnesite e-poštni naslov. Če račun obstaja, boste prejeli šestmestno kodo.</p>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <label>
        <span>E-poštni naslov</span>
        <div className="input-with-icon"><Mail size={17} /><input name="email" type="email" autoComplete="email" placeholder="ime@podjetje.si" required /></div>
        {state.fieldErrors?.email?.map((error) => <small className="field-error" key={error}>{error}</small>)}
      </label>
      <button className="primary-button auth-submit" disabled={pending} type="submit">{pending ? "Pošiljanje ..." : <>Pošlji varnostno kodo <Send size={17} /></>}</button>
    </form>
  );
}
