"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { db } from "@/server/db/client";
import { requireCompanyAccess } from "@/server/auth/session";
import { canMutateCompanyData } from "@/domain/auth/access-policy";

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
  email: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().toLowerCase().email("Vnesite veljaven e-poštni naslov.").max(254).optional()),
  phone: optional(40),
  notes: optional(4000),
}).superRefine((value, context) => {
  if (value.type === "INDIVIDUAL" && (!value.firstName || !value.lastName)) context.addIssue({ code: "custom", path: ["firstName"], message: "Za fizično osebo vnesite ime in priimek." });
  if (value.type === "BUSINESS" && !value.businessName) context.addIssue({ code: "custom", path: ["businessName"], message: "Za pravno osebo vnesite naziv podjetja." });
});

export async function createClientAction(companyId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za dodajanje strank nimate dovoljenja." };
  const result = clientSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!result.success) return { fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]> };
  const displayName = result.data.type === "BUSINESS"
    ? result.data.businessName!
    : `${result.data.firstName} ${result.data.lastName}`;

  const client = await db.client.create({ data: { companyId, ...result.data, displayName } });
  await db.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "CLIENT_CREATED", entityType: "Client", entityId: client.id } });
  redirect(`/companies/${companyId}/clients`);
}
