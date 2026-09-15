"use client";

import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

type Line = { id: number; type: string; description: string; quantity: number; unit: string; price: number };

const euro = new Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR" });

export function InvoiceForm() {
  const [lines, setLines] = useState<Line[]>([
    { id: 1, type: "SERVICE", description: "Izvedba storitve", quantity: 1, unit: "ura", price: 45 },
  ]);
  const [message, setMessage] = useState("");
  const total = useMemo(() => lines.reduce((sum, line) => sum + line.quantity * line.price, 0), [lines]);

  function updateLine(id: number, field: keyof Line, value: string) {
    setLines((current) => current.map((line) => line.id === id ? { ...line, [field]: field === "quantity" || field === "price" ? Number(value) : value } : line));
  }

  return (
    <form className="invoice-form" onSubmit={(event) => { event.preventDefault(); setMessage("Osnutek je pripravljen za povezavo z bazo v naslednji fazi."); }}>
      <section className="panel form-section">
        <div className="form-section-heading"><div><h2>Osnovni podatki</h2><p>Številka bo ob izdaji rezervirana atomarno v bazi.</p></div><span className="draft-badge">Osnutek</span></div>
        <div className="field-grid three">
          <label><span>Številka računa</span><input value="Naslednja: 2026-15 (ob izdaji)" readOnly /></label>
          <label><span>Kraj izdaje</span><input defaultValue="Miklavž na Dravskem polju" /></label>
          <label><span>Stranka</span><select defaultValue=""><option value="" disabled>Izberite stranko</option><option>Kovač montaža d.o.o.</option><option>Matej Novak</option></select></label>
          <label><span>Datum izdaje</span><input type="date" defaultValue="2026-09-14" /></label>
          <label><span>Datum opravljene storitve</span><input type="date" defaultValue="2026-09-14" /></label>
          <label><span>Rok plačila</span><input type="date" defaultValue="2026-09-22" /></label>
        </div>
      </section>

      <section className="panel form-section">
        <div className="form-section-heading"><div><h2>Postavke</h2><p>Dodajte delo, material ali druge stroške.</p></div></div>
        <div className="line-list">
          {lines.map((line, index) => (
            <div className="line-row" key={line.id}>
              <span className="line-number">{index + 1}</span>
              <select aria-label="Vrsta postavke" value={line.type} onChange={(event) => updateLine(line.id, "type", event.target.value)}><option value="SERVICE">Storitev</option><option value="MATERIAL">Material</option><option value="EXPENSE">Strošek</option><option value="OTHER">Drugo</option></select>
              <input aria-label="Opis" value={line.description} onChange={(event) => updateLine(line.id, "description", event.target.value)} />
              <input aria-label="Količina" type="number" min="0" step="0.01" value={line.quantity} onChange={(event) => updateLine(line.id, "quantity", event.target.value)} />
              <input aria-label="Enota" value={line.unit} onChange={(event) => updateLine(line.id, "unit", event.target.value)} />
              <input aria-label="Cena" type="number" min="0" step="0.01" value={line.price} onChange={(event) => updateLine(line.id, "price", event.target.value)} />
              <strong>{euro.format(line.quantity * line.price)}</strong>
              <button type="button" aria-label="Odstrani postavko" onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}><Trash2 size={17} /></button>
            </div>
          ))}
        </div>
        <button className="secondary-button add-line" type="button" onClick={() => setLines((current) => [...current, { id: Date.now(), type: "SERVICE", description: "Izvedba storitve", quantity: 1, unit: "ura", price: 0 }])}><Plus size={17} />Dodaj postavko</button>
      </section>

      <section className="panel form-section">
        <div className="form-section-heading"><div><h2>Podrobnosti dela</h2><p>Podatki se bodo dinamično prikazali na PDF računu.</p></div></div>
        <div className="field-grid two">
          <label><span>Objekt ali lokacija dela</span><input placeholder="npr. Poslovna enota Maribor" /></label>
          <label><span>Naslov lokacije</span><input placeholder="Ulica, hišna številka, pošta in kraj" /></label>
          <label className="full"><span>Opomba</span><textarea rows={4} placeholder="Dodatne informacije za prejemnika računa ..." /></label>
        </div>
      </section>

      <section className="invoice-summary">
        <div><span>Vmesni znesek</span><strong>{euro.format(total)}</strong></div><div><span>DDV</span><strong>0,00 €</strong></div><div className="summary-total"><span>Skupaj za plačilo</span><strong>{euro.format(total)}</strong></div>
        <p>DDV ni obračunan na podlagi 1. odstavka 94. člena ZDDV-1 (nismo zavezanci za DDV).</p>
      </section>

      <div className="form-actions"><span>{message}</span><button className="secondary-button" type="button">Predogled PDF</button><button className="primary-button" type="submit">Shrani osnutek</button></div>
    </form>
  );
}
