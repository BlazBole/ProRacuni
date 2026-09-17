import { access, statfs } from "node:fs/promises";
import { Activity, Building2, Database, HardDrive, MailCheck, ShieldAlert, Users } from "lucide-react";
import packageJson from "../../../package.json";
import { db } from "@/server/db/client";
import { getServerEnvironment } from "@/server/env";
import { recordAuditEvent } from "@/server/audit/service";
import { requirePlatformAdmin } from "@/server/auth/session";

export const dynamic = "force-dynamic";

async function storageHealth() {
  try {
    const path = getServerEnvironment().FILE_STORAGE_PATH;
    await access(path);
    const stats = await statfs(path);
    return { status: "Dosegljivo", detail: `${((stats.bavail * stats.bsize) / 1024 / 1024 / 1024).toFixed(1)} GB prostega` };
  } catch {
    return { status: "Ni dosegljivo", detail: "Preverite FILE_STORAGE_PATH" };
  }
}

export default async function AdminOverviewPage() {
  const user = await requirePlatformAdmin();
  const now = new Date();
  const since = new Date(now);
  since.setHours(since.getHours() - 24);
  const [users, companies, activeSessions, securityWarnings, systemErrors, latestMigration, storage] = await Promise.all([
    db.user.count({ where: { status: "ACTIVE" } }),
    db.company.count(),
    db.session.count({ where: { status: "ACTIVE", expiresAt: { gt: now }, idleExpiresAt: { gt: now } } }),
    db.auditEvent.count({ where: { category: "SECURITY", createdAt: { gte: since }, outcome: { in: ["FAILURE", "DENIED"] } } }),
    db.auditEvent.count({ where: { category: "SYSTEM", createdAt: { gte: since }, severity: { in: ["ERROR", "CRITICAL"] } } }),
    db.$queryRaw<Array<{ migration_name: string; finished_at: Date | null }>>`SELECT migration_name, finished_at FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 1`,
    storageHealth(),
  ]);
  const environment = getServerEnvironment();
  await recordAuditEvent({ action: "ADMIN_OVERVIEW_VIEWED", category: "ADMIN", actorUserId: user.id });

  return <>
    <section className="admin-heading"><div><span>Sistemski pregled</span><h1>Zdravje aplikacije</h1><p>Operativni in varnostni pregled brez dostopa do vsebine računov.</p></div><span className="admin-version">Različica {packageJson.version}</span></section>
    <section className="admin-metrics">
      <article><span className="green"><Users size={20} /></span><div><strong>{users}</strong><small>aktivnih uporabnikov</small></div></article>
      <article><span className="blue"><Building2 size={20} /></span><div><strong>{companies}</strong><small>podjetij</small></div></article>
      <article><span className="violet"><Activity size={20} /></span><div><strong>{activeSessions}</strong><small>aktivnih sej</small></div></article>
      <article><span className={securityWarnings ? "amber" : "green"}><ShieldAlert size={20} /></span><div><strong>{securityWarnings}</strong><small>varnostnih opozoril v 24 h</small></div></article>
    </section>
    <section className="admin-status-grid">
      <article className="panel"><div className="admin-status-title"><Database size={19} /><h2>Podatkovna baza</h2><span className="status green">Deluje</span></div><p>Zadnja uspešna migracija</p><strong>{latestMigration[0]?.migration_name ?? "Ni podatka"}</strong><small>{latestMigration[0]?.finished_at ? latestMigration[0].finished_at.toLocaleString("sl-SI") : "Migracija še ni zabeležena."}</small></article>
      <article className="panel"><div className="admin-status-title"><HardDrive size={19} /><h2>Datoteke</h2><span className={`status ${storage.status === "Dosegljivo" ? "green" : "red"}`}>{storage.status}</span></div><p>Prostor za logotipe in dokumente</p><strong>{storage.detail}</strong><small>Vsebina datotek v administraciji ni dostopna.</small></article>
      <article className="panel"><div className="admin-status-title"><MailCheck size={19} /><h2>E-pošta</h2><span className="status green">Nastavljeno</span></div><p>SMTP povezava</p><strong>{environment.SMTP_HOST}:{environment.SMTP_PORT}</strong><small>Geslo in druge skrivnosti niso prikazane.</small></article>
      <article className="panel"><div className="admin-status-title"><ShieldAlert size={19} /><h2>Sistemske napake</h2><span className={`status ${systemErrors ? "red" : "green"}`}>{systemErrors ? "Preverite" : "Brez napak"}</span></div><p>Zadnjih 24 ur</p><strong>{systemErrors} zabeleženih napak</strong><small>Podrobnosti so v varnem povzetku sistemskih dogodkov.</small></article>
    </section>
    <section className="admin-privacy-note"><ShieldAlert size={20} /><div><strong>Načelo najmanjšega dostopa</strong><p>Administracija prikazuje samo sistemske metapodatke. Ne omogoča odpiranja računov, ponudb, PDF-jev ali dokumentov podjetij.</p></div></section>
  </>;
}
