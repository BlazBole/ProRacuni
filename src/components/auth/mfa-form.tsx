"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { KeyRound, MailCheck } from "lucide-react";
import { cancelMfaAction, resendMfaAction, verifyMfaAction } from "@/app/auth-actions";
import { initialActionState } from "@/lib/action-state";

export function MfaForm({ emailHint, expiresAt, resent, queryError }: { emailHint: string; expiresAt: string; resent: boolean; queryError?: string }) {
  const [state, action, pending] = useActionState(verifyMfaAction, initialActionState);
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
  useEffect(() => { const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000); return () => window.clearInterval(timer); }, []);
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  const queryMessage = queryError === "rate-limit" ? "Dosežena je omejitev ponovnih pošiljanj. Poskusite pozneje." : queryError === "delivery" ? "Kode ni bilo mogoče ponovno poslati." : null;

  return (
    <section className="mfa-card">
      <Link className="brand mfa-brand" href="/login"><span className="brand-mark">PR</span><span><strong>ProRačuni</strong><small>Varna prijava</small></span></Link>
      <div className="mfa-icon"><MailCheck size={28} /></div><span className="eyebrow">Drugi varnostni korak</span><h1>Preverite e-pošto</h1><p>Šestmestno kodo smo poslali na <strong>{emailHint}</strong>.</p>
      {(state.message || queryMessage) && <div className="form-message error" role="alert">{state.message || queryMessage}</div>}{resent && <div className="form-message success">Nova koda je bila poslana.</div>}
      <form action={action}><label htmlFor="code">Potrditvena koda</label><div className="code-input"><KeyRound size={19} /><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" autoFocus required /></div>{state.fieldErrors?.code?.map((error) => <small className="field-error" key={error}>{error}</small>)}<button className="primary-button" disabled={pending || seconds === 0} type="submit">{pending ? "Preverjanje ..." : "Potrdi in nadaljuj"}</button></form>
      <div className="mfa-meta"><span>Koda poteče čez {minutes}:{remainder}</span></div><div className="mfa-actions"><form action={resendMfaAction}><button type="submit">Pošlji novo kodo</button></form><span>·</span><form action={cancelMfaAction}><button type="submit">Prekliči prijavo</button></form></div>
    </section>
  );
}
