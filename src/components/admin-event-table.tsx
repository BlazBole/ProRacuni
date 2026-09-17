import { auditActionLabel, auditCategoryLabel, auditOutcomeLabel, auditSeverityLabel } from "@/domain/admin/audit";

export type AdminEventRow = {
  id: string;
  action: string;
  category: string;
  outcome: string;
  severity: string;
  entityType: string | null;
  entityId: string | null;
  ipHash: string | null;
  requestId: string | null;
  userAgent: string | null;
  createdAt: Date;
  actor: { displayName: string; email: string } | null;
  company: { name: string } | null;
};

const timestamp = new Intl.DateTimeFormat("sl-SI", { dateStyle: "short", timeStyle: "medium" });

export function AdminEventTable({ events, emptyMessage }: { events: AdminEventRow[]; emptyMessage: string }) {
  if (!events.length) return <div className="admin-empty"><strong>Ni dogodkov</strong><p>{emptyMessage}</p></div>;
  return <div className="admin-event-table-wrap"><table className="admin-event-table"><thead><tr><th>Čas</th><th>Dogodek</th><th>Uporabnik</th><th>Podjetje</th><th>Rezultat</th><th>Izvor</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}>
    <td><time dateTime={event.createdAt.toISOString()}>{timestamp.format(event.createdAt)}</time><small>{auditCategoryLabel(event.category)} · {auditSeverityLabel(event.severity)}</small></td>
    <td><strong>{auditActionLabel(event.action)}</strong><small>{event.entityType ? `${event.entityType}${event.entityId ? ` · ${event.entityId.slice(0, 12)}…` : ""}` : event.action}</small></td>
    <td>{event.actor ? <><strong>{event.actor.displayName}</strong><small>{event.actor.email}</small></> : <span className="admin-muted">Sistem/neznano</span>}</td>
    <td>{event.company?.name ?? <span className="admin-muted">—</span>}</td>
    <td><span className={`admin-event-badge ${event.outcome.toLowerCase()}`}>{auditOutcomeLabel(event.outcome)}</span></td>
    <td><small>{event.requestId ? `Zahteva ${event.requestId.slice(0, 8)}…` : "Brez ID zahteve"}</small><small>{event.ipHash ? `IP odtis ${event.ipHash.slice(0, 10)}…` : "Brez IP odtisa"}</small></td>
  </tr>)}</tbody></table></div>;
}
