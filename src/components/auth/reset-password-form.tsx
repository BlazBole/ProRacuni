"use client";

import { useActionState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { cancelPasswordResetAction, completePasswordResetAction } from "@/app/password-actions";
import { initialActionState } from "@/lib/action-state";

export function ResetPasswordForm({ profileFlow }: { profileFlow: boolean }) {
  const [state, action, pending] = useActionState(completePasswordResetAction, initialActionState);
  return (
    <section className="mfa-card password-reset-card">
      <div className="mfa-icon"><ShieldCheck size={28} /></div>
      <span className="eyebrow">Varna sprememba</span>
      <h1>Nastavite novo geslo</h1>
      <p>Vnesite šestmestno kodo iz e-pošte in izberite novo geslo.</p>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <form action={action}>
        <label htmlFor="code">E-poštna koda</label>
        <div className="code-input"><KeyRound size={19} /><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required /></div>
        {state.fieldErrors?.code?.map((error) => <small className="field-error" key={error}>{error}</small>)}
        <label><span>Novo geslo</span><input name="password" type="password" autoComplete="new-password" minLength={12} required />{state.fieldErrors?.password?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
        <label><span>Ponovite novo geslo</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} required />{state.fieldErrors?.confirmPassword?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
        <small className="password-help">Najmanj 12 znakov, velika in mala črka ter številka.</small>
        <button className="primary-button" disabled={pending} type="submit">{pending ? "Shranjevanje ..." : "Varno spremeni geslo"}</button>
      </form>
      <form className="mfa-actions" action={cancelPasswordResetAction}><button type="submit">{profileFlow ? "Nazaj na profil" : "Prekliči in se vrni na prijavo"}</button></form>
    </section>
  );
}
