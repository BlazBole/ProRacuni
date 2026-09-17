import "server-only";
import { z } from "zod";
import { db } from "@/server/db/client";

const filterSchema = z.object({
  category: z.enum(["BUSINESS", "SECURITY", "ADMIN", "SYSTEM"]).optional(),
  outcome: z.enum(["SUCCESS", "FAILURE", "DENIED"]).optional(),
  severity: z.enum(["INFO", "WARNING", "ERROR", "CRITICAL"]).optional(),
  query: z.string().trim().max(100).optional(),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function parseAdminEventFilters(values: Record<string, string | string[] | undefined>, fixedCategory?: "BUSINESS" | "SECURITY" | "ADMIN" | "SYSTEM") {
  const parsed = filterSchema.safeParse({
    category: (fixedCategory ?? first(values.category)) || undefined,
    outcome: first(values.outcome) || undefined,
    severity: first(values.severity) || undefined,
    query: first(values.query) || undefined,
    days: first(values.days) || 30,
  });
  return parsed.success ? parsed.data : { category: fixedCategory, days: 30 };
}

export async function getAdminEvents(filters: ReturnType<typeof parseAdminEventFilters>) {
  const since = new Date(Date.now() - filters.days * 24 * 60 * 60 * 1000);
  return db.auditEvent.findMany({
    where: {
      createdAt: { gte: since },
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.outcome ? { outcome: filters.outcome } : {}),
      ...(filters.severity ? { severity: filters.severity } : {}),
      ...(filters.query ? { OR: [
        { action: { contains: filters.query, mode: "insensitive" } },
        { actor: { is: { displayName: { contains: filters.query, mode: "insensitive" } } } },
        { actor: { is: { email: { contains: filters.query, mode: "insensitive" } } } },
        { company: { is: { name: { contains: filters.query, mode: "insensitive" } } } },
      ] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true, action: true, category: true, outcome: true, severity: true,
      entityType: true, entityId: true, ipHash: true, requestId: true, userAgent: true, createdAt: true,
      actor: { select: { displayName: true, email: true } },
      company: { select: { name: true } },
    },
  });
}
