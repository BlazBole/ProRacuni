"use client";

import { useActionState } from "react";
import Image from "next/image";
import { BellRing, Building2, ImagePlus, Save } from "lucide-react";
import { updateCompanyAction } from "@/app/companies/actions";
import { initialActionState } from "@/lib/action-state";

type EditableCompany = {
  id: string;
  name: string;
  taxNumber: string;
  registrationNumber: string;
  iban: string;
  addressLine1: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string | null;
  website: string | null;
  invoicePlace: string | null;
  defaultPaymentDays: number;
  legalNote: string;
  logoDocumentId: string | null;
  advancePaymentReminderEnabled: boolean;
  vatMonitoringEnabled: boolean;
};

function ErrorText({ errors }: { errors?: string[] }) {
  return errors?.map((error) => <small className="field-error" key={error}>{error}</small>);
}

export function CompanySettingsForm({ company }: { company: EditableCompany }) {
  const updateForCompany = updateCompanyAction.bind(null, company.id);
  const [state, action, pending] = useActionState(updateForCompany, initialActionState);

  return <form className="panel entity-form" action={action}>
    <div className="form-section-heading"><div><h2>Poslovni podatki</h2><p>Spremembe se uporabijo pri novih računih in osnutkih.</p></div><span className="form-heading-icon"><Building2 size={20} /></span></div>
    {state.message && <div className={`form-message ${state.success ? "success" : "error"}`} role="status">{state.message}</div>}
    <div className="field-grid two">
      <label className="full"><span>Naziv podjetja *</span><input name="name" defaultValue={company.name} required /><ErrorText errors={state.fieldErrors?.name} /></label>
      <label><span>Davčna številka *</span><input name="taxNumber" inputMode="numeric" defaultValue={company.taxNumber} required /><ErrorText errors={state.fieldErrors?.taxNumber} /></label>
      <label><span>Matična številka *</span><input name="registrationNumber" inputMode="numeric" defaultValue={company.registrationNumber} required /><ErrorText errors={state.fieldErrors?.registrationNumber} /></label>
      <label className="full"><span>TRR / IBAN *</span><input name="iban" autoCapitalize="characters" defaultValue={company.iban} required /><ErrorText errors={state.fieldErrors?.iban} /></label>
      <label className="full"><span>Naslov sedeža *</span><input name="addressLine1" defaultValue={company.addressLine1} required /><ErrorText errors={state.fieldErrors?.addressLine1} /></label>
      <label><span>Poštna številka *</span><input name="postalCode" inputMode="numeric" defaultValue={company.postalCode} required /><ErrorText errors={state.fieldErrors?.postalCode} /></label>
      <label><span>Kraj *</span><input name="city" defaultValue={company.city} required /><ErrorText errors={state.fieldErrors?.city} /></label>
      <label><span>E-poštni naslov *</span><input name="email" type="email" defaultValue={company.email} required /><ErrorText errors={state.fieldErrors?.email} /></label>
      <label><span>Telefonska številka</span><input name="phone" type="tel" defaultValue={company.phone ?? ""} /><ErrorText errors={state.fieldErrors?.phone} /></label>
      <label><span>Spletna stran</span><input name="website" type="url" defaultValue={company.website ?? ""} placeholder="https://podjetje.si" /><ErrorText errors={state.fieldErrors?.website} /></label>
      <label><span>Kraj izdaje računov</span><input name="invoicePlace" defaultValue={company.invoicePlace ?? ""} /><ErrorText errors={state.fieldErrors?.invoicePlace} /></label>
      <label><span>Privzeti rok plačila</span><div className="input-suffix"><input name="defaultPaymentDays" type="number" min="1" max="120" defaultValue={company.defaultPaymentDays} required /><span>dni</span></div><ErrorText errors={state.fieldErrors?.defaultPaymentDays} /></label>
      <label className="full"><span>Pravna opomba na računu *</span><textarea name="legalNote" rows={3} defaultValue={company.legalNote} required /><ErrorText errors={state.fieldErrors?.legalNote} /></label>
    </div>
    <div className="logo-settings">
      <div className="logo-preview">{company.logoDocumentId ? <Image src={`/api/documents/${company.logoDocumentId}`} alt={`Logotip ${company.name}`} width={180} height={112} unoptimized /> : <span><ImagePlus size={23} />Brez logotipa</span>}</div>
      <div className="logo-controls"><label><span>Nov logotip (PNG, JPG ali WEBP)</span><input className="file-input" name="logo" type="file" accept="image/png,image/jpeg,image/webp" /><ErrorText errors={state.fieldErrors?.logo} /></label>{company.logoDocumentId && <label className="checkbox-row"><input name="removeLogo" type="checkbox" />Odstrani trenutni logotip</label>}<small>Novi logotip zamenja trenutnega. Največja velikost je 1 MB.</small></div>
    </div>
    <div className="notification-settings-block">
      <div className="form-section-heading"><div><h2>Obvestila računovodje</h2><p>Določite, katera samodejna opozorila veljajo za to podjetje.</p></div><span className="form-heading-icon"><BellRing size={20} /></span></div>
      <div className="notification-setting-options">
        <label className="setting-toggle"><input name="advancePaymentReminderEnabled" type="checkbox" defaultChecked={company.advancePaymentReminderEnabled} /><span><strong>Opomniki za akontacijo</strong><small>Prvi opomnik 10. in zadnji opomnik 18. v mesecu za plačilo do 20.</small></span></label>
        <label className="setting-toggle"><input name="vatMonitoringEnabled" type="checkbox" defaultChecked={company.vatMonitoringEnabled} /><span><strong>Spremljanje DDV mej</strong><small>Ocena prometa iz izdanih računov ter opozorila pri 50.000 €, nad 60.000 € in nad 66.000 €.</small></span></label>
      </div>
    </div>
    <div className="entity-form-actions"><button className="primary-button" disabled={pending} type="submit"><Save size={17} />{pending ? "Shranjevanje ..." : "Shrani spremembe"}</button></div>
  </form>;
}
