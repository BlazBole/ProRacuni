import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import mysql, { type RowDataPacket } from "mysql2/promise";

type LegacyClient = RowDataPacket & {
  StrankaID: number;
  ImeInPriimek: string | null;
  UlicaInHisnaStevilka: string | null;
  PostaInKraj: string | null;
  NazivPodjetja: string | null;
  DavcnaStevilka: string | null;
  SedezPodjetja: string | null;
  Email: string | null;
};

type LegacyInvoice = RowDataPacket & {
  RacunGlavaID: number;
  StevilkaRacuna: string;
  Kraj: string | null;
  Datum: Date | string;
  DatumOpravljeno: Date | string;
  DatumZapade: Date | string;
  StrankaID: number;
  jePlacano?: number | boolean | null;
  XMLPodatki?: string | null;
};

type LegacyLine = RowDataPacket & {
  RacunPostavkaID: number;
  StevilkaPostavke: number;
  Storitev: string;
  Kolicina: number | string;
  EnotaMerjenja: string | null;
  CenaEneKolicine: number | string;
  CenaPostavke: number | string;
  RacunGlavaID: number;
};

function asDate(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid legacy date: ${value}`);
  return date;
}

function splitAddress(value: string | null): { addressLine1: string | null; postalCode: string | null; city: string | null } {
  if (!value) return { addressLine1: null, postalCode: null, city: null };
  const parts = value.split(",").map((part) => part.trim()).filter(Boolean);
  const postalMatch = (parts.at(-1) ?? "").match(/^(\d{4})\s+(.+)$/);
  return {
    addressLine1: parts.length > 1 ? parts.slice(0, -1).join(", ") : value,
    postalCode: postalMatch?.[1] ?? null,
    city: postalMatch?.[2] ?? null,
  };
}

function sequenceFromNumber(number: string, fallbackId: number): number {
  const match = number.match(/(?:^|[-/])(\d+)$/);
  return match ? Number(match[1]) : fallbackId;
}

function requiredEnvironment(name: "LEGACY_DATABASE_URL" | "DATABASE_URL" | "MIGRATION_COMPANY_ID"): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before importing.`);
  return value;
}

const legacyUrl = requiredEnvironment("LEGACY_DATABASE_URL");
const databaseUrl = requiredEnvironment("DATABASE_URL");
const companyId = requiredEnvironment("MIGRATION_COMPANY_ID");

const legacy = await mysql.createConnection({ uri: legacyUrl, dateStrings: false });
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

