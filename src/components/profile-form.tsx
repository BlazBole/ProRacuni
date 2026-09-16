"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { updateProfileAction } from "@/app/profile/actions";
import { initialActionState } from "@/lib/action-state";

export function ProfileForm({ displayName, email }: { displayName: string; email: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, initialActionState);
  return (
    <form className="settings-form" action={action}>
      {state.message && <div className={`form-message ${state.success ? "success" : "error"}`} role="status">{state.message}</div>}
      <label><span>Ime in priimek</span><input name="displayName" defaultValue={displayName} autoComplete="name" required />{state.fieldErrors?.displayName?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
      <label><span>E-poštni naslov</span><input value={email} disabled /><small className="form-hint">E-poštni naslov je identiteta računa in ga trenutno ni mogoče spreminjati.</small></label>
      <button className="primary-button" disabled={pending} type="submit"><Save size={17} />{pending ? "Shranjevanje ..." : "Shrani profil"}</button>
    </form>
  );
}
