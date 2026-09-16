"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Bell, Building2, ChevronDown, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Plus, Settings, UserRound, Users, X } from "lucide-react";
import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/app/auth-actions";

export function AppShell({ children, user, company }: {
  children: React.ReactNode;
  user: { displayName: string; email: string };
  company?: { id: string; name: string };
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const base = company ? `/companies/${company.id}` : "/companies";
  const navigation = company ? [
    { href: base, label: "Pregled", icon: LayoutDashboard, exact: true },
    { href: `${base}/invoices`, label: "Računi", icon: FileText },
    { href: `${base}/quotes`, label: "Ponudbe", icon: ClipboardList },
    { href: `${base}/clients`, label: "Stranke", icon: Users },
    { href: `${base}/analytics`, label: "Statistika", icon: BarChart3 },
  ] : [
    { href: "/companies", label: "Moja podjetja", icon: Building2, exact: true },
    { href: "/profile", label: "Moj profil", icon: UserRound, exact: true },
  ];
  const initials = user.displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const companyInitials = company?.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className="app-frame">
      <aside className={mobileOpen ? "sidebar is-open" : "sidebar"}>
        <div className="brand-row">
          <Link className="brand" href="/" onClick={() => setMobileOpen(false)}>
            <span className="brand-mark">PR</span>
            <span><strong>ProRačuni</strong><small>Računi brez zapletov</small></span>
          </Link>
          <button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Zapri meni"><X size={20} /></button>
        </div>

        <Link className="company-switcher" href="/companies" onClick={() => setMobileOpen(false)}>
          <span className="company-avatar">{companyInitials || "MP"}</span>
          <span className="company-switcher-copy"><small>{company ? "Izbrano podjetje" : "Delovni prostor"}</small><strong>{company?.name || "Moja podjetja"}</strong></span>
          <ChevronDown size={16} />
        </Link>

        <nav className="side-nav" aria-label="Glavna navigacija">
          {navigation.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link key={item.href} className={active ? "nav-link active" : "nav-link"} href={item.href} onClick={() => setMobileOpen(false)}>
                <Icon size={19} />{item.label}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />
        {company && <Link className="nav-link" href={`${base}/settings`} onClick={() => setMobileOpen(false)}><Settings size={19} />Nastavitve podjetja</Link>}
        {company && <Link className="nav-link" href="/profile" onClick={() => setMobileOpen(false)}><UserRound size={19} />Moj profil</Link>}
        <div className="user-card"><Link className="user-profile-link" href="/profile" onClick={() => setMobileOpen(false)}><span className="user-avatar">{initials}</span><span><strong>{user.displayName}</strong><small>{user.email}</small></span></Link><form action={logoutAction}><button className="logout-button" type="submit" title="Odjava" aria-label="Odjava"><LogOut size={16} /></button></form></div>
      </aside>

      {mobileOpen && <button className="backdrop" aria-label="Zapri meni" onClick={() => setMobileOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Odpri meni"><Menu size={21} /></button>
          <div className="topbar-spacer" />
          {company && <Link className="new-invoice-button" href={`${base}/invoices/new`}><Plus size={17} /><span>Nov račun</span></Link>}
          <ThemeToggle />
          <button className="icon-button notification-button" type="button" aria-label="Obvestila"><Bell size={18} /><span /></button>
        </header>
        <div className="page-container">{children}</div>
      </main>
    </div>
  );
}
