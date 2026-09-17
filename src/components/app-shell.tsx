import { AppShellClient } from "@/components/app-shell-client";
import { getNotificationInbox } from "@/server/notifications/service";

export async function AppShell({ children, user, company }: {
  children: React.ReactNode;
  user: { id: string; displayName: string; email: string; platformRole?: "USER" | "PLATFORM_ADMIN" };
  company?: { id: string; name: string };
}) {
  const inbox = await getNotificationInbox(user.id, 8);
  return <AppShellClient user={user} company={company} notificationInbox={inbox}>{children}</AppShellClient>;
}
