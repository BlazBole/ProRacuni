"use server";

import { createHash, randomUUID } from "node:crypto";
import { mkdir, rm, unlink, writeFile } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { ActionState } from "@/lib/action-state";
import { db } from "@/server/db/client";
import { requireCompanyAccess, requireUser } from "@/server/auth/session";
import { getServerEnvironment } from "@/server/env";
import { recordSystemError } from "@/server/audit/service";
import { canMutateCompanyData } from "@/domain/auth/access-policy";
import { matchesCompanyDeletionConfirmation } from "@/domain/companies/company-deletion";

const optionalText = (max: number) => z.preprocess((value) => value === "" ? undefined : value, z.string().trim().max(max).optional());
const optionalUrl = z.preprocess((value) => value === "" ? undefined : value, z.string().trim().url("Vnesite veljaven spletni naslov z https://.").max(300).optional());
const supportedLogoTypes: Record<string, string> = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp" };

const companySchema = z.object({
  name: z.string().trim().min(2, "Vnesite naziv podjetja.").max(200),
  taxNumber: z.string().transform((value) => value.replace(/^SI/i, "").replace(/\s/g, "")).pipe(z.string().regex(/^\d{8}$/, "Davčna številka mora imeti 8 številk.")),
  registrationNumber: z.string().transform((value) => value.replace(/\s/g, "")).pipe(z.string().regex(/^\d{10}$/, "Matična številka mora imeti 10 številk.")),
  iban: z.string().transform((value) => value.replace(/\s/g, "").toUpperCase()).pipe(z.string().regex(/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/, "Vnesite veljaven IBAN/TRR.")),
  addressLine1: z.string().trim().min(3, "Vnesite naslov.").max(240),
  postalCode: z.string().trim().min(3, "Vnesite poštno številko.").max(16),
  city: z.string().trim().min(2, "Vnesite kraj.").max(120),
  email: z.string().trim().toLowerCase().email("Vnesite veljaven e-poštni naslov.").max(254),
  phone: optionalText(40),
  website: optionalUrl,
  invoicePlace: optionalText(120),
  defaultPaymentDays: z.coerce.number().int().min(1).max(120),
});

function errors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}

function validateLogo(logo: FormDataEntryValue | null): string | undefined {
  if (!(logo instanceof File) || logo.size === 0) return;
  if (logo.size > 1_000_000) return "Logotip je lahko velik največ 1 MB.";
  if (!supportedLogoTypes[logo.type]) return "Dovoljeni so PNG, JPG in WEBP.";
}

async function prepareLogo(logo: File, companyId: string) {
  const documentId = randomUUID();
  const fileData = Buffer.from(await logo.arrayBuffer());
  const validSignature = logo.type === "image/png"
    ? fileData.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    : logo.type === "image/jpeg"
      ? fileData.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
      : fileData.subarray(0, 4).toString("ascii") === "RIFF" && fileData.subarray(8, 12).toString("ascii") === "WEBP";
  if (!validSignature) throw new Error("INVALID_LOGO_SIGNATURE");
  const extension = supportedLogoTypes[logo.type] || extname(logo.name).toLowerCase();
  const storageKey = `${companyId}/${documentId}${extension}`;
  const directory = resolve(getServerEnvironment().FILE_STORAGE_PATH, companyId);
  const storedFilePath = resolve(getServerEnvironment().FILE_STORAGE_PATH, storageKey);
  await mkdir(directory, { recursive: true });
  await writeFile(storedFilePath, fileData, { flag: "wx" });
  return { documentId, fileData, storageKey, storedFilePath };
}

