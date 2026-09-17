import { AdminEventFilters } from "@/components/admin-event-filters";
import { AdminEventTable } from "@/components/admin-event-table";
import { getAdminEvents, parseAdminEventFilters } from "@/server/admin/events";
import { recordAuditEvent } from "@/server/audit/service";
import { requirePlatformAdmin } from "@/server/auth/session";

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePlatformAdmin();
  const filters = parseAdminEventFilters(await searchParams);
  const events = await getAdminEvents(filters);
  await recordAuditEvent({ action: "ADMIN_AUDIT_VIEWED", category: "ADMIN", actorUserId: user.id, metadata: { days: filters.days, resultCount: events.length } });
  return <><section className="admin-heading"><div><span>Revizijska sled</span><h1>Pomembna dejanja</h1><p>Kdo je izvedel dejanje, nad katerim podjetjem in s kakšnim rezultatom.</p></div></section><section className="panel admin-log-panel"><AdminEventFilters values={{ ...filters, days: String(filters.days) }} /><div className="admin-log-summary">Prikazanih je največ 200 najnovejših dogodkov iz izbranega obdobja.</div><AdminEventTable events={events} emptyMessage="Za izbrane filtre ni revizijskih dogodkov." /></section></>;
}
