"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { ActionState } from "@/lib/action-state";
import { formatQuoteNumber, sequenceToRestoreAfterQuoteDeletion } from "@/domain/quotes/quote-number";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { canMutateCompanyData } from "@/domain/auth/access-policy";

const lineSchema = z.object({
  type: z.enum(["SERVICE", "MATERIAL", "EXPENSE", "OTHER"]),
  description: z.string().trim().min(1, "Vsaka postavka potrebuje opis.").max(500),
  notes: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(2000).optional()),
  quantity: z.coerce.number().positive().max(1_000_000),
  unit: z.string().trim().min(1).max(20),
  price: z.coerce.number().min(0).max(100_000_000),
});

const quoteSchema = z.object({
  clientId: z.string().uuid("Izberite stranko."),
  place: z.string().trim().min(2, "Vnesite kraj izdaje.").max(120),
  issueDate: z.coerce.date(),
  validUntil: z.coerce.date(),
  workLocationName: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(200).optional()),
  workLocationAddress: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(300).optional()),
  notes: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(5000).optional()),
  terms: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(5000).optional()),
  lines: z.array(lineSchema).min(1, "Dodajte najmanj eno postavko.").max(100),
}).refine((value) => value.validUntil >= value.issueDate, { path: ["validUntil"], message: "Ponudba ne more poteči pred datumom izdaje." });

function parseQuote(formData: FormData) {
  let lines: unknown = [];
  try {
    lines = JSON.parse(String(formData.get("lines") || "[]"));
  } catch {
    return { success: false, error: { message: "Postavk ponudbe ni mogoče prebrati." } satisfies ActionState } as const;
  }
  const result = quoteSchema.safeParse({ ...Object.fromEntries(formData.entries()), lines });
  if (!result.success) {
    return { success: false, error: {
      fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]>,
      message: z.flattenError(result.error).formErrors[0] ?? "Preverite vnesene podatke ponudbe.",
    } satisfies ActionState } as const;
  }
  return { success: true, data: result.data } as const;
}

function prepareLines(lines: z.infer<typeof lineSchema>[]) {
  return lines.map((line, index) => ({
    sortOrder: index + 1,
    type: line.type,
    description: line.description,
    notes: line.notes,
    quantity: line.quantity.toString(),
    unit: line.unit,
    unitPrice: line.price.toFixed(4),
    lineTotal: (Math.round(line.quantity * line.price * 100) / 100).toFixed(2),
  }));
}

function issuerSnapshot(company: {
  name: string;
  taxNumber: string;
  registrationNumber: string;
  iban: string;
  addressLine1: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string | null;
  legalNote: string;
  logoDocumentId: string | null;
}) {
  return { name: company.name, taxNumber: company.taxNumber, registrationNumber: company.registrationNumber, iban: company.iban, addressLine1: company.addressLine1, postalCode: company.postalCode, city: company.city, email: company.email, phone: company.phone, legalNote: company.legalNote, logoDocumentId: company.logoDocumentId };
}

function clientSnapshot(client: {
  type: "INDIVIDUAL" | "BUSINESS";
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  businessName: string | null;
  taxNumber: string | null;
  registrationNumber: string | null;
  addressLine1: string | null;
  postalCode: string | null;
  city: string | null;
  email: string | null;
}) {
  return { type: client.type, displayName: client.displayName, firstName: client.firstName, lastName: client.lastName, businessName: client.businessName, taxNumber: client.taxNumber, registrationNumber: client.registrationNumber, addressLine1: client.addressLine1, postalCode: client.postalCode, city: client.city, email: client.email };
}

export async function expireQuotes(companyId: string, quoteId?: string) {
  await requireCompanyAccess(companyId);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  await db.quote.updateMany({
    where: {
      companyId,
      ...(quoteId ? { id: quoteId } : {}),
      status: "SENT",
      validUntil: { lt: today },
    },
    data: { status: "EXPIRED", expiredAt: new Date() },
  });
}

