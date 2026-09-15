import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { MfaForm } from "@/components/auth/mfa-form";
import { getCurrentUser } from "@/server/auth/session";
import { getPendingMfaChallenge, maskEmail } from "@/server/auth/mfa";

export const metadata = { title: "Varnostna potrditev" };

export default async function VerifyMfaPage({ searchParams }: PageProps<"/verify-mfa">) {
  if (await getCurrentUser()) redirect("/companies");
  const challenge = await getPendingMfaChallenge();
  if (!challenge) redirect("/login");
  const query = await searchParams;

  return (
    <main className="mfa-page">
      <div className="auth-theme"><ThemeToggle /></div>
      <MfaForm emailHint={maskEmail(challenge.user.email)} expiresAt={challenge.expiresAt.toISOString()} resent={query.resent === "1"} queryError={typeof query.error === "string" ? query.error : undefined} />
    </main>
  );
}
