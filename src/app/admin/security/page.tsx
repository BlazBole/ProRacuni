import { AdminEventFilters } from "@/components/admin-event-filters";
import { AdminEventTable } from "@/components/admin-event-table";
import { getAdminEvents, parseAdminEventFilters } from "@/server/admin/events";
import { recordAuditEvent } from "@/server/audit/service";
import { requirePlatformAdmin } from "@/server/auth/session";

export default async function AdminSecurityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePlatformAdmin();
  const filters = parseAdminEventFilters(await searchParams, "SECURITY");
  const events = await getAdminEvents(filters);
  await recordAuditEvent({ action: "ADMIN_SECURITY_VIEWED", category: "ADMIN", actorUserId: user.id, metadata: { days: filters.days, resultCount: events.length } });
  return <><section className="admin-heading"><div><span>Varnost</span><h1>Varnostni dogodki</h1><p>Prijave, MFA, spremembe gesel in zavrnjeni dostopi.</p></div></section><section className="panel admin-log-panel"><AdminEventFilters values={{ ...filters, days: String(filters.days) }} showCategory={false} /><div className="admin-log-summary">IP-naslov je prikazan samo kot nepovraten odtis; žetoni, kode in gesla se ne zapisujejo.</div><AdminEventTable events={events} emptyMessage="V izbranem obdobju ni varnostnih dogodkov." /></section></>;
}
