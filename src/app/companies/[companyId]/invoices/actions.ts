"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { ActionState } from "@/lib/action-state";
import {
  formatInvoiceNumber,
  sequenceToRestoreAfterDeletion,
} from "@/domain/invoices/invoice-number";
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
const invoiceSchema = z.object({
  clientId: z.string().uuid("Izberite stranko."),
  place: z.string().trim().min(2, "Vnesite kraj izdaje.").max(120),
  issueDate: z.coerce.date(),
  serviceDate: z.coerce.date(),
  dueDate: z.coerce.date(),
  workLocationName: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(200).optional()),
  workLocationAddress: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(300).optional()),
  notes: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(5000).optional()),
  lines: z.array(lineSchema).min(1, "Dodajte najmanj eno postavko.").max(100),
}).refine((value) => value.dueDate >= value.issueDate, { path: ["dueDate"], message: "Rok plačila ne sme biti pred datumom izdaje." });

export async function createInvoiceAction(companyId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role, company } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za ustvarjanje računov nimate dovoljenja." };
  let lines: unknown = [];
  try { lines = JSON.parse(String(formData.get("lines") || "[]")); } catch { return { message: "Postavk računa ni mogoče prebrati." }; }
  const result = invoiceSchema.safeParse({ ...Object.fromEntries(formData.entries()), lines });
  if (!result.success) return { fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]>, message: z.flattenError(result.error).formErrors[0] };

  const client = await db.client.findFirst({ where: { id: result.data.clientId, companyId, archivedAt: null } });
  if (!client) return { fieldErrors: { clientId: ["Izbrana stranka ne obstaja."] } };
  const preparedLines = result.data.lines.map((line, index) => ({
    sortOrder: index + 1,
    type: line.type,
    description: line.description,
    notes: line.notes,
    quantity: line.quantity.toString(),
    unit: line.unit,
    unitPrice: line.price.toFixed(4),
    lineTotal: (Math.round(line.quantity * line.price * 100) / 100).toFixed(2),
  }));
  const total = preparedLines.reduce((sum, line) => sum + Number(line.lineTotal), 0).toFixed(2);
  const invoice = await db.invoice.create({ data: {
    companyId,
    clientId: client.id,
    place: result.data.place,
    issueDate: result.data.issueDate,
    serviceDate: result.data.serviceDate,
    dueDate: result.data.dueDate,
    workLocationName: result.data.workLocationName,
    workLocationAddress: result.data.workLocationAddress,
    notes: result.data.notes,
    currency: company.defaultCurrency,
    subtotal: total,
    total,
    issuerSnapshot: { name: company.name, taxNumber: company.taxNumber, registrationNumber: company.registrationNumber, iban: company.iban, addressLine1: company.addressLine1, postalCode: company.postalCode, city: company.city, email: company.email, phone: company.phone, legalNote: company.legalNote, logoDocumentId: company.logoDocumentId },
    clientSnapshot: { type: client.type, displayName: client.displayName, firstName: client.firstName, lastName: client.lastName, businessName: client.businessName, taxNumber: client.taxNumber, registrationNumber: client.registrationNumber, addressLine1: client.addressLine1, postalCode: client.postalCode, city: client.city, email: client.email },
    lines: { create: preparedLines },
  } });
  await db.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "INVOICE_DRAFT_CREATED", entityType: "Invoice", entityId: invoice.id } });
  redirect(`/companies/${companyId}/invoices?created=1`);
}

