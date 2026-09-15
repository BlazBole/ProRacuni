import "dotenv/config";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { parseMySqlDump, type SqlRow } from "../src/domain/migration/mysql-dump";

type CompanyKey = "proinstrukcije" | "stantehnika";
type LegacyClient = {
  id: number;
  personalName: string | null;
  street: string | null;
  postalAndCity: string | null;
  businessName: string | null;
  taxNumber: string | null;
  businessAddress: string | null;
  email: string | null;
};
type LegacyInvoice = {
  id: number;
  originalNumber: string;
  number: string;
  place: string | null;
  issueDate: Date;
  serviceDate: Date;
  dueDate: Date;
  clientId: number;
  paid: boolean;
  paymentStatusKnown: boolean;
};
type LegacyLine = {
  id: number;
  invoiceId: number;
  sortOrder: number;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  total: string;
};
type LegacyMaterial = { id: number; invoiceId: number; name: string };
type Dataset = {
  key: CompanyKey;
  files: Array<{ name: string; sha256: string }>;
  clients: LegacyClient[];
  invoices: LegacyInvoice[];
  lines: LegacyLine[];
  materials: LegacyMaterial[];
  report: ImportReport;
};
type ImportReport = {
  company: CompanyKey;
  counts: { clients: number; invoices: number; lines: number; materials: number };
  totalsByYear: Record<string, string>;
  dateRange: { first: string; last: string };
  payment: { known: number; paid: number; unknown: number };
  corrections: Array<{ sourceTable: string; sourceId: number; field: string; from: string; to: string; reason: string }>;
  warnings: string[];
  validation: { missingClientReferences: number; missingInvoiceReferences: number; duplicateClientIds: number; duplicateInvoiceIds: number; duplicateInvoiceNumbers: number; duplicateLineIds: number; invalidLineTotals: number };
  databaseVerification?: { clients: number; invoices: number; lines: number; materials: number; totalsByYear: Record<string, string> };
};

const definitions: Record<CompanyKey, { files: { clients: string; invoices: string; lines: string; materials?: string } }> = {
  proinstrukcije: { files: { clients: "Stranka_ProInstrukcije.sql", invoices: "RacunGlava_ProInstrukcije.sql", lines: "RacunPostavka_ProInstrukcije.sql" } },
  stantehnika: { files: { clients: "Stranka_Stantehnika.sql", invoices: "RacunGlava_Stantehnika.sql", lines: "RacunPostavka_Stantehnika.sql", materials: "RacunMaterial_Stantehnika.sql" } },
};

function argumentsFrom(argv: string[]): { mode: "inspect" | "import"; company: CompanyKey | null; companyId: string | null; sourceDirectory: string } {
  const mode = argv[2];
  if (mode !== "inspect" && mode !== "import") throw new Error("Use either 'inspect' or 'import'.");
  const values = new Map<string, string>();
  for (let index = 3; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--") || !argv[index + 1]) throw new Error(`Missing value for ${key}.`);
    values.set(key.slice(2), argv[index + 1]);
    index += 1;
  }
  const companyValue = values.get("company");
  const company = companyValue ? z.enum(["proinstrukcije", "stantehnika"]).parse(companyValue) : null;
  const companyIdValue = values.get("company-id");
  const companyId = companyIdValue ? z.string().uuid().parse(companyIdValue) : null;
  if (mode === "import" && (!company || !companyId)) throw new Error("Import requires --company and --company-id.");
  return { mode, company, companyId, sourceDirectory: path.resolve(values.get("source-dir") ?? "legacy-data") };
}

