"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { loginAction } from "@/app/auth-actions";
import { initialActionState } from "@/lib/action-state";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initialActionState);
  return (
    <form className="auth-card" action={action}>
      <div className="auth-lock"><LockKeyhole size={22} /></div><h2>Dobrodošli nazaj</h2><p>Po preverjanju gesla vam bomo poslali šestmestno kodo.</p>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <label><span>E-poštni naslov</span><div className="input-with-icon"><Mail size={17} /><input name="email" type="email" autoComplete="email" placeholder="ime@podjetje.si" required /></div>{state.fieldErrors?.email?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
      <label><span>Geslo</span><input name="password" type="password" autoComplete="current-password" placeholder="Vaše geslo" required />{state.fieldErrors?.password?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
      <button className="primary-button auth-submit" disabled={pending} type="submit">{pending ? "Preverjanje ..." : <>Nadaljuj z e-poštno kodo <ArrowRight size={17} /></>}</button>
      <small>Še nimate računa? <Link href="/register">Ustvarite ga</Link></small>
    </form>
  );
}
