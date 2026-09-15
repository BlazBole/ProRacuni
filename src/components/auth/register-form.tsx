"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { registerAction } from "@/app/auth-actions";
import { initialActionState } from "@/lib/action-state";

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, initialActionState);
  return (
    <form className="auth-card auth-card-wide" action={action}>
      <div className="auth-lock"><LockKeyhole size={22} /></div><h2>Ustvarite račun</h2><p>Registracija je zaključena šele po potrditvi kode iz e-pošte.</p>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <label><span>Ime in priimek</span><input name="displayName" autoComplete="name" placeholder="Blaž Bole" required />{state.fieldErrors?.displayName?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
      <label><span>E-poštni naslov</span><input name="email" type="email" autoComplete="email" placeholder="ime@podjetje.si" required />{state.fieldErrors?.email?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
      <div className="auth-field-pair"><label><span>Geslo</span><input name="password" type="password" autoComplete="new-password" required />{state.fieldErrors?.password?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label><label><span>Ponovite geslo</span><input name="confirmPassword" type="password" autoComplete="new-password" required />{state.fieldErrors?.confirmPassword?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label></div>
      <small className="password-hint">Najmanj 12 znakov, mala in velika črka ter številka.</small>
      <button className="primary-button auth-submit" disabled={pending} type="submit">{pending ? "Ustvarjanje ..." : <>Ustvari račun <ArrowRight size={17} /></>}</button>
      <small>Račun že imate? <Link href="/login">Prijavite se</Link></small>
    </form>
  );
}
