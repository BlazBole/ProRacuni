"use client";

import { useActionState } from "react";
import { Building2, Save } from "lucide-react";
import { createCompanyAction } from "@/app/companies/actions";
import { initialActionState } from "@/lib/action-state";

function ErrorText({ errors }: { errors?: string[] }) {
  return errors?.map((error) => <small className="field-error" key={error}>{error}</small>);
}

export function CompanyForm() {
  const [state, action, pending] = useActionState(createCompanyAction, initialActionState);
  return (
    <form className="panel entity-form" action={action}>
      <div className="form-section-heading"><div><h2>Podatki podjetja</h2><p>Obvezni podatki se bodo pozneje uporabili na izdanih računih.</p></div><span className="form-heading-icon"><Building2 size={20} /></span></div>
      {state.message && <div className="form-message error" role="alert">{state.message}</div>}
      <div className="field-grid two">
        <label className="full"><span>Naziv podjetja *</span><input name="name" placeholder="Primer storitve d.o.o." required /><ErrorText errors={state.fieldErrors?.name} /></label>
        <label><span>Davčna številka *</span><input name="taxNumber" inputMode="numeric" placeholder="12345678" required /><ErrorText errors={state.fieldErrors?.taxNumber} /></label>
        <label><span>Matična številka *</span><input name="registrationNumber" inputMode="numeric" placeholder="1234567000" required /><ErrorText errors={state.fieldErrors?.registrationNumber} /></label>
        <label className="full"><span>TRR / IBAN *</span><input name="iban" autoCapitalize="characters" placeholder="SI56 1910 0000 1234 567" required /><ErrorText errors={state.fieldErrors?.iban} /></label>
        <label className="full"><span>Naslov sedeža *</span><input name="addressLine1" placeholder="Ulica in hišna številka" required /><ErrorText errors={state.fieldErrors?.addressLine1} /></label>
        <label><span>Poštna številka *</span><input name="postalCode" inputMode="numeric" placeholder="2204" required /><ErrorText errors={state.fieldErrors?.postalCode} /></label>
        <label><span>Kraj *</span><input name="city" placeholder="Miklavž na Dravskem polju" required /><ErrorText errors={state.fieldErrors?.city} /></label>
        <label><span>E-poštni naslov *</span><input name="email" type="email" placeholder="racuni@podjetje.si" required /><ErrorText errors={state.fieldErrors?.email} /></label>
        <label><span>Telefonska številka</span><input name="phone" type="tel" placeholder="+386 40 123 456" /><ErrorText errors={state.fieldErrors?.phone} /></label>
        <label><span>Spletna stran</span><input name="website" type="url" placeholder="https://podjetje.si" /><ErrorText errors={state.fieldErrors?.website} /></label>
        <label><span>Kraj izdaje računov</span><input name="invoicePlace" placeholder="Maribor" /><ErrorText errors={state.fieldErrors?.invoicePlace} /></label>
        <label><span>Privzeti rok plačila</span><div className="input-suffix"><input name="defaultPaymentDays" type="number" min="1" max="120" defaultValue="8" required /><span>dni</span></div><ErrorText errors={state.fieldErrors?.defaultPaymentDays} /></label>
        <label><span>Logotip (PNG, JPG ali WEBP)</span><input className="file-input" name="logo" type="file" accept="image/png,image/jpeg,image/webp" /><ErrorText errors={state.fieldErrors?.logo} /></label>
      </div>
      <div className="entity-form-actions"><button className="primary-button" disabled={pending} type="submit"><Save size={17} />{pending ? "Shranjevanje ..." : "Shrani podjetje"}</button></div>
    </form>
  );
}
