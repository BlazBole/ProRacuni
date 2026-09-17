import Link from "next/link";
import { Activity, ArrowLeft, FileClock, LogOut, ShieldCheck, TriangleAlert } from "lucide-react";
import { logoutAction } from "@/app/auth-actions";
import { ThemeToggle } from "@/components/theme-toggle";

export function AdminShell({ children, user }: { children: React.ReactNode; user: { displayName: string; email: string } }) {
  return <div className="admin-frame">
    <aside className="admin-sidebar">
      <Link className="admin-brand" href="/admin"><span><ShieldCheck size={22} /></span><div><strong>ProRačuni</strong><small>Administracija sistema</small></div></Link>
      <nav aria-label="Administratorska navigacija">
        <Link href="/admin"><Activity size={18} />Pregled sistema</Link>
        <Link href="/admin/security"><ShieldCheck size={18} />Varnostni dogodki</Link>
        <Link href="/admin/audit"><FileClock size={18} />Revizijska sled</Link>
        <Link href="/admin/errors"><TriangleAlert size={18} />Sistemske napake</Link>
      </nav>
      <div className="admin-sidebar-spacer" />
      <Link className="admin-back-link" href="/companies"><ArrowLeft size={17} />Nazaj v aplikacijo</Link>
      <div className="admin-user"><span>{user.displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><div><strong>{user.displayName}</strong><small>{user.email}</small></div><form action={logoutAction}><button type="submit" aria-label="Odjava"><LogOut size={16} /></button></form></div>
    </aside>
    <main className="admin-main"><header className="admin-topbar"><div><ShieldCheck size={17} /><span>Zaščiten administratorski prostor</span></div><ThemeToggle /></header><div className="admin-content">{children}</div></main>
  </div>;
}
