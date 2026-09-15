import { AppShell } from "@/components/app-shell";
import { requireCompanyAccess } from "@/server/auth/session";

export default async function CompanyLayout({ children, params }: LayoutProps<"/companies/[companyId]">) {
  const { companyId } = await params;
  const { user, company } = await requireCompanyAccess(companyId);
  return <AppShell user={user} company={company}>{children}</AppShell>;
}
