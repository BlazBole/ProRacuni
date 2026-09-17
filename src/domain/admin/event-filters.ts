import { z } from "zod";

const filterSchema = z.object({
  category: z.enum(["BUSINESS", "SECURITY", "ADMIN", "SYSTEM"]).optional(),
  outcome: z.enum(["SUCCESS", "FAILURE", "DENIED"]).optional(),
  severity: z.enum(["INFO", "WARNING", "ERROR", "CRITICAL"]).optional(),
  query: z.string().trim().max(100).optional(),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

type SearchValue = string | string[] | undefined;

function first(value: SearchValue) {
  return Array.isArray(value) ? value[0] : value;
}

export function parseAdminEventFilters(values: Record<string, SearchValue>, fixedCategory?: "BUSINESS" | "SECURITY" | "ADMIN" | "SYSTEM") {
  const parsed = filterSchema.safeParse({
    category: (fixedCategory ?? first(values.category)) || undefined,
    outcome: first(values.outcome) || undefined,
    severity: first(values.severity) || undefined,
    query: first(values.query) || undefined,
    days: first(values.days) || 30,
  });
  return parsed.success ? parsed.data : { category: fixedCategory, days: 30 };
}