export async function createCompanyAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = companySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { fieldErrors: errors(parsed.error) };

  const logo = formData.get("logo");
  const logoValidationError = validateLogo(logo);
  if (logoValidationError) return { fieldErrors: { logo: [logoValidationError] } };

  const companyId = randomUUID();
  let preparedLogo: Awaited<ReturnType<typeof prepareLogo>> | null = null;
  let storedFilePath: string | null = null;

  if (logo instanceof File && logo.size > 0) {
    try {
      preparedLogo = await prepareLogo(logo, companyId);
      storedFilePath = preparedLogo.storedFilePath;
    } catch (error) {
      if (error instanceof Error && error.message === "INVALID_LOGO_SIGNATURE") return { fieldErrors: { logo: ["Vsebina datoteke se ne ujema z vrsto slike."] } };
      await recordSystemError("SYSTEM_COMPANY_CREATE_ERROR", error, { actorUserId: user.id, entityType: "Company", entityId: companyId, metadata: { stage: "logo-storage" } });
      return { message: "Logotipa trenutno ni mogoče shraniti." };
    }
  }

  try {
    await db.$transaction(async (transaction) => {
      await transaction.company.create({ data: { id: companyId, ...parsed.data, logoDocumentId: undefined } });
      await transaction.companyMembership.create({ data: { userId: user.id, companyId, role: "OWNER" } });
      if (preparedLogo && logo instanceof File) {
        await transaction.document.create({ data: {
          id: preparedLogo.documentId,
          companyId,
          kind: "LOGO",
          storageKey: preparedLogo.storageKey,
          fileName: logo.name.slice(0, 255),
          mimeType: logo.type,
          byteSize: preparedLogo.fileData.byteLength,
          sha256: createHash("sha256").update(preparedLogo.fileData).digest("hex"),
        } });
        await transaction.company.update({ where: { id: companyId }, data: { logoDocumentId: preparedLogo.documentId } });
      }
      await transaction.auditEvent.create({ data: { companyId, actorUserId: user.id, action: "COMPANY_CREATED", entityType: "Company", entityId: companyId } });
    });
  } catch (error) {
    if (storedFilePath) await unlink(storedFilePath).catch(() => undefined);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { message: "Podjetje s to davčno ali matično številko že obstaja." };
    }
    console.error("Company creation failed", error);
    await recordSystemError("SYSTEM_COMPANY_CREATE_ERROR", error, { actorUserId: user.id, entityType: "Company", entityId: companyId, metadata: { stage: "database" } });
    return { message: "Podjetja trenutno ni mogoče shraniti." };
  }

  redirect(`/companies/${companyId}`);
}

const companyUpdateSchema = companySchema.extend({
  legalNote: z.string().trim().min(3, "Vnesite pravno opombo za račun.").max(500),
  advancePaymentReminderEnabled: z.preprocess((value) => value === "on", z.boolean()),
  vatMonitoringEnabled: z.preprocess((value) => value === "on", z.boolean()),
});

export async function updateCompanyAction(companyId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role } = await requireCompanyAccess(companyId);
  if (!canMutateCompanyData(role)) return { message: "Za urejanje podjetja nimate dovoljenja." };

  const parsed = companyUpdateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { fieldErrors: errors(parsed.error) };
  const logo = formData.get("logo");
  const logoValidationError = validateLogo(logo);
  if (logoValidationError) return { fieldErrors: { logo: [logoValidationError] } };

  let preparedLogo: Awaited<ReturnType<typeof prepareLogo>> | null = null;
  if (logo instanceof File && logo.size > 0) {
    try {
      preparedLogo = await prepareLogo(logo, companyId);
    } catch (error) {
      if (error instanceof Error && error.message === "INVALID_LOGO_SIGNATURE") return { fieldErrors: { logo: ["Vsebina datoteke se ne ujema z vrsto slike."] } };
      await recordSystemError("SYSTEM_COMPANY_UPDATE_ERROR", error, { actorUserId: user.id, companyId, entityType: "Company", entityId: companyId, metadata: { stage: "logo-storage" } });
      return { message: "Logotipa trenutno ni mogoče shraniti." };
    }
  }

  const removeLogo = formData.get("removeLogo") === "on";
  try {
    await db.$transaction(async (transaction) => {
      if (preparedLogo && logo instanceof File) {
        await transaction.document.create({ data: {
          id: preparedLogo.documentId,
          companyId,
          kind: "LOGO",
          storageKey: preparedLogo.storageKey,
          fileName: logo.name.slice(0, 255),
          mimeType: logo.type,
          byteSize: preparedLogo.fileData.byteLength,
          sha256: createHash("sha256").update(preparedLogo.fileData).digest("hex"),
        } });
      }
      await transaction.company.update({
        where: { id: companyId },
        data: {
          ...parsed.data,
          phone: parsed.data.phone ?? null,
          website: parsed.data.website ?? null,
          invoicePlace: parsed.data.invoicePlace ?? null,
          logoDocumentId: preparedLogo?.documentId ?? (removeLogo ? null : undefined),
        },
      });
      await transaction.auditEvent.create({ data: {
        companyId,
        actorUserId: user.id,
        action: "COMPANY_UPDATED",
        entityType: "Company",
        entityId: companyId,
        metadata: { logoReplaced: Boolean(preparedLogo), logoRemoved: !preparedLogo && removeLogo },
      } });
    });
  } catch (error) {
    if (preparedLogo) await unlink(preparedLogo.storedFilePath).catch(() => undefined);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { message: "Podjetje s to davčno ali matično številko že obstaja." };
    }
    console.error("Company update failed", error);
    await recordSystemError("SYSTEM_COMPANY_UPDATE_ERROR", error, { actorUserId: user.id, companyId, entityType: "Company", entityId: companyId, metadata: { stage: "database" } });
    return { message: "Sprememb podjetja trenutno ni mogoče shraniti." };
  }

  revalidatePath("/companies");
  revalidatePath(`/companies/${companyId}`);
  revalidatePath(`/companies/${companyId}/settings`);
  return { success: true, message: "Nastavitve podjetja so shranjene." };
}

