import { AdminEventFilters } from "@/components/admin-event-filters";
import { AdminEventTable } from "@/components/admin-event-table";
import { getAdminEvents, parseAdminEventFilters } from "@/server/admin/events";
import { recordAuditEvent } from "@/server/audit/service";
import { requirePlatformAdmin } from "@/server/auth/session";

export default async function AdminErrorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePlatformAdmin();
  const filters = parseAdminEventFilters(await searchParams, "SYSTEM");
  const events = await getAdminEvents(filters);
  await recordAuditEvent({ action: "ADMIN_ERRORS_VIEWED", category: "ADMIN", actorUserId: user.id, metadata: { days: filters.days, resultCount: events.length } });
  return <><section className="admin-heading"><div><span>Diagnostika</span><h1>Sistemske napake</h1><p>Varni povzetki napak brez stack tracev, skrivnosti in vsebine zahtev.</p></div></section><section className="panel admin-log-panel"><AdminEventFilters values={{ ...filters, days: String(filters.days) }} showCategory={false} /><div className="admin-log-summary">Za popoln tehnični izpis uporabite <code>docker compose logs app</code> neposredno na strežniku.</div><AdminEventTable events={events} emptyMessage="V izbranem obdobju ni zabeleženih sistemskih napak." /></section></>;
}
