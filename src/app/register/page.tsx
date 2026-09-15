import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { RegisterForm } from "@/components/auth/register-form";
import { getCurrentUser } from "@/server/auth/session";

export const metadata = { title: "Registracija" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/companies");

  return (
    <main className="auth-page">
      <div className="auth-theme"><ThemeToggle /></div>
      <section className="auth-aside">
        <div className="brand auth-brand"><span className="brand-mark">PR</span><span><strong>ProRačuni</strong><small>Računi brez zapletov</small></span></div>
        <div><span className="eyebrow">Za računovodje</span><h1>Vsa podjetja v enem varnem delovnem prostoru.</h1><p>Ustvarite račun, nato dodajte podjetja, ki jih vodite.</p></div>
        <ul><li><CheckCircle2 size={18} />Obvezna e-poštna MFA potrditev</li><li><CheckCircle2 size={18} />Varna podatkovna seja brez tokenov v localStorage</li><li><CheckCircle2 size={18} />Responsive slovenski uporabniški vmesnik</li></ul>
      </section>
      <section className="auth-form-wrap"><RegisterForm /></section>
    </main>
  );
}
