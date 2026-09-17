import { AdminShell } from "@/components/admin-shell";
import { requirePlatformAdmin } from "@/server/auth/session";
import type { ReactNode } from "react";

export const metadata = { title: "Administracija" };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requirePlatformAdmin();
  return <AdminShell user={user}>{children}</AdminShell>;
}
