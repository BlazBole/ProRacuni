import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { renderQuotePdf } from "../src/server/invoices/pdf";

async function main() {
  const output = resolve("tmp/pdfs/sample-quote.pdf");
  await mkdir(resolve("tmp/pdfs"), { recursive: true });
  const logo = await readFile(resolve("tmp/pdfs/reference-logo.png")).catch(() => null);
  const pdf = await renderQuotePdf({
    quote: {
      number: "P-2026-1",
      status: "SENT",
      place: "Dobrovce",
      issueDate: new Date("2026-09-15T00:00:00.000Z"),
      validUntil: new Date("2026-09-29T00:00:00.000Z"),
      workLocationName: "Vzorčna garaža",
      workLocationAddress: null,
      notes: null,
      terms: "Ponudba velja do navedenega datuma. Predračun ni račun.",
      currency: "EUR",
      subtotal: 1350,
      taxTotal: 0,
      total: 1350,
    },
    issuer: {
      name: "PRIMER PODJETJE, Janez Novak s.p.",
      addressLine1: "Vzorčna ulica 9",
      postalCode: "2204",
      city: "Miklavž na Dravskem polju",
      taxNumber: "12345678",
      registrationNumber: "1234567000",
      email: "info@primer-podjetje.si",
      phone: "+386 40 123 456",
      iban: "SI56101000060376869",
      legalNote: "DDV ni obračunan na podlagi 1. odstavka 94. člena ZDDV-1 (nismo zavezanci za DDV).",
    },
    client: {
      name: "Vzorčna stranka",
      addressLine1: "Primerna cesta 12",
      postalCode: "2000",
      city: "Maribor",
      email: "stranka@example.si",
    },
    lines: [
      { sortOrder: 1, type: "SERVICE", description: "Ometavanje sten in stropa", quantity: 1, unit: "kpl.", unitPrice: 650, lineTotal: 650 },
      { sortOrder: 2, type: "SERVICE", description: "Sanacija betona in obdelava špalet", quantity: 1, unit: "kpl.", unitPrice: 150, lineTotal: 150 },
      { sortOrder: 3, type: "MATERIAL", description: "Material", notes: null, quantity: 1, unit: "kpl.", unitPrice: 550, lineTotal: 550 },
    ],
    logo,
  });
  await writeFile(output, pdf);
  console.log(output);
}

void main();
