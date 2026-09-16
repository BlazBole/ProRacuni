import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getPendingPasswordReset } from "@/server/auth/password-reset";
import { requireUser } from "@/server/auth/session";

export const metadata = { title: "Sprememba gesla" };

export default async function ChangePasswordPage() {
  await requireUser();
  const reset = await getPendingPasswordReset();
  if (!reset || reset.purpose !== "CHANGE_PASSWORD") redirect("/profile");
  return <main className="mfa-page"><div className="auth-theme"><ThemeToggle /></div><ResetPasswordForm profileFlow /></main>;
}
