"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { ActionState } from "@/lib/action-state";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { recordSystemError } from "@/server/audit/service";
import { canMutateCompanyData } from "@/domain/auth/access-policy";
import { canPermanentlyDeleteClient, matchesClientDeletionConfirmation } from "@/domain/clients/client-deletion";

const optional = (max: number) => z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(max).optional());
const clientSchema = z.object({
  type: z.enum(["INDIVIDUAL", "BUSINESS"]),
  firstName: optional(100),
  lastName: optional(100),
  businessName: optional(200),
  taxNumber: optional(16),
  registrationNumber: optional(20),
  addressLine1: optional(240),
  postalCode: optional(16),
  city: optional(120),
  countryCode: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Koda države mora vsebovati dve črki."),
  email: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().toLowerCase().email("Vnesite veljaven e-poštni naslov.").max(254).optional()),
  phone: optional(40),
  notes: optional(4000),
}).superRefine((value, context) => {
  if (value.type === "INDIVIDUAL" && (!value.firstName || !value.lastName)) context.addIssue({ code: "custom", path: ["firstName"], message: "Za fizično osebo vnesite ime in priimek." });
  if (value.type === "BUSINESS" && !value.businessName) context.addIssue({ code: "custom", path: ["businessName"], message: "Za pravno osebo vnesite naziv podjetja." });
});

function clientData(data: z.infer<typeof clientSchema>) {
  const displayName = data.type === "BUSINESS"
    ? data.businessName!
    : `${data.firstName} ${data.lastName}`;

  return {
    ...data,
    displayName,
    firstName: data.type === "INDIVIDUAL" ? data.firstName : null,
    lastName: data.type === "INDIVIDUAL" ? data.lastName : null,
    businessName: data.type === "BUSINESS" ? data.businessName : null,
    registrationNumber: data.type === "BUSINESS" ? data.registrationNumber ?? null : null,
    taxNumber: data.taxNumber ?? null,
    addressLine1: data.addressLine1 ?? null,
    postalCode: data.postalCode ?? null,
    city: data.city ?? null,
    email: data.email ?? null,
    phone: data.phone ?? null,
    notes: data.notes ?? null,
  };
}

export async function createClientAction(companyId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za dodajanje strank nimate dovoljenja." };
  const result = clientSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!result.success) return { fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]> };
  const client = await db.client.create({ data: { companyId, ...clientData(result.data) } });
  await db.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "CLIENT_CREATED", entityType: "Client", entityId: client.id } });
  redirect(`/companies/${companyId}/clients`);
}

export async function updateClientAction(companyId: string, clientId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za urejanje strank nimate dovoljenja." };
  if (!z.string().uuid().safeParse(clientId).success) return { message: "Stranka ne obstaja." };

  const result = clientSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!result.success) return { fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]> };

  try {
    const outcome = await db.$transaction(async (transaction) => {
      const existing = await transaction.client.findFirst({
        where: { id: clientId, companyId, archivedAt: null },
        select: { id: true, displayName: true },
      });
      if (!existing) return "NOT_FOUND" as const;

      const updated = await transaction.client.updateMany({
        where: { id: clientId, companyId, archivedAt: null },
        data: clientData(result.data),
      });
      if (updated.count !== 1) return "NOT_FOUND" as const;

      await transaction.auditEvent.create({ data: {
        companyId,
        actorUserId: user.id,
        action: "CLIENT_UPDATED",
        entityType: "Client",
        entityId: clientId,
        metadata: { previousDisplayName: existing.displayName, displayName: clientData(result.data).displayName },
      } });
      return "UPDATED" as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (outcome === "NOT_FOUND") return { message: "Stranka ne obstaja ali je bila že izbrisana." };
  } catch (error) {
    await recordSystemError("SYSTEM_CLIENT_UPDATE_ERROR", error, { actorUserId: user.id, companyId, entityType: "Client", entityId: clientId });
    return { message: "Stranke trenutno ni mogoče posodobiti. Podatki niso bili spremenjeni." };
  }

  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/clients`);
  redirect(`/companies/${companyId}/clients?updated=1`);
}

export async function deleteClientAction(companyId: string, clientId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za brisanje strank nimate dovoljenja." };
  if (!z.string().uuid().safeParse(clientId).success) return { message: "Stranka ne obstaja." };
  const confirmation = String(formData.get("confirmation") ?? "");

  try {
    const outcome = await db.$transaction(async (transaction) => {
      const client = await transaction.client.findFirst({
        where: { id: clientId, companyId, archivedAt: null },
        select: { id: true, displayName: true, _count: { select: { invoices: true, quotes: true } } },
      });
      if (!client) return { type: "NOT_FOUND" as const };
      if (!matchesClientDeletionConfirmation(confirmation, client.displayName)) return { type: "INVALID_CONFIRMATION" as const };
      if (!canPermanentlyDeleteClient(client._count.invoices, client._count.quotes)) {
        return { type: "HAS_DOCUMENTS" as const, invoiceCount: client._count.invoices, quoteCount: client._count.quotes };
      }

      await transaction.auditEvent.create({ data: {
        companyId,
        actorUserId: user.id,
        action: "CLIENT_DELETED",
        category: "BUSINESS",
        outcome: "SUCCESS",
        severity: "WARNING",
        entityType: "Client",
        entityId: client.id,
        metadata: { displayName: client.displayName },
      } });
      const deleted = await transaction.client.deleteMany({ where: { id: clientId, companyId } });
      if (deleted.count !== 1) throw new Error("CLIENT_DELETE_RACE");
      return { type: "DELETED" as const };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (outcome.type === "NOT_FOUND") return { message: "Stranka ne obstaja ali je bila že izbrisana." };
    if (outcome.type === "INVALID_CONFIRMATION") return { message: "Vpisano ime se ne ujema. Stranka ni bila izbrisana." };
    if (outcome.type === "HAS_DOCUMENTS") {
      return { message: `Stranke ni mogoče izbrisati, ker je povezana z ${outcome.invoiceCount} računi in ${outcome.quoteCount} ponudbami. Poslovna zgodovina mora ostati ohranjena.` };
    }
  } catch (error) {
    await recordSystemError("SYSTEM_CLIENT_DELETE_ERROR", error, { actorUserId: user.id, companyId, entityType: "Client", entityId: clientId });
    return { message: "Stranke trenutno ni mogoče izbrisati. Podatki niso bili spremenjeni." };
  }

  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/clients`);
  redirect(`/companies/${companyId}/clients?deleted=1`);
}
