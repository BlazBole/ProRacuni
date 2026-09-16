import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getCurrentUser } from "@/server/auth/session";

export const metadata = { title: "Pozabljeno geslo" };

export default async function ForgotPasswordPage() {
  if (await getCurrentUser()) redirect("/profile");
  return (
    <main className="auth-page">
      <div className="auth-theme"><ThemeToggle /></div>
      <section className="auth-aside">
        <div className="brand auth-brand"><span className="brand-mark">PR</span><span><strong>ProRačuni</strong><small>Varna obnovitev dostopa</small></span></div>
        <div><span className="eyebrow">Zaščiten račun</span><h1>Ponovno pridobite dostop brez podpore.</h1><p>Nova gesla nikoli ne pošiljamo po e-pošti. Prejeli boste samo kratkotrajno enkratno kodo.</p></div>
        <ul><li><CheckCircle2 size={18} />Koda velja 10 minut</li><li><CheckCircle2 size={18} />Največ pet poskusov</li><li><CheckCircle2 size={18} />Po spremembi se prekličejo vse stare seje</li></ul>
      </section>
      <section className="auth-form-wrap"><ForgotPasswordForm /></section>
    </main>
  );
}
