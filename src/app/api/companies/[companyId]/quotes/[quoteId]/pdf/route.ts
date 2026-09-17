import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { isQuoteExpired } from "@/domain/quotes/quote-status";
import { db } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { getServerEnvironment } from "@/server/env";
import { renderQuotePdf } from "@/server/invoices/pdf";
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

type QuotePdfRouteContext = { params: Promise<{ companyId: string; quoteId: string }> };

export async function GET(request: Request, { params }: QuotePdfRouteContext) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { companyId, quoteId } = await params;
  if (!z.string().uuid().safeParse(companyId).success || !z.string().uuid().safeParse(quoteId).success) return new Response("Not found", { status: 404 });

  const quote = await db.quote.findFirst({
    where: { id: quoteId, companyId, company: { memberships: { some: { userId: user.id } } } },
    include: { lines: { orderBy: { sortOrder: "asc" } }, company: true },
  });
  if (!quote) return new Response("Not found", { status: 404 });

  const issuerSnapshot = jsonObject(quote.issuerSnapshot);
  const clientSnapshot = jsonObject(quote.clientSnapshot);
  const issuer = {
    name: stringValue(issuerSnapshot, "name", quote.company.name),
    taxNumber: nullableString(issuerSnapshot, "taxNumber", quote.company.taxNumber),
    registrationNumber: nullableString(issuerSnapshot, "registrationNumber", quote.company.registrationNumber),
    iban: stringValue(issuerSnapshot, "iban", quote.company.iban),
    addressLine1: nullableString(issuerSnapshot, "addressLine1", quote.company.addressLine1),
    postalCode: nullableString(issuerSnapshot, "postalCode", quote.company.postalCode),
    city: nullableString(issuerSnapshot, "city", quote.company.city),
    email: nullableString(issuerSnapshot, "email", quote.company.email),
    phone: nullableString(issuerSnapshot, "phone", quote.company.phone),
    legalNote: stringValue(issuerSnapshot, "legalNote", quote.company.legalNote),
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
  const logoDocumentId = nullableString(issuerSnapshot, "logoDocumentId", quote.company.logoDocumentId);
  const logoDocument = logoDocumentId ? await db.document.findFirst({ where: { id: logoDocumentId, companyId, kind: "LOGO" }, select: { storageKey: true, mimeType: true } }) : null;
  const logo = await readLogo(logoDocument?.storageKey, logoDocument?.mimeType);

  try {
    const pdf = await renderQuotePdf({
      quote: {
        number: quote.number,
        status: isQuoteExpired(quote.status, quote.validUntil) ? "EXPIRED" : quote.status,
        place: quote.place,
        issueDate: quote.issueDate,
        validUntil: quote.validUntil,
        workLocationName: quote.workLocationName,
        workLocationAddress: quote.workLocationAddress,
        notes: quote.notes,
        terms: quote.terms,
        currency: quote.currency,
        subtotal: Number(quote.subtotal),
        taxTotal: Number(quote.taxTotal),
        total: Number(quote.total),
      },
      issuer,
      client,
      lines: quote.lines.map((line) => ({ sortOrder: line.sortOrder, type: line.type, description: line.description, notes: line.notes, quantity: Number(line.quantity), unit: line.unit, unitPrice: Number(line.unitPrice), lineTotal: Number(line.lineTotal) })),
      logo,
    });
    const download = new URL(request.url).searchParams.get("download") === "1";
    const safeNumber = quote.number.replace(/[^a-zA-Z0-9_-]/g, "-");
    return new Response(new Uint8Array(pdf), { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="predracun-${safeNumber}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    console.error("Quote PDF generation failed", error);
    await recordSystemError("SYSTEM_QUOTE_PDF_ERROR", error, { actorUserId: user.id, companyId, entityType: "Quote", entityId: quoteId });
    return new Response("PDF generation failed", { status: 500 });
  }
}