async function main() {
  const company = await db.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error(`Target company ${companyId} does not exist.`);

  const [legacyClients] = await legacy.query<LegacyClient[]>("SELECT * FROM Stranka ORDER BY StrankaID");
  const [legacyInvoices] = await legacy.query<LegacyInvoice[]>("SELECT * FROM RacunGlava ORDER BY RacunGlavaID");
  const [legacyLines] = await legacy.query<LegacyLine[]>("SELECT * FROM RacunPostavka ORDER BY RacunGlavaID, StevilkaPostavke");

  const clientIds = new Map<number, string>();
  for (const source of legacyClients) {
    const business = Boolean(source.NazivPodjetja?.trim());
    const primaryAddress = business ? source.SedezPodjetja : [source.UlicaInHisnaStevilka, source.PostaInKraj].filter(Boolean).join(", ");
    const address = splitAddress(primaryAddress || null);
    const displayName = (source.NazivPodjetja || source.ImeInPriimek || `Stranka ${source.StrankaID}`).trim();
    const client = await db.client.upsert({
      where: { companyId_legacyId: { companyId, legacyId: source.StrankaID } },
      update: {
        type: business ? "BUSINESS" : "INDIVIDUAL",
        displayName,
        businessName: source.NazivPodjetja,
        taxNumber: source.DavcnaStevilka,
        addressLine1: address.addressLine1,
        postalCode: address.postalCode,
        city: address.city,
        email: source.Email,
      },
      create: {
        companyId,
        legacyId: source.StrankaID,
        type: business ? "BUSINESS" : "INDIVIDUAL",
        displayName,
        businessName: source.NazivPodjetja,
        firstName: business ? null : source.ImeInPriimek,
        taxNumber: source.DavcnaStevilka,
        addressLine1: address.addressLine1,
        postalCode: address.postalCode,
        city: address.city,
        email: source.Email,
      },
    });
    clientIds.set(source.StrankaID, client.id);
  }

  const invoiceIds = new Map<number, string>();
  for (const source of legacyInvoices) {
    const clientId = clientIds.get(source.StrankaID);
    if (!clientId) throw new Error(`Invoice ${source.RacunGlavaID} references missing client ${source.StrankaID}.`);
    const client = await db.client.findUniqueOrThrow({ where: { id: clientId } });
    const issueDate = asDate(source.Datum);
    const status = source.jePlacano ? "PAID" : "ISSUED";
    const invoice = await db.invoice.upsert({
      where: { companyId_legacyId: { companyId, legacyId: source.RacunGlavaID } },
      update: {
        number: source.StevilkaRacuna,
        place: source.Kraj || company.invoicePlace || company.city,
        issueDate,
        serviceDate: asDate(source.DatumOpravljeno),
        dueDate: asDate(source.DatumZapade),
        status,
        legacyXml: source.XMLPodatki ?? null,
      },
      create: {
        companyId,
        clientId,
        legacyId: source.RacunGlavaID,
        number: source.StevilkaRacuna,
        sequenceNumber: sequenceFromNumber(source.StevilkaRacuna, source.RacunGlavaID),
        year: issueDate.getFullYear(),
        place: source.Kraj || company.invoicePlace || company.city,
        issueDate,
        serviceDate: asDate(source.DatumOpravljeno),
        dueDate: asDate(source.DatumZapade),
        status,
        paidAt: source.jePlacano ? asDate(source.DatumZapade) : null,
        issuedAt: issueDate,
        legacyXml: source.XMLPodatki ?? null,
        issuerSnapshot: {
          name: company.name,
          taxNumber: company.taxNumber,
          registrationNumber: company.registrationNumber,
          iban: company.iban,
          addressLine1: company.addressLine1,
          postalCode: company.postalCode,
          city: company.city,
          email: company.email,
          phone: company.phone,
        },
        clientSnapshot: {
          type: client.type,
          displayName: client.displayName,
          businessName: client.businessName,
          taxNumber: client.taxNumber,
          addressLine1: client.addressLine1,
          postalCode: client.postalCode,
          city: client.city,
          email: client.email,
        },
      },
    });
    invoiceIds.set(source.RacunGlavaID, invoice.id);
  }

  for (const source of legacyLines) {
    const invoiceId = invoiceIds.get(source.RacunGlavaID);
    if (!invoiceId) throw new Error(`Line ${source.RacunPostavkaID} references a missing invoice.`);
    await db.invoiceLine.upsert({
      where: { invoiceId_legacyId: { invoiceId, legacyId: source.RacunPostavkaID } },
      update: {
        sortOrder: source.StevilkaPostavke,
        description: source.Storitev,
        quantity: String(source.Kolicina),
        unit: source.EnotaMerjenja || "kos",
        unitPrice: String(source.CenaEneKolicine),
        lineTotal: String(source.CenaPostavke),
      },
      create: {
        invoiceId,
        legacyId: source.RacunPostavkaID,
        sortOrder: source.StevilkaPostavke,
        type: "SERVICE",
        description: source.Storitev,
        quantity: String(source.Kolicina),
        unit: source.EnotaMerjenja || "kos",
        unitPrice: String(source.CenaEneKolicine),
        lineTotal: String(source.CenaPostavke),
      },
    });
  }

  for (const invoiceId of invoiceIds.values()) {
    const aggregate = await db.invoiceLine.aggregate({ where: { invoiceId }, _sum: { lineTotal: true } });
    const total = aggregate._sum.lineTotal ?? 0;
    const invoice = await db.invoice.findUniqueOrThrow({ where: { id: invoiceId }, select: { status: true } });
    await db.invoice.update({
      where: { id: invoiceId },
      data: { subtotal: total, total, paidAmount: invoice.status === "PAID" ? total : 0 },
    });
  }

  console.info(`Imported ${legacyClients.length} clients, ${legacyInvoices.length} invoices and ${legacyLines.length} lines.`);
  console.info("Rerunning the command is safe; records are matched by their legacy IDs.");
}

try {
  await main();
} finally {
  await legacy.end();
  await db.$disconnect();
}
