"use client";

import { useActionState, useState } from "react";
import { Pencil, Save, UserRoundPlus } from "lucide-react";
import { createClientAction, updateClientAction } from "@/app/companies/[companyId]/clients/actions";
import { initialActionState } from "@/lib/action-state";

function ErrorText({ errors }: { errors?: string[] }) { return errors?.map((error) => <small className="field-error" key={error}>{error}</small>); }

export type EditableClient = {
  id: string;
  type: "INDIVIDUAL" | "BUSINESS";
  firstName: string;
  lastName: string;
  businessName: string;
  taxNumber: string;
  registrationNumber: string;
  addressLine1: string;
  postalCode: string;
  city: string;
  countryCode: string;
  email: string;
  phone: string;
  notes: string;
};

export function ClientForm({ companyId, initialClient }: { companyId: string; initialClient?: EditableClient }) {
  const isEditing = Boolean(initialClient);
  const [type, setType] = useState<"INDIVIDUAL" | "BUSINESS">(initialClient?.type ?? "BUSINESS");
  const submit = initialClient
    ? updateClientAction.bind(null, companyId, initialClient.id)
    : createClientAction.bind(null, companyId);
  const [state, action, pending] = useActionState(submit, initialActionState);
  return <form className="panel entity-form" action={action}>
    <div className="form-section-heading"><div><h2>Podatki stranke</h2><p>{isEditing ? "Spremenite kontaktne, naslovne in identifikacijske podatke stranke." : "Stranko boste lahko izbrali pri ustvarjanju računa."}</p></div><span className="form-heading-icon">{isEditing ? <Pencil size={20} /> : <UserRoundPlus size={20} />}</span></div>
    {state.message && <div className="form-message error">{state.message}</div>}
    <div className="segmented-control"><label className={type === "BUSINESS" ? "active" : ""}><input type="radio" name="type" value="BUSINESS" checked={type === "BUSINESS"} onChange={() => setType("BUSINESS")} />Pravna oseba</label><label className={type === "INDIVIDUAL" ? "active" : ""}><input type="radio" name="type" value="INDIVIDUAL" checked={type === "INDIVIDUAL"} onChange={() => setType("INDIVIDUAL")} />Fizična oseba</label></div>
    <div className="field-grid two">
      {type === "BUSINESS" ? <label className="full"><span>Naziv podjetja *</span><input name="businessName" defaultValue={initialClient?.businessName} required /><ErrorText errors={state.fieldErrors?.businessName} /></label> : <><label><span>Ime *</span><input name="firstName" defaultValue={initialClient?.firstName} required /><ErrorText errors={state.fieldErrors?.firstName} /></label><label><span>Priimek *</span><input name="lastName" defaultValue={initialClient?.lastName} required /><ErrorText errors={state.fieldErrors?.lastName} /></label></>}
      <label><span>Davčna številka</span><input name="taxNumber" defaultValue={initialClient?.taxNumber} /><ErrorText errors={state.fieldErrors?.taxNumber} /></label>
      {type === "BUSINESS" && <label><span>Matična številka</span><input name="registrationNumber" defaultValue={initialClient?.registrationNumber} /><ErrorText errors={state.fieldErrors?.registrationNumber} /></label>}
      <label className="full"><span>Naslov</span><input name="addressLine1" defaultValue={initialClient?.addressLine1} /></label><label><span>Poštna številka</span><input name="postalCode" defaultValue={initialClient?.postalCode} /></label><label><span>Kraj</span><input name="city" defaultValue={initialClient?.city} /></label><label><span>Država (ISO koda)</span><input name="countryCode" defaultValue={initialClient?.countryCode ?? "SI"} maxLength={2} required /><ErrorText errors={state.fieldErrors?.countryCode} /></label><label><span>E-poštni naslov</span><input name="email" type="email" defaultValue={initialClient?.email} /><ErrorText errors={state.fieldErrors?.email} /></label><label><span>Telefon</span><input name="phone" type="tel" defaultValue={initialClient?.phone} /></label><label className="full"><span>Opombe</span><textarea name="notes" rows={4} defaultValue={initialClient?.notes} /></label>
    </div><div className="entity-form-actions"><button className="primary-button" disabled={pending} type="submit"><Save size={17} />{pending ? "Shranjevanje ..." : isEditing ? "Shrani spremembe" : "Shrani stranko"}</button></div>
  </form>;
}
