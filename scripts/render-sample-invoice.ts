import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { renderInvoicePdf } from "../src/server/invoices/pdf";

async function main() {
  const output = resolve("tmp/pdfs/sample-invoice.pdf");
  await mkdir(resolve("tmp/pdfs"), { recursive: true });
  const logo = await readFile(resolve("tmp/pdfs/reference-logo.png")).catch(() => null);

  const pdf = await renderInvoicePdf({
  invoice: {
    number: "2026-4",
    status: "ISSUED",
    place: "Dobrovce",
    issueDate: new Date("2026-02-18T00:00:00.000Z"),
    serviceDate: new Date("2026-02-17T00:00:00.000Z"),
    dueDate: new Date("2026-02-27T00:00:00.000Z"),
    workLocationName: "Vzorčni objekt",
    workLocationAddress: "Kardeljeva cesta 58, Maribor 2000",
    notes: "Material je vključen v ceno.",
    currency: "EUR",
    subtotal: 180,
    taxTotal: 0,
    total: 180,
    paidAmount: 0,
  },
  issuer: {
    name: "PRIMER PODJETJE, Janez Novak s.p.",
    addressLine1: "Vzorčna ulica 9",
    postalCode: "2204",
    city: "Miklavž na Dravskem polju",
    taxNumber: "12345678",
    registrationNumber: null,
    email: "info@primer-podjetje.si",
    phone: "+386 40 123 456",
    iban: "SI56101000060376869",
    legalNote: "DDV ni obračunan v skladu s 94. členom ZDDV-1.",
  },
  client: {
    name: "Primer Stranka d.o.o.",
    addressLine1: "Tržaška cesta 39",
    postalCode: "2000",
    city: "Maribor",
    taxNumber: "SI12345678",
    registrationNumber: "1234567000",
    email: "info@primer-stranka.si",
  },
  lines: [
    { sortOrder: 1, type: "SERVICE", description: "Krpanje keramike", notes: null, quantity: 4, unit: "ura", unitPrice: 35, lineTotal: 140 },
    { sortOrder: 2, type: "MATERIAL", description: "Material", notes: "PVC panel\nSilikon\nRozeta", quantity: 1, unit: "kpl.", unitPrice: 40, lineTotal: 40 },
  ],
  logo,
  });

  await writeFile(output, pdf);
  console.log(output);
}

void main();
