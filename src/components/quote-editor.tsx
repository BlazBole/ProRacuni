"use client";

import { useActionState, useMemo, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { createQuoteAction, updateQuoteAction } from "@/app/companies/[companyId]/quotes/actions";
import { initialActionState } from "@/lib/action-state";
import { euroFormatter } from "@/lib/format";

type QuoteLine = {
  id: string;
  type: "SERVICE" | "MATERIAL" | "EXPENSE" | "OTHER";
  description: string;
  notes: string;
  quantity: number;
  unit: string;
  price: number;
};

export type EditableQuote = {
  id: string;
  number: string;
  clientId: string;
  place: string;
  issueDate: string;
  validUntil: string;
  workLocationName: string;
  workLocationAddress: string;
  notes: string;
  terms: string;
  lines: QuoteLine[];
};

export function QuoteEditor({ companyId, clients, place, numberPreview, today, validUntil, initialQuote }: {
  companyId: string;
  clients: { id: string; displayName: string }[];
  place: string;
  numberPreview: string;
  today: string;
  validUntil: string;
  initialQuote?: EditableQuote;
}) {
  const isEditing = Boolean(initialQuote);
  const submit = initialQuote ? updateQuoteAction.bind(null, companyId, initialQuote.id) : createQuoteAction.bind(null, companyId);
  const [state, action, pending] = useActionState(submit, initialActionState);
  const [lines, setLines] = useState<QuoteLine[]>(initialQuote?.lines ?? [{ id: "line-1", type: "SERVICE", description: "Izvedba storitve", notes: "", quantity: 1, unit: "ura", price: 0 }]);
  const total = useMemo(() => lines.reduce((sum, line) => sum + line.quantity * line.price, 0), [lines]);

  function updateLine(id: string, field: keyof QuoteLine, value: string) {
    setLines((current) => current.map((line) => line.id === id ? { ...line, [field]: field === "quantity" || field === "price" ? Number(value) : value } as QuoteLine : line));
  }

  function addLine() {
    setLines((current) => [...current, { id: `line-${Date.now()}`, type: "SERVICE", description: "Izvedba storitve", notes: "", quantity: 1, unit: "ura", price: 0 }]);
  }

  return <form className="invoice-form" action={action}>
    <input type="hidden" name="lines" value={JSON.stringify(lines.map(({ type, description, notes, quantity, unit, price }) => ({ type, description, notes, quantity, unit, price })))} />
    {state.message && <div className="form-message error" role="alert">{state.message}</div>}
    <section className="panel form-section">
      <div className="form-section-heading"><div><h2>Osnovni podatki</h2><p>Ponudba ima lastno sledljivo številko in določen rok veljavnosti.</p></div><span className="draft-badge">Osnutek ponudbe</span></div>
      <div className="field-grid three">
        <label><span>Številka ponudbe</span><input value={initialQuote?.number ?? numberPreview} readOnly /></label>
        <label><span>Kraj izdaje</span><input name="place" defaultValue={initialQuote?.place ?? place} required />{state.fieldErrors?.place?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
        <label><span>Stranka</span><select name="clientId" defaultValue={initialQuote?.clientId ?? ""} required><option value="" disabled>Izberite stranko</option>{clients.map((client) => <option value={client.id} key={client.id}>{client.displayName}</option>)}</select>{state.fieldErrors?.clientId?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
        <label><span>Datum ponudbe</span><input name="issueDate" type="date" defaultValue={initialQuote?.issueDate ?? today} required />{state.fieldErrors?.issueDate?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
        <label><span>Velja do</span><input name="validUntil" type="date" defaultValue={initialQuote?.validUntil ?? validUntil} required />{state.fieldErrors?.validUntil?.map((error) => <small className="field-error" key={error}>{error}</small>)}</label>
      </div>
    </section>

    <section className="panel form-section">
      <div className="form-section-heading"><div><h2>Postavke ponudbe</h2><p>Vnesite ponujene storitve, material ali druge stroške.</p></div></div>
      <div className="line-list">{lines.map((line, index) => <div className="line-item" key={line.id}>
        <div className="line-row">
          <span className="line-number">Postavka {index + 1}</span>
          <label className="line-field line-type"><span>Vrsta</span><select aria-label="Vrsta postavke" value={line.type} onChange={(event) => updateLine(line.id, "type", event.target.value)}><option value="SERVICE">Storitev</option><option value="MATERIAL">Material</option><option value="EXPENSE">Strošek</option><option value="OTHER">Drugo</option></select></label>
          <label className="line-field line-description"><span>Opis</span><input aria-label="Opis" value={line.description} onChange={(event) => updateLine(line.id, "description", event.target.value)} required /></label>
          <label className="line-field"><span>Količina</span><input aria-label="Količina" type="number" min="0.0001" step="0.0001" value={line.quantity} onChange={(event) => updateLine(line.id, "quantity", event.target.value)} /></label>
          <label className="line-field"><span>Enota</span><input aria-label="Enota" value={line.unit} onChange={(event) => updateLine(line.id, "unit", event.target.value)} /></label>
          <label className="line-field"><span>Cena</span><input aria-label="Cena" type="number" min="0" step="0.01" value={line.price} onChange={(event) => updateLine(line.id, "price", event.target.value)} /></label>
          <div className="line-total"><span>Skupaj</span><strong>{euroFormatter.format(line.quantity * line.price)}</strong></div>
          <button className="line-remove" type="button" aria-label="Odstrani postavko" disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}><Trash2 size={17} /></button>
        </div>
        <label className="line-notes"><span>{line.type === "MATERIAL" ? "Materiali (vsak material v svojo vrstico)" : "Podrobnosti postavke (neobvezno)"}</span><textarea aria-label="Podrobnosti postavke" rows={2} value={line.notes} onChange={(event) => updateLine(line.id, "notes", event.target.value)} placeholder={line.type === "MATERIAL" ? "PVC panel\nSilikon\nRozeta" : "Vsako podrobnost vnesite v svojo vrstico"} /></label>
      </div>)}</div>
      <button className="secondary-button add-line" type="button" onClick={addLine}><Plus size={17} />Dodaj postavko</button>
      {state.fieldErrors?.lines?.map((error) => <small className="field-error" key={error}>{error}</small>)}
    </section>

    <section className="panel form-section">
      <div className="form-section-heading"><div><h2>Podrobnosti in pogoji</h2><p>Objekt se izpiše pod naslovnikom, opomba in pogoji pa pod postavkami.</p></div></div>
      <div className="field-grid two">
        <label><span>Naziv objekta</span><input name="workLocationName" defaultValue={initialQuote?.workLocationName} placeholder="npr. Garaža 1" /></label>
        <label><span>Naslov objekta</span><input name="workLocationAddress" defaultValue={initialQuote?.workLocationAddress} placeholder="Ulica, hišna številka, kraj in pošta" /></label>
        <label className="full"><span>Opomba</span><textarea name="notes" rows={3} defaultValue={initialQuote?.notes} placeholder="Dodatne informacije o obsegu del ..." /></label>
        <label className="full"><span>Pogoji ponudbe</span><textarea name="terms" rows={4} defaultValue={initialQuote?.terms ?? "Ponudba velja do navedenega datuma. Cena vključuje vse navedene postavke. Predračun ni račun."} /></label>
      </div>
    </section>

    <section className="invoice-summary"><div><span>Vmesni znesek</span><strong>{euroFormatter.format(total)}</strong></div><div><span>DDV</span><strong>0,00 €</strong></div><div className="summary-total"><span>Skupaj</span><strong>{euroFormatter.format(total)}</strong></div><p>DDV ni obračunan na podlagi 1. odstavka 94. člena ZDDV-1 (nismo zavezanci za DDV).</p></section>
    <div className="form-actions"><span>{isEditing ? "Spremembe veljajo za osnutek ponudbe." : "Po shranjevanju lahko ponudbo pregledate, pošljete ali uredite."}</span><button className="primary-button" disabled={pending || clients.length === 0} type="submit"><Save size={17} />{pending ? "Shranjevanje ..." : isEditing ? "Shrani spremembe" : "Shrani ponudbo"}</button></div>
  </form>;
}