function text(row: SqlRow, field: string): string | null {
  const value = row[field];
  return value === null || value === undefined || value.trim() === "" ? null : value.trim();
}
function requiredText(row: SqlRow, field: string): string {
  const value = text(row, field);
  if (!value) throw new Error(`Missing ${field}.`);
  return value;
}
function integer(row: SqlRow, field: string): number {
  const value = Number(requiredText(row, field));
  if (!Number.isSafeInteger(value)) throw new Error(`Invalid integer ${field}.`);
  return value;
}
function decimal(row: SqlRow, field: string, fallback = "0"): string {
  const raw = text(row, field) ?? fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`Invalid decimal ${field}.`);
  return value.toFixed(field === "CenaPostavke" ? 2 : 4);
}
function date(row: SqlRow, field: string): Date {
  const raw = requiredText(row, field);
  const value = new Date(`${raw.replace(" ", "T")}Z`);
  if (Number.isNaN(value.getTime())) throw new Error(`Invalid date ${field}.`);
  return value;
}
function duplicates<T>(values: T[]): number {
  return values.length - new Set(values).size;
}
function sequence(number: string): { year: number; sequence: number } {
  const match = /^(\d{4})-(\d+)$/u.exec(number);
  if (!match) throw new Error(`Unsupported invoice number ${number}.`);
  return { year: Number(match[1]), sequence: Number(match[2]) };
}
function cents(value: string): number {
  return Math.round(Number(value) * 100);
}
function sum(values: string[]): string {
  return (values.reduce((total, value) => total + cents(value), 0) / 100).toFixed(2);
}
function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function loadDump(sourceDirectory: string, fileName: string, table: string) {
  const source = await readFile(path.join(sourceDirectory, fileName), "utf8");
  const parsed = parseMySqlDump(source, table);
  return { rows: parsed.rows, file: { name: fileName, sha256: sha256(source) } };
}

async function loadDataset(key: CompanyKey, sourceDirectory: string): Promise<Dataset> {
  const definition = definitions[key];
  const [clientDump, invoiceDump, lineDump, materialDump] = await Promise.all([
    loadDump(sourceDirectory, definition.files.clients, "Stranka"),
    loadDump(sourceDirectory, definition.files.invoices, "RacunGlava"),
    loadDump(sourceDirectory, definition.files.lines, "RacunPostavka"),
    definition.files.materials ? loadDump(sourceDirectory, definition.files.materials, "RacunMaterial") : Promise.resolve(null),
  ]);
  const corrections: ImportReport["corrections"] = [];
  const clients = clientDump.rows.map((row): LegacyClient => ({
    id: integer(row, "StrankaID"), personalName: text(row, "ImeInPriimek"), street: text(row, "UlicaInHisnaStevilka"), postalAndCity: text(row, "PostaInKraj"), businessName: text(row, "NazivPodjetja"), taxNumber: text(row, "DavcnaStevilka"), businessAddress: text(row, "SedezPodjetja"), email: text(row, "Email"),
  }));
  const invoices = invoiceDump.rows.map((row): LegacyInvoice => {
    const id = integer(row, "RacunGlavaID");
    const originalNumber = requiredText(row, "StevilkaRacuna");
    const correctedNumber = key === "proinstrukcije" && id === 42 && originalNumber === "2024-3" ? "2025-3" : originalNumber;
    if (correctedNumber !== originalNumber) corrections.push({ sourceTable: "RacunGlava", sourceId: id, field: "StevilkaRacuna", from: originalNumber, to: correctedNumber, reason: "Potrjena zgodovinska napaka; datum računa je 2025-01-05 in zaporedje kaže 2025-3." });
    return { id, originalNumber, number: correctedNumber, place: text(row, "Kraj"), issueDate: date(row, "Datum"), serviceDate: date(row, "DatumOpravljeno"), dueDate: date(row, "DatumZapade"), clientId: integer(row, "StrankaID"), paid: key === "proinstrukcije" && text(row, "jePlacano") === "1", paymentStatusKnown: key === "proinstrukcije" };
  });
  const lines = lineDump.rows.map((row): LegacyLine => ({ id: integer(row, "RacunPostavkaID"), invoiceId: integer(row, "RacunGlavaID"), sortOrder: integer(row, "StevilkaPostavke"), description: requiredText(row, "Storitev"), quantity: decimal(row, "Kolicina"), unit: text(row, "EnotaMerjenja") ?? "kos", unitPrice: decimal(row, "CenaEneKolicine"), total: decimal(row, "CenaPostavke") }));
  const materials = (materialDump?.rows ?? []).map((row): LegacyMaterial => ({ id: integer(row, "RacunMaterialID"), invoiceId: integer(row, "RacunGlavaID"), name: requiredText(row, "NazivMateriala") }));
  const clientIds = new Set(clients.map((client) => client.id));
  const invoiceIds = new Set(invoices.map((invoice) => invoice.id));
  const missingClientReferences = invoices.filter((invoice) => !clientIds.has(invoice.clientId)).length;
  const missingInvoiceReferences = lines.filter((line) => !invoiceIds.has(line.invoiceId)).length + materials.filter((material) => !invoiceIds.has(material.invoiceId)).length;
  const invalidLineTotals = lines.filter((line) => Math.abs(Number(line.quantity) * Number(line.unitPrice) - Number(line.total)) > 0.011).length;
  const totalsByYear: Record<string, string> = {};
  for (const invoice of invoices) {
    const year = String(sequence(invoice.number).year);
    const invoiceTotal = sum(lines.filter((line) => line.invoiceId === invoice.id).map((line) => line.total));
    totalsByYear[year] = ((cents(totalsByYear[year] ?? "0") + cents(invoiceTotal)) / 100).toFixed(2);
  }
  const dates = invoices.map((invoice) => isoDate(invoice.issueDate)).sort();
  const validation = { missingClientReferences, missingInvoiceReferences, duplicateClientIds: duplicates(clients.map((client) => client.id)), duplicateInvoiceIds: duplicates(invoices.map((invoice) => invoice.id)), duplicateInvoiceNumbers: duplicates(invoices.map((invoice) => invoice.number)), duplicateLineIds: duplicates(lines.map((line) => line.id)), invalidLineTotals };
  const warnings: string[] = [];
  if (key === "stantehnika") warnings.push("Stara baza nima podatka o plačilu; računi bodo izključeni iz odprtih terjatev.");
  if (materials.length) warnings.push(`${materials.length} materialov brez količine in cene bo shranjenih v arhivske metapodatke računa.`);
  if (Object.values(validation).some((count) => count > 0)) throw new Error(`Validation failed for ${key}: ${JSON.stringify(validation)}`);
  return {
    key,
    files: [clientDump.file, invoiceDump.file, lineDump.file, ...(materialDump ? [materialDump.file] : [])],
    clients, invoices, lines, materials,
    report: { company: key, counts: { clients: clients.length, invoices: invoices.length, lines: lines.length, materials: materials.length }, totalsByYear, dateRange: { first: dates[0], last: dates.at(-1) ?? dates[0] }, payment: { known: invoices.filter((invoice) => invoice.paymentStatusKnown).length, paid: invoices.filter((invoice) => invoice.paid).length, unknown: invoices.filter((invoice) => !invoice.paymentStatusKnown).length }, corrections, warnings, validation },
  };
}