export async function updateInvoiceAction(companyId: string, invoiceId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role, company } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za urejanje računov nimate dovoljenja." };

  const parsedInvoiceId = z.string().uuid().safeParse(invoiceId);
  if (!parsedInvoiceId.success) return { message: "Osnutek računa ne obstaja." };

  let lines: unknown = [];
  try { lines = JSON.parse(String(formData.get("lines") || "[]")); } catch { return { message: "Postavk računa ni mogoče prebrati." }; }
  const result = invoiceSchema.safeParse({ ...Object.fromEntries(formData.entries()), lines });
  if (!result.success) return { fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]>, message: z.flattenError(result.error).formErrors[0] };

  const client = await db.client.findFirst({ where: { id: result.data.clientId, companyId, archivedAt: null } });
  if (!client) return { fieldErrors: { clientId: ["Izbrana stranka ne obstaja."] } };

  const preparedLines = result.data.lines.map((line, index) => ({
    invoiceId,
    sortOrder: index + 1,
    type: line.type,
    description: line.description,
    notes: line.notes,
    quantity: line.quantity.toString(),
    unit: line.unit,
    unitPrice: line.price.toFixed(4),
    lineTotal: (Math.round(line.quantity * line.price * 100) / 100).toFixed(2),
  }));
  const total = preparedLines.reduce((sum, line) => sum + Number(line.lineTotal), 0).toFixed(2);
  const updated = await db.$transaction(async (transaction) => {
    const updateResult = await transaction.invoice.updateMany({ where: { id: invoiceId, companyId, status: "DRAFT", isLegacyReadOnly: false }, data: {
      clientId: client.id,
      place: result.data.place,
      issueDate: result.data.issueDate,
      serviceDate: result.data.serviceDate,
      dueDate: result.data.dueDate,
      workLocationName: result.data.workLocationName ?? null,
      workLocationAddress: result.data.workLocationAddress ?? null,
      notes: result.data.notes ?? null,
      subtotal: total,
      taxTotal: "0.00",
      total,
      issuerSnapshot: { name: company.name, taxNumber: company.taxNumber, registrationNumber: company.registrationNumber, iban: company.iban, addressLine1: company.addressLine1, postalCode: company.postalCode, city: company.city, email: company.email, phone: company.phone, legalNote: company.legalNote, logoDocumentId: company.logoDocumentId },
      clientSnapshot: { type: client.type, displayName: client.displayName, firstName: client.firstName, lastName: client.lastName, businessName: client.businessName, taxNumber: client.taxNumber, registrationNumber: client.registrationNumber, addressLine1: client.addressLine1, postalCode: client.postalCode, city: client.city, email: client.email },
    } });
    if (updateResult.count !== 1) return false;

    await transaction.invoiceLine.deleteMany({ where: { invoiceId } });
    await transaction.invoiceLine.createMany({ data: preparedLines });
    await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "INVOICE_DRAFT_UPDATED", entityType: "Invoice", entityId: invoiceId } });
    return true;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  if (!updated) return { message: "Urejati je mogoče samo osnutek. Račun je bil morda medtem že izdan." };
  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/invoices`);
  revalidatePath(`/companies/${companyId}/invoices/${invoiceId}`);
  redirect(`/companies/${companyId}/invoices/${invoiceId}?updated=1`);
}

export async function issueInvoiceAction(companyId: string, formData: FormData) {
  const { user, role, company } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return;
  const invoiceId = z.string().uuid().parse(formData.get("invoiceId"));
  const invoice = await db.invoice.findFirst({ where: { id: invoiceId, companyId, status: "DRAFT", isLegacyReadOnly: false }, select: { id: true, issueDate: true } });
  if (!invoice) return;
  const year = invoice.issueDate.getUTCFullYear();

  await db.$transaction(async (transaction) => {
    await transaction.invoiceSeries.upsert({ where: { companyId_year_prefix: { companyId, year, prefix: "" } }, update: {}, create: { companyId, year, prefix: "", nextNumber: 1 } });
    const series = await transaction.invoiceSeries.update({ where: { companyId_year_prefix: { companyId, year, prefix: "" } }, data: { nextNumber: { increment: 1 } }, select: { nextNumber: true } });
    const sequenceNumber = series.nextNumber - 1;
    const updated = await transaction.invoice.updateMany({ where: { id: invoice.id, companyId, status: "DRAFT", isLegacyReadOnly: false }, data: {
      number: formatInvoiceNumber(year, sequenceNumber),
      year,
      sequenceNumber,
      status: "ISSUED",
      issuedAt: new Date(),
      issuerSnapshot: { name: company.name, taxNumber: company.taxNumber, registrationNumber: company.registrationNumber, iban: company.iban, addressLine1: company.addressLine1, postalCode: company.postalCode, city: company.city, email: company.email, phone: company.phone, legalNote: company.legalNote, logoDocumentId: company.logoDocumentId },
    } });
    if (updated.count !== 1) throw new Error("Invoice was already issued.");
    await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "INVOICE_ISSUED", entityType: "Invoice", entityId: invoice.id } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/invoices`);
}

