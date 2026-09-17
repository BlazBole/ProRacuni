import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { getServerEnvironment } from "@/server/env";
import { renderInvoicePdf } from "@/server/invoices/pdf";
import { recordSystemError } from "@/server/audit/service";

export const runtime = "nodejs";

function jsonObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(object: Record<string, unknown>, key: string, fallback = "") {
  return typeof object[key] === "string" ? object[key] as string : fallback;
}

function nullableString(object: Record<string, unknown>, key: string, fallback: string | null = null) {
  return typeof object[key] === "string" ? object[key] as string : fallback;
}

async function readLogo(storageKey: string | undefined, mimeType: string | undefined) {
  if (!storageKey || !mimeType) return null;
  const root = resolve(getServerEnvironment().FILE_STORAGE_PATH);
  const path = resolve(root, storageKey);
  if (!path.startsWith(`${root}${sep}`)) return null;
  try {
    const data = await readFile(path);
    return mimeType === "image/webp" ? await sharp(data).png().toBuffer() : data;
  } catch {
    return null;
  }
}

export async function GET(request: Request, { params }: RouteContext<"/api/companies/[companyId]/invoices/[invoiceId]/pdf">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { companyId, invoiceId } = await params;
  if (!z.string().uuid().safeParse(companyId).success || !z.string().uuid().safeParse(invoiceId).success) return new Response("Not found", { status: 404 });

  const invoice = await db.invoice.findFirst({
    where: { id: invoiceId, companyId, company: { memberships: { some: { userId: user.id } } } },
    include: {
      lines: { orderBy: { sortOrder: "asc" } },
      company: true,
    },
  });
  if (!invoice) return new Response("Not found", { status: 404 });
  if (invoice.isLegacyReadOnly) return new Response("PDF za arhivski račun ni na voljo.", { status: 409 });

  const issuerSnapshot = jsonObject(invoice.issuerSnapshot);
  const clientSnapshot = jsonObject(invoice.clientSnapshot);
  const draft = invoice.status === "DRAFT";
  const issuer = {
    name: draft ? invoice.company.name : stringValue(issuerSnapshot, "name", invoice.company.name),
    taxNumber: draft ? invoice.company.taxNumber : nullableString(issuerSnapshot, "taxNumber", invoice.company.taxNumber),
    registrationNumber: draft ? invoice.company.registrationNumber : nullableString(issuerSnapshot, "registrationNumber", invoice.company.registrationNumber),
    iban: draft ? invoice.company.iban : stringValue(issuerSnapshot, "iban", invoice.company.iban),
    addressLine1: draft ? invoice.company.addressLine1 : nullableString(issuerSnapshot, "addressLine1", invoice.company.addressLine1),
    postalCode: draft ? invoice.company.postalCode : nullableString(issuerSnapshot, "postalCode", invoice.company.postalCode),
    city: draft ? invoice.company.city : nullableString(issuerSnapshot, "city", invoice.company.city),
    email: draft ? invoice.company.email : nullableString(issuerSnapshot, "email", invoice.company.email),
    phone: draft ? invoice.company.phone : nullableString(issuerSnapshot, "phone", invoice.company.phone),
    legalNote: draft ? invoice.company.legalNote : stringValue(issuerSnapshot, "legalNote", invoice.company.legalNote),
  };
  const client = {
    name: stringValue(clientSnapshot, "displayName", "Prejemnik"),
    taxNumber: nullableString(clientSnapshot, "taxNumber"),
    registrationNumber: nullableString(clientSnapshot, "registrationNumber"),
    addressLine1: nullableString(clientSnapshot, "addressLine1"),
    postalCode: nullableString(clientSnapshot, "postalCode"),
    city: nullableString(clientSnapshot, "city"),
    email: nullableString(clientSnapshot, "email"),
  };
  const snapshotLogoId = nullableString(issuerSnapshot, "logoDocumentId", invoice.company.logoDocumentId);
  const logoDocumentId = draft ? invoice.company.logoDocumentId : snapshotLogoId;
  const logoDocument = logoDocumentId ? await db.document.findFirst({ where: { id: logoDocumentId, companyId, kind: "LOGO" }, select: { storageKey: true, mimeType: true } }) : null;
  const logo = await readLogo(logoDocument?.storageKey, logoDocument?.mimeType);

  try {
    const pdf = await renderInvoicePdf({
      invoice: {
        number: invoice.number,
        status: invoice.status,
        place: invoice.place,
        issueDate: invoice.issueDate,
        serviceDate: invoice.serviceDate,
        dueDate: invoice.dueDate,
        workLocationName: invoice.workLocationName,
        workLocationAddress: invoice.workLocationAddress,
        notes: invoice.notes,
        currency: invoice.currency,
        subtotal: Number(invoice.subtotal),
        taxTotal: Number(invoice.taxTotal),
        total: Number(invoice.total),
        paidAmount: Number(invoice.paidAmount),
      },
      issuer,
      client,
      lines: invoice.lines.map((line) => ({
        sortOrder: line.sortOrder,
        type: line.type,
        description: line.description,
        notes: line.notes,
        quantity: Number(line.quantity),
        unit: line.unit,
        unitPrice: Number(line.unitPrice),
        lineTotal: Number(line.lineTotal),
      })),
      logo,
    });
    const download = new URL(request.url).searchParams.get("download") === "1";
    const safeNumber = (invoice.number ?? `osnutek-${invoice.id.slice(0, 8)}`).replace(/[^a-zA-Z0-9_-]/g, "-");
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="racun-${safeNumber}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Invoice PDF generation failed", error);
    await recordSystemError("SYSTEM_INVOICE_PDF_ERROR", error, { actorUserId: user.id, companyId, entityType: "Invoice", entityId: invoiceId });
    return new Response("PDF generation failed", { status: 500 });
  }
}
