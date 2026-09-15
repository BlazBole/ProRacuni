"use client";

import { useActionState, useState } from "react";
import { Save, UserRoundPlus } from "lucide-react";
import { createClientAction } from "@/app/companies/[companyId]/clients/actions";
import { initialActionState } from "@/lib/action-state";

function ErrorText({ errors }: { errors?: string[] }) { return errors?.map((error) => <small className="field-error" key={error}>{error}</small>); }

export function ClientForm({ companyId }: { companyId: string }) {
  const [type, setType] = useState<"INDIVIDUAL" | "BUSINESS">("BUSINESS");
  const createForCompany = createClientAction.bind(null, companyId);
  const [state, action, pending] = useActionState(createForCompany, initialActionState);
  return <form className="panel entity-form" action={action}>
    <div className="form-section-heading"><div><h2>Podatki stranke</h2><p>Stranko boste lahko izbrali pri ustvarjanju računa.</p></div><span className="form-heading-icon"><UserRoundPlus size={20} /></span></div>
    {state.message && <div className="form-message error">{state.message}</div>}
    <div className="segmented-control"><label className={type === "BUSINESS" ? "active" : ""}><input type="radio" name="type" value="BUSINESS" checked={type === "BUSINESS"} onChange={() => setType("BUSINESS")} />Pravna oseba</label><label className={type === "INDIVIDUAL" ? "active" : ""}><input type="radio" name="type" value="INDIVIDUAL" checked={type === "INDIVIDUAL"} onChange={() => setType("INDIVIDUAL")} />Fizična oseba</label></div>
    <div className="field-grid two">
      {type === "BUSINESS" ? <label className="full"><span>Naziv podjetja *</span><input name="businessName" required /><ErrorText errors={state.fieldErrors?.businessName} /></label> : <><label><span>Ime *</span><input name="firstName" required /><ErrorText errors={state.fieldErrors?.firstName} /></label><label><span>Priimek *</span><input name="lastName" required /><ErrorText errors={state.fieldErrors?.lastName} /></label></>}
      {type === "BUSINESS" && <><label><span>Davčna številka</span><input name="taxNumber" /><ErrorText errors={state.fieldErrors?.taxNumber} /></label><label><span>Matična številka</span><input name="registrationNumber" /><ErrorText errors={state.fieldErrors?.registrationNumber} /></label></>}
      <label className="full"><span>Naslov</span><input name="addressLine1" /></label><label><span>Poštna številka</span><input name="postalCode" /></label><label><span>Kraj</span><input name="city" /></label><label><span>E-poštni naslov</span><input name="email" type="email" /><ErrorText errors={state.fieldErrors?.email} /></label><label><span>Telefon</span><input name="phone" type="tel" /></label><label className="full"><span>Opombe</span><textarea name="notes" rows={4} /></label>
    </div><div className="entity-form-actions"><button className="primary-button" disabled={pending} type="submit"><Save size={17} />{pending ? "Shranjevanje ..." : "Shrani stranko"}</button></div>
  </form>;
}