export async function markInvoicePaidAction(companyId: string, formData: FormData) {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return;
  const invoiceId = z.string().uuid().parse(formData.get("invoiceId"));
  const invoice = await db.invoice.findFirst({ where: { id: invoiceId, companyId, isLegacyReadOnly: false, paymentStatusKnown: true, status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] } }, select: { id: true, total: true, paidAmount: true } });
  if (!invoice) return;
  const remaining = Number(invoice.total) - Number(invoice.paidAmount);
  if (remaining <= 0) return;
  await db.$transaction(async (transaction) => {
    const updated = await transaction.invoice.updateMany({ where: { id: invoiceId, companyId, isLegacyReadOnly: false, paymentStatusKnown: true, status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] } }, data: { paidAmount: invoice.total, status: "PAID", paidAt: new Date() } });
    if (updated.count !== 1) throw new Error("Invoice was already paid.");
    await transaction.payment.create({ data: { invoiceId, amount: remaining.toFixed(2), paidAt: new Date(), method: "BANK_TRANSFER", notes: "Ročno označeno kot plačano" } });
    await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "INVOICE_MARKED_PAID", entityType: "Invoice", entityId: invoiceId } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/invoices`);
}

export async function deleteInvoiceAction(companyId: string, invoiceId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za brisanje računov nimate dovoljenja." };

  const parsedInvoiceId = z.string().uuid().safeParse(invoiceId);
  if (!parsedInvoiceId.success) return { message: "Račun ne obstaja." };
  const confirmation = String(formData.get("confirmation") || "").trim();

  const outcome = await db.$transaction(async (transaction) => {
    const invoice = await transaction.invoice.findFirst({ where: { id: invoiceId, companyId }, select: { id: true, number: true, sequenceNumber: true, year: true, status: true, sourceQuoteId: true, isLegacyReadOnly: true } });
    if (!invoice) return "NOT_FOUND" as const;
    if (invoice.isLegacyReadOnly) return "LEGACY_READ_ONLY" as const;

    const expectedConfirmation = invoice.number ?? "OSNUTEK";
    if (confirmation !== expectedConfirmation) return "INVALID_CONFIRMATION" as const;

    let sequenceToRestore: number | null = null;
    if (invoice.sequenceNumber !== null && invoice.year !== null) {
      const laterInvoice = await transaction.invoice.findFirst({ where: { companyId, year: invoice.year, sequenceNumber: { gt: invoice.sequenceNumber } }, select: { id: true } });
      sequenceToRestore = sequenceToRestoreAfterDeletion(invoice.sequenceNumber, Boolean(laterInvoice));
      if (sequenceToRestore === null) return "NOT_LATEST" as const;
    }

    await transaction.auditEvent.create({ data: {
      companyId,
      actorUserId: user.id,
      action: "INVOICE_DELETED",
      entityType: "Invoice",
      entityId: invoice.id,
      metadata: { number: invoice.number, status: invoice.status },
    } });
    await transaction.invoice.delete({ where: { id: invoice.id } });

    if (invoice.sourceQuoteId) {
      await transaction.quote.updateMany({
        where: { id: invoice.sourceQuoteId, companyId, status: "CONVERTED" },
        data: { status: "APPROVED", convertedAt: null },
      });
      await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "QUOTE_CONVERSION_REOPENED", entityType: "Quote", entityId: invoice.sourceQuoteId, metadata: { deletedInvoiceId: invoice.id } } });
    }

    if (sequenceToRestore !== null && invoice.year !== null) {
      await transaction.invoiceSeries.updateMany({
        where: { companyId, year: invoice.year, prefix: "", nextNumber: { gt: sequenceToRestore } },
        data: { nextNumber: sequenceToRestore },
      });
    }

    return "DELETED" as const;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  if (outcome === "NOT_FOUND") return { message: "Račun ne obstaja ali je bil že izbrisan." };
  if (outcome === "LEGACY_READ_ONLY") return { message: "Arhivskega računa ni mogoče izbrisati." };
  if (outcome === "INVALID_CONFIRMATION") return { message: "Vpisana številka se ne ujema. Račun ni bil izbrisan." };
  if (outcome === "NOT_LATEST") return { message: "Izbrišete lahko samo zadnji izdani račun v posameznem letu, da v številčenju ne nastane luknja." };

  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/invoices`);
  redirect(`/companies/${companyId}/invoices?deleted=1`);
}