export async function createQuoteAction(companyId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role, company } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za ustvarjanje ponudb nimate dovoljenja." };
  const parsed = parseQuote(formData);
  if (!parsed.success) return parsed.error;

  const client = await db.client.findFirst({ where: { id: parsed.data.clientId, companyId, archivedAt: null } });
  if (!client) return { fieldErrors: { clientId: ["Izbrana stranka ne obstaja."] } };
  const lines = prepareLines(parsed.data.lines);
  const total = lines.reduce((sum, line) => sum + Number(line.lineTotal), 0).toFixed(2);
  const year = parsed.data.issueDate.getUTCFullYear();

  const quote = await db.$transaction(async (transaction) => {
    await transaction.quoteSeries.upsert({
      where: { companyId_year_prefix: { companyId, year, prefix: "P" } },
      update: {},
      create: { companyId, year, prefix: "P", nextNumber: 1 },
    });
    const series = await transaction.quoteSeries.update({
      where: { companyId_year_prefix: { companyId, year, prefix: "P" } },
      data: { nextNumber: { increment: 1 } },
      select: { nextNumber: true },
    });
    const sequenceNumber = series.nextNumber - 1;
    const created = await transaction.quote.create({ data: {
      companyId,
      clientId: client.id,
      number: formatQuoteNumber(year, sequenceNumber),
      sequenceNumber,
      year,
      place: parsed.data.place,
      issueDate: parsed.data.issueDate,
      validUntil: parsed.data.validUntil,
      workLocationName: parsed.data.workLocationName,
      workLocationAddress: parsed.data.workLocationAddress,
      notes: parsed.data.notes,
      terms: parsed.data.terms,
      currency: company.defaultCurrency,
      subtotal: total,
      total,
      issuerSnapshot: issuerSnapshot(company),
      clientSnapshot: clientSnapshot(client),
      lines: { create: lines },
    } });
    await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "QUOTE_CREATED", entityType: "Quote", entityId: created.id, metadata: { number: created.number } } });
    return created;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  redirect(`/companies/${companyId}/quotes/${quote.id}?created=1`);
}

export async function updateQuoteAction(companyId: string, quoteId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role, company } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za urejanje ponudb nimate dovoljenja." };
  const parsedId = z.string().uuid().safeParse(quoteId);
  if (!parsedId.success) return { message: "Ponudba ne obstaja." };
  const parsed = parseQuote(formData);
  if (!parsed.success) return parsed.error;

  const existingQuote = await db.quote.findFirst({ where: { id: quoteId, companyId, status: "DRAFT" }, select: { year: true } });
  if (!existingQuote) return { message: "Urejati je mogoče samo osnutek ponudbe." };
  if (parsed.data.issueDate.getUTCFullYear() !== existingQuote.year) {
    return { fieldErrors: { issueDate: ["Leta ponudbe po dodelitvi številke ni mogoče spremeniti."] }, message: "Datum mora ostati v letu številke ponudbe." };
  }

  const client = await db.client.findFirst({ where: { id: parsed.data.clientId, companyId, archivedAt: null } });
  if (!client) return { fieldErrors: { clientId: ["Izbrana stranka ne obstaja."] } };
  const lines = prepareLines(parsed.data.lines);
  const total = lines.reduce((sum, line) => sum + Number(line.lineTotal), 0).toFixed(2);

  const updated = await db.$transaction(async (transaction) => {
    const result = await transaction.quote.updateMany({ where: { id: quoteId, companyId, status: "DRAFT" }, data: {
      clientId: client.id,
      place: parsed.data.place,
      issueDate: parsed.data.issueDate,
      validUntil: parsed.data.validUntil,
      workLocationName: parsed.data.workLocationName ?? null,
      workLocationAddress: parsed.data.workLocationAddress ?? null,
      notes: parsed.data.notes ?? null,
      terms: parsed.data.terms ?? null,
      subtotal: total,
      taxTotal: "0.00",
      total,
      issuerSnapshot: issuerSnapshot(company),
      clientSnapshot: clientSnapshot(client),
    } });
    if (result.count !== 1) return false;
    await transaction.quoteLine.deleteMany({ where: { quoteId } });
    await transaction.quoteLine.createMany({ data: lines.map((line) => ({ ...line, quoteId })) });
    await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "QUOTE_UPDATED", entityType: "Quote", entityId: quoteId } });
    return true;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  if (!updated) return { message: "Urejati je mogoče samo osnutek ponudbe." };
  revalidatePath(`/companies/${companyId}/quotes`);
  revalidatePath(`/companies/${companyId}/quotes/${quoteId}`);
  redirect(`/companies/${companyId}/quotes/${quoteId}?updated=1`);
}

