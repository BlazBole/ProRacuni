import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getPendingPasswordReset } from "@/server/auth/password-reset";

export const metadata = { title: "Novo geslo" };

export default async function ResetPasswordPage() {
  const reset = await getPendingPasswordReset();
  if (reset?.purpose === "CHANGE_PASSWORD") redirect("/profile/change-password");
  return <main className="mfa-page"><div className="auth-theme"><ThemeToggle /></div><ResetPasswordForm profileFlow={false} /></main>;
}
