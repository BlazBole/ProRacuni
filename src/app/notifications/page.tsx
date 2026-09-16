import Link from "next/link";
import { Bell, Check, CheckCircle2, CircleAlert, Info, Landmark } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/server/auth/session";
import { getNotificationInbox } from "@/server/notifications/service";
import { formatDate } from "@/lib/format";
import { markAllNotificationsReadAction, markNotificationReadAction, resolveAdvanceNotificationAction } from "./actions";

export const metadata = { title: "Obvestila" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const inbox = await getNotificationInbox(user.id, 100);
  const active = inbox.notifications.filter((notification) => !notification.resolvedAt);
  const resolved = inbox.notifications.filter((notification) => notification.resolvedAt);

  return <AppShell user={user}>
    <section className="page-heading"><div><span className="eyebrow">Računovodski opomniki</span><h1>Obvestila</h1><p>Roki za akontacijo in ocena približevanja podjetij ključnim DDV mejam.</p></div>{inbox.unreadCount > 0 && <form action={markAllNotificationsReadAction}><button className="secondary-button" type="submit"><Check size={17} />Označi vse kot prebrano</button></form>}</section>
    <div className="notification-legal-note"><Info size={18} /><p>DDV promet je informativna ocena iz izdanih računov v aplikaciji. Pred ukrepanjem preverite davčno obravnavo prometa in uradne evidence.</p></div>
    <section className="notification-page-section">
      <div className="panel-heading"><div><h2>Aktivna obvestila</h2><p>{active.length ? `${active.length} odprtih opravil in opozoril` : "Trenutno ni odprtih opozoril."}</p></div></div>
      {active.length ? <div className="notification-list">{active.map((notification) => { const advance = notification.type === "ADVANCE_PAYMENT_FIRST" || notification.type === "ADVANCE_PAYMENT_FINAL"; const Icon = advance ? Landmark : notification.severity === "CRITICAL" ? CircleAlert : Bell; return <article className={`notification-card ${notification.severity.toLowerCase()} ${notification.readAt ? "is-read" : "is-unread"}`} key={notification.id}><span className="notification-card-icon"><Icon size={20} /></span><div className="notification-card-copy"><div className="notification-card-meta"><span>{notification.company.name}</span><time>{formatDate(new Date(notification.occurredAt))}</time>{!notification.readAt && <em>Novo</em>}</div><h3>{notification.title}</h3><p>{notification.message}</p><div className="notification-card-actions">{notification.href && <Link className="secondary-button compact" href={notification.href}>Odpri podjetje</Link>}{!notification.readAt && <form action={markNotificationReadAction.bind(null, notification.id)}><button className="text-button" type="submit">Označi kot prebrano</button></form>}{advance && <form action={resolveAdvanceNotificationAction.bind(null, notification.id)}><button className="primary-button compact" type="submit"><CheckCircle2 size={16} />Akontacija je opravljena</button></form>}</div></div></article>; })}</div> : <article className="panel empty-state notification-page-empty"><CheckCircle2 size={28} /><h2>Vse je urejeno</h2><p>Nova opozorila se bodo samodejno prikazala v zvončku.</p></article>}
    </section>
    {resolved.length > 0 && <section className="notification-page-section resolved"><div className="panel-heading"><div><h2>Zaključeno</h2><p>Zaključeni opomniki za akontacijo.</p></div></div><div className="notification-list compact-list">{resolved.map((notification) => <article className="notification-card is-resolved" key={notification.id}><span className="notification-card-icon"><CheckCircle2 size={19} /></span><div className="notification-card-copy"><div className="notification-card-meta"><span>{notification.company.name}</span><time>{formatDate(new Date(notification.occurredAt))}</time></div><h3>{notification.title}</h3><p>{notification.message}</p></div></article>)}</div></section>}
  </AppShell>;
}