async function changeQuoteStatus(companyId: string, quoteId: string, allowedStatuses: Array<"DRAFT" | "SENT">, status: "SENT" | "APPROVED" | "REJECTED", action: string, timestamp: "sentAt" | "approvedAt" | "rejectedAt") {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return;
  await expireQuotes(companyId, quoteId);
  const result = await db.quote.updateMany({
    where: { id: quoteId, companyId, status: { in: allowedStatuses }, validUntil: { gte: new Date(new Date().setUTCHours(0, 0, 0, 0)) } },
    data: { status, [timestamp]: new Date() },
  });
  if (result.count === 1) {
    await db.auditEvent.create({ data: { companyId, actorUserId: user.id, action, entityType: "Quote", entityId: quoteId } });
    revalidatePath(`/companies/${companyId}/quotes`);
    revalidatePath(`/companies/${companyId}/quotes/${quoteId}`);
  }
}

export async function markQuoteSentAction(companyId: string, formData: FormData) {
  const quoteId = z.string().uuid().parse(formData.get("quoteId"));
  await changeQuoteStatus(companyId, quoteId, ["DRAFT"], "SENT", "QUOTE_SENT", "sentAt");
}

export async function approveQuoteAction(companyId: string, formData: FormData) {
  const quoteId = z.string().uuid().parse(formData.get("quoteId"));
  await changeQuoteStatus(companyId, quoteId, ["DRAFT", "SENT"], "APPROVED", "QUOTE_APPROVED", "approvedAt");
}

export async function rejectQuoteAction(companyId: string, formData: FormData) {
  const quoteId = z.string().uuid().parse(formData.get("quoteId"));
  await changeQuoteStatus(companyId, quoteId, ["DRAFT", "SENT"], "REJECTED", "QUOTE_REJECTED", "rejectedAt");
}

