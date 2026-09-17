import "server-only";
import { db } from "@/server/db/client";
import { parseAdminEventFilters } from "@/domain/admin/event-filters";

export { parseAdminEventFilters } from "@/domain/admin/event-filters";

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
