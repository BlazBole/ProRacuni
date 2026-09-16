import { CalendarDays, CheckCircle2, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ProfileForm } from "@/components/profile-form";
import { ChangePasswordRequestForm } from "@/components/change-password-request-form";
import { db } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Moj profil" };

export default async function ProfilePage() {
  const current = await requireUser();
  const user = await db.user.findUniqueOrThrow({
    where: { id: current.id },
    select: { displayName: true, email: true, emailVerifiedAt: true, createdAt: true, _count: { select: { memberships: true } } },
  });
  return (
    <AppShell user={current}>
      <section className="page-heading"><div><span className="eyebrow">Računovodski račun</span><h1>Moj profil</h1><p>Osebni podatki, dostop in varnost vašega računa.</p></div></section>
      <section className="profile-summary-grid">
        <article className="stat-card"><div className="stat-icon violet"><UserRound size={20} /></div><span>Uporabniški račun</span><strong>{user.displayName}</strong><small>{user.email}</small></article>
        <article className="stat-card"><div className="stat-icon green"><ShieldCheck size={20} /></div><span>E-pošta</span><strong>{user.emailVerifiedAt ? "Potrjena" : "Ni potrjena"}</strong><small>{user.emailVerifiedAt ? <><CheckCircle2 size={13} /> Varna prijava z MFA</> : "Potrebna je potrditev"}</small></article>
        <article className="stat-card"><div className="stat-icon blue"><CalendarDays size={20} /></div><span>Član od</span><strong>{formatDate(user.createdAt)}</strong><small>{user._count.memberships} podjetij v upravljanju</small></article>
      </section>
      <section className="profile-panels">
        <article className="panel"><div className="panel-heading"><div><h2>Podatki profila</h2><p>Ime je prikazano v aplikaciji in revizijski sledi.</p></div></div><ProfileForm displayName={user.displayName} email={user.email} /></article>
        <article className="panel"><div className="panel-heading"><div><h2><KeyRound size={19} /> Sprememba gesla</h2><p>Zaščitena s trenutnim geslom in enkratno e-poštno kodo.</p></div></div><ChangePasswordRequestForm /></article>
      </section>
    </AppShell>
  );
}