function postalAndCity(value: string | null): { postalCode: string | null; city: string | null } {
  const match = value?.trim().match(/^(\d{4})\s+(.+)$/u);
  return { postalCode: match?.[1] ?? null, city: match?.[2]?.trim() ?? value };
}
function businessAddress(value: string | null): { addressLine1: string | null; postalCode: string | null; city: string | null } {
  if (!value) return { addressLine1: null, postalCode: null, city: null };
  const parts = value.split(",").map((part) => part.trim()).filter(Boolean);
  const location = postalAndCity(parts.at(-1) ?? null);
  if (location.postalCode) return { addressLine1: parts.slice(0, -1).join(", ") || null, ...location };
  return { addressLine1: value, postalCode: null, city: null };
}
function clientData(source: LegacyClient) {
  const business = Boolean(source.businessName);
  const location = business ? businessAddress(source.businessAddress) : { addressLine1: source.street, ...postalAndCity(source.postalAndCity) };
  const displayName = source.businessName ?? source.personalName ?? `Stranka ${source.id}`;
  return { type: business ? "BUSINESS" as const : "INDIVIDUAL" as const, displayName, businessName: source.businessName, firstName: business ? null : source.personalName, taxNumber: source.taxNumber, addressLine1: location.addressLine1, postalCode: location.postalCode, city: location.city, email: source.email, notes: business && source.personalName ? `Kontakt iz stare baze: ${source.personalName}` : null };
}