export async function convertQuoteToInvoiceAction(companyId: string, formData: FormData) {
  const { user, role, company } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return;
  const quoteId = z.string().uuid().parse(formData.get("quoteId"));
  const quote = await db.quote.findFirst({ where: { id: quoteId, companyId, status: "APPROVED", convertedInvoice: null }, include: { lines: { orderBy: { sortOrder: "asc" } } } });
  if (!quote) return;

  const issueDate = new Date();
  issueDate.setUTCHours(0, 0, 0, 0);
  const dueDate = new Date(issueDate);
  dueDate.setUTCDate(dueDate.getUTCDate() + company.defaultPaymentDays);

  const invoice = await db.$transaction(async (transaction) => {
    const converted = await transaction.quote.updateMany({ where: { id: quoteId, companyId, status: "APPROVED" }, data: { status: "CONVERTED", convertedAt: new Date() } });
    if (converted.count !== 1) throw new Error("Quote was already converted.");
    const created = await transaction.invoice.create({ data: {
      companyId,
      clientId: quote.clientId,
      status: "DRAFT",
      place: quote.place,
      issueDate,
      serviceDate: issueDate,
      dueDate,
      workLocationName: quote.workLocationName,
      workLocationAddress: quote.workLocationAddress,
      notes: quote.notes,
      currency: quote.currency,
      subtotal: quote.subtotal,
      taxTotal: quote.taxTotal,
      total: quote.total,
      issuerSnapshot: quote.issuerSnapshot as Prisma.InputJsonValue,
      clientSnapshot: quote.clientSnapshot as Prisma.InputJsonValue,
      sourceQuoteId: quote.id,
      lines: { create: quote.lines.map((line) => ({ sortOrder: line.sortOrder, type: line.type, description: line.description, notes: line.notes, quantity: line.quantity, unit: line.unit, unitPrice: line.unitPrice, lineTotal: line.lineTotal })) },
    } });
    await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "QUOTE_CONVERTED_TO_INVOICE", entityType: "Quote", entityId: quote.id, metadata: { quoteNumber: quote.number, invoiceId: created.id } } });
    await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "INVOICE_DRAFT_CREATED_FROM_QUOTE", entityType: "Invoice", entityId: created.id, metadata: { quoteId: quote.id, quoteNumber: quote.number } } });
    return created;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/quotes`);
  revalidatePath(`/companies/${companyId}/invoices`);
  redirect(`/companies/${companyId}/invoices/${invoice.id}?fromQuote=${encodeURIComponent(quote.number)}`);
}

export async function deleteQuoteAction(companyId: string, quoteId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za brisanje ponudb nimate dovoljenja." };

  const parsedQuoteId = z.string().uuid().safeParse(quoteId);
  if (!parsedQuoteId.success) return { message: "Ponudba ne obstaja." };
  const confirmation = String(formData.get("confirmation") || "").trim();

  const outcome = await db.$transaction(async (transaction) => {
    const quote = await transaction.quote.findFirst({
      where: { id: quoteId, companyId },
      select: {
        id: true,
        number: true,
        sequenceNumber: true,
        year: true,
        status: true,
        convertedInvoice: { select: { id: true } },
      },
    });
    if (!quote) return "NOT_FOUND" as const;
    if (confirmation !== quote.number) return "INVALID_CONFIRMATION" as const;
    if (quote.convertedInvoice) return "HAS_INVOICE" as const;

    const laterQuote = await transaction.quote.findFirst({
      where: { companyId, year: quote.year, sequenceNumber: { gt: quote.sequenceNumber } },
      select: { id: true },
    });
    const sequenceToRestore = sequenceToRestoreAfterQuoteDeletion(quote.sequenceNumber, Boolean(laterQuote));
    if (sequenceToRestore === null) return "NOT_LATEST" as const;

    await transaction.auditEvent.create({ data: {
      companyId,
      actorUserId: user.id,
      action: "QUOTE_DELETED",
      entityType: "Quote",
      entityId: quote.id,
      metadata: { number: quote.number, status: quote.status },
    } });
    await transaction.quote.delete({ where: { id: quote.id } });
    await transaction.quoteSeries.updateMany({
      where: { companyId, year: quote.year, prefix: "P", nextNumber: { gt: sequenceToRestore } },
      data: { nextNumber: sequenceToRestore },
    });
    return "DELETED" as const;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  if (outcome === "NOT_FOUND") return { message: "Ponudba ne obstaja ali je bila že izbrisana." };
  if (outcome === "INVALID_CONFIRMATION") return { message: "Vpisana številka se ne ujema. Ponudba ni bila izbrisana." };
  if (outcome === "HAS_INVOICE") return { message: "Ponudba je povezana z računom. Najprej izbrišite povezani račun, nato ponudbo." };
  if (outcome === "NOT_LATEST") return { message: "Izbrišete lahko samo zadnjo ponudbo v posameznem letu, da v številčenju ne nastane luknja." };

  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/quotes`);
  redirect(`/companies/${companyId}/quotes?deleted=1`);
}