function companyUploadDirectory(companyId: string): string {
  const storageRoot = resolve(getServerEnvironment().FILE_STORAGE_PATH);
  const companyDirectory = resolve(storageRoot, companyId);
  const pathFromRoot = relative(storageRoot, companyDirectory);

  if (!pathFromRoot || pathFromRoot.startsWith("..") || pathFromRoot.includes("/../") || pathFromRoot.includes("\\..\\")) {
    throw new Error("INVALID_COMPANY_STORAGE_PATH");
  }

  return companyDirectory;
}

export async function deleteCompanyAction(companyId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const { user, role, company } = await requireCompanyAccess(companyId);
  if (role !== "OWNER") return { message: "Podjetje lahko izbriše samo njegov lastnik." };

  const confirmation = String(formData.get("confirmation") ?? "");
  if (!matchesCompanyDeletionConfirmation(confirmation, company.taxNumber)) {
    return { message: "Vpisana davčna številka se ne ujema. Podjetje ni bilo izbrisano." };
  }

  try {
    await db.$transaction(async (transaction) => {
      const ownedCompany = await transaction.company.findFirst({
        where: { id: companyId, memberships: { some: { userId: user.id, role: "OWNER" } } },
        select: {
          id: true,
          name: true,
          taxNumber: true,
          _count: { select: { clients: true, invoices: true, quotes: true, documents: true } },
        },
      });

      if (!ownedCompany || !matchesCompanyDeletionConfirmation(confirmation, ownedCompany.taxNumber)) {
        throw new Error("COMPANY_DELETE_AUTHORIZATION_CHANGED");
      }

      await transaction.auditEvent.create({
        data: {
          actorUserId: user.id,
          companyId: null,
          action: "COMPANY_DELETED",
          category: "BUSINESS",
          outcome: "SUCCESS",
          severity: "WARNING",
          entityType: "Company",
          entityId: companyId,
          metadata: {
            companyName: ownedCompany.name,
            clientCount: ownedCompany._count.clients,
            invoiceCount: ownedCompany._count.invoices,
            quoteCount: ownedCompany._count.quotes,
            documentCount: ownedCompany._count.documents,
          },
        },
      });

      await transaction.invoice.deleteMany({ where: { companyId } });
      await transaction.quote.deleteMany({ where: { companyId } });
      await transaction.company.delete({ where: { id: companyId } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    console.error("Company deletion failed", error instanceof Error ? error.name : "UnknownError");
    await recordSystemError("SYSTEM_COMPANY_DELETE_ERROR", error, {
      actorUserId: user.id,
      companyId,
      entityType: "Company",
      entityId: companyId,
      metadata: { stage: "database" },
    });
    return { message: "Podjetja trenutno ni mogoče izbrisati. Podatki niso bili spremenjeni." };
  }

  try {
    await rm(companyUploadDirectory(companyId), { recursive: true, force: true });
  } catch (error) {
    console.error("Company file cleanup failed", error instanceof Error ? error.name : "UnknownError");
    await recordSystemError("SYSTEM_COMPANY_DELETE_ERROR", error, {
      actorUserId: user.id,
      entityType: "Company",
      entityId: companyId,
      metadata: { stage: "file-cleanup" },
    });
  }

  revalidatePath("/companies");
  redirect("/companies?deleted=1");
}