async function importDataset(db: PrismaClient, dataset: Dataset, companyId: string) {
  const company = await db.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error(`Target company ${companyId} does not exist.`);
  const existingConflicts = await db.invoice.findMany({ where: { companyId, number: { in: dataset.invoices.map((invoice) => invoice.number) }, legacyId: null }, select: { number: true } });
  if (existingConflicts.length) throw new Error(`Target company already has non-legacy invoice numbers that conflict: ${existingConflicts.map((invoice) => invoice.number).join(", ")}`);

  await db.$transaction(async (transaction) => {
    const clientIds = new Map<number, string>();
    for (const source of dataset.clients) {
      const mapped = clientData(source);
      const client = await transaction.client.upsert({
        where: { companyId_legacyId: { companyId, legacyId: source.id } },
        update: mapped,
        create: { companyId, legacyId: source.id, ...mapped },
      });
      clientIds.set(source.id, client.id);
      await transaction.legacyImportRecord.upsert({ where: { companyId_sourceTable_sourceId: { companyId, sourceTable: "Stranka", sourceId: String(source.id) } }, update: { targetId: client.id }, create: { companyId, sourceTable: "Stranka", sourceId: String(source.id), targetId: client.id } });
    }

    const linesByInvoice = new Map<number, LegacyLine[]>();
    for (const line of dataset.lines) linesByInvoice.set(line.invoiceId, [...(linesByInvoice.get(line.invoiceId) ?? []), line]);
    const materialsByInvoice = new Map<number, LegacyMaterial[]>();
    for (const material of dataset.materials) materialsByInvoice.set(material.invoiceId, [...(materialsByInvoice.get(material.invoiceId) ?? []), material]);
    const maximumSequenceByYear = new Map<number, number>();

    for (const source of dataset.invoices) {
      const clientId = clientIds.get(source.clientId);
      if (!clientId) throw new Error(`Invoice ${source.id} references missing client ${source.clientId}.`);
      const client = await transaction.client.findUniqueOrThrow({ where: { id: clientId } });
      const invoiceLines = linesByInvoice.get(source.id) ?? [];
      const materials = materialsByInvoice.get(source.id) ?? [];
      const total = sum(invoiceLines.map((line) => line.total));
      const parsedNumber = sequence(source.number);
      maximumSequenceByYear.set(parsedNumber.year, Math.max(maximumSequenceByYear.get(parsedNumber.year) ?? 0, parsedNumber.sequence));
      const metadata = { source: "legacy-mysql-sql-dump", sourceInvoiceId: source.id, originalNumber: source.originalNumber, correctedNumber: source.number !== source.originalNumber ? source.number : null, paymentStatusKnown: source.paymentStatusKnown, materials: materials.map((material) => ({ sourceId: material.id, name: material.name })), files: dataset.files } satisfies Prisma.InputJsonValue;
      const invoiceData = {
        clientId, number: source.number, sequenceNumber: parsedNumber.sequence, year: parsedNumber.year,
        status: source.paid ? "PAID" as const : "ISSUED" as const,
        place: source.place ?? company.invoicePlace ?? company.city,
        issueDate: source.issueDate, serviceDate: source.serviceDate, dueDate: source.dueDate,
        currency: company.defaultCurrency, subtotal: total, taxTotal: "0.00", total,
        paidAmount: source.paid ? total : "0.00", paidAt: null, issuedAt: source.issueDate,
        legacyOriginalNumber: source.originalNumber, legacyMetadata: metadata, isLegacyReadOnly: true, paymentStatusKnown: source.paymentStatusKnown,
        issuerSnapshot: { name: company.name, taxNumber: company.taxNumber, registrationNumber: company.registrationNumber, iban: company.iban, addressLine1: company.addressLine1, postalCode: company.postalCode, city: company.city, email: company.email, phone: company.phone, legalNote: company.legalNote, logoDocumentId: company.logoDocumentId },
        clientSnapshot: { type: client.type, displayName: client.displayName, firstName: client.firstName, lastName: client.lastName, businessName: client.businessName, taxNumber: client.taxNumber, registrationNumber: client.registrationNumber, addressLine1: client.addressLine1, postalCode: client.postalCode, city: client.city, email: client.email },
      };
      const invoice = await transaction.invoice.upsert({ where: { companyId_legacyId: { companyId, legacyId: source.id } }, update: invoiceData, create: { companyId, legacyId: source.id, ...invoiceData } });
      await transaction.legacyImportRecord.upsert({ where: { companyId_sourceTable_sourceId: { companyId, sourceTable: "RacunGlava", sourceId: String(source.id) } }, update: { targetId: invoice.id }, create: { companyId, sourceTable: "RacunGlava", sourceId: String(source.id), targetId: invoice.id } });

      for (const line of invoiceLines) {
        const mappedLine = { sortOrder: line.sortOrder, type: "SERVICE" as const, description: line.description, quantity: line.quantity, unit: line.unit, unitPrice: line.unitPrice, lineTotal: line.total };
        const target = await transaction.invoiceLine.upsert({ where: { invoiceId_legacyId: { invoiceId: invoice.id, legacyId: line.id } }, update: mappedLine, create: { invoiceId: invoice.id, legacyId: line.id, ...mappedLine } });
        await transaction.legacyImportRecord.upsert({ where: { companyId_sourceTable_sourceId: { companyId, sourceTable: "RacunPostavka", sourceId: String(line.id) } }, update: { targetId: target.id }, create: { companyId, sourceTable: "RacunPostavka", sourceId: String(line.id), targetId: target.id } });
      }
      for (const material of materials) {
        await transaction.legacyImportRecord.upsert({ where: { companyId_sourceTable_sourceId: { companyId, sourceTable: "RacunMaterial", sourceId: String(material.id) } }, update: { targetId: invoice.id }, create: { companyId, sourceTable: "RacunMaterial", sourceId: String(material.id), targetId: invoice.id } });
      }
    }

    for (const [year, maximumSequence] of maximumSequenceByYear) {
      const existing = await transaction.invoiceSeries.findUnique({ where: { companyId_year_prefix: { companyId, year, prefix: "" } }, select: { nextNumber: true } });
      const nextNumber = Math.max(existing?.nextNumber ?? 1, maximumSequence + 1);
      await transaction.invoiceSeries.upsert({ where: { companyId_year_prefix: { companyId, year, prefix: "" } }, update: { nextNumber }, create: { companyId, year, prefix: "", nextNumber } });
    }
    await transaction.auditEvent.create({ data: { companyId, action: "LEGACY_SQL_IMPORT_COMPLETED", entityType: "Company", entityId: companyId, metadata: { ...dataset.report, files: dataset.files } } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 120_000 });

  const [clientCount, importedInvoices, lineCount, materialCount] = await Promise.all([
    db.client.count({ where: { companyId, legacyId: { in: dataset.clients.map((client) => client.id) } } }),
    db.invoice.findMany({ where: { companyId, legacyId: { in: dataset.invoices.map((invoice) => invoice.id) } }, select: { year: true, total: true } }),
    db.invoiceLine.count({ where: { legacyId: { in: dataset.lines.map((line) => line.id) }, invoice: { companyId } } }),
    db.legacyImportRecord.count({ where: { companyId, sourceTable: "RacunMaterial", sourceId: { in: dataset.materials.map((material) => String(material.id)) } } }),
  ]);
  const totalsByYear: Record<string, string> = {};
  for (const invoice of importedInvoices) {
    const year = String(invoice.year);
    totalsByYear[year] = ((cents(totalsByYear[year] ?? "0") + cents(String(invoice.total))) / 100).toFixed(2);
  }
  const verification = { clients: clientCount, invoices: importedInvoices.length, lines: lineCount, materials: materialCount, totalsByYear };
  const expected = dataset.report.counts;
  if (clientCount !== expected.clients || importedInvoices.length !== expected.invoices || lineCount !== expected.lines || materialCount !== expected.materials || JSON.stringify(totalsByYear) !== JSON.stringify(dataset.report.totalsByYear)) {
    throw new Error(`Database verification failed: ${JSON.stringify(verification)}`);
  }
  dataset.report.databaseVerification = verification;
}

async function saveReport(reports: ImportReport[], mode: "inspect" | "import") {
  const directory = path.resolve("tmp", "legacy-import");
  await mkdir(directory, { recursive: true });
  const reportPath = path.join(directory, `${mode}-report.json`);
  await writeFile(reportPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), mode, reports }, null, 2)}\n`, "utf8");
  return reportPath;
}

async function main() {
  const options = argumentsFrom(process.argv);
  const keys: CompanyKey[] = options.company ? [options.company] : ["proinstrukcije", "stantehnika"];
  const datasets = await Promise.all(keys.map((key) => loadDataset(key, options.sourceDirectory)));
  if (options.mode === "import") {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error("DATABASE_URL is missing. Run npm run env:sync-db-urls first.");
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
    try {
      await importDataset(db, datasets[0], options.companyId!);
    } finally {
      await db.$disconnect();
    }
  }
  const reportPath = await saveReport(datasets.map((dataset) => dataset.report), options.mode);
  for (const dataset of datasets) {
    const { counts } = dataset.report;
    console.info(`${dataset.key}: ${counts.clients} strank, ${counts.invoices} računov, ${counts.lines} postavk, ${counts.materials} materialov.`);
    console.info(`Vsote po letih: ${Object.entries(dataset.report.totalsByYear).map(([year, total]) => `${year}=${total} EUR`).join(", ")}`);
  }
  console.info(options.mode === "inspect" ? "Dry-run je uspel; baza ni bila spremenjena." : "Uvoz je uspel; ponovni zagon ne bo podvojil zapisov.");
  console.info(`Poročilo: ${reportPath}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
