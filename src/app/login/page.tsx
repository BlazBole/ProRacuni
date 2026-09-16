import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/server/auth/session";

export const metadata = { title: "Prijava" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/companies");
  const query = await searchParams;

  return (
    <main className="auth-page">
      <div className="auth-theme"><ThemeToggle /></div>
      <section className="auth-aside">
        <div className="brand auth-brand"><span className="brand-mark">PR</span><span><strong>ProRačuni</strong><small>Računi brez zapletov</small></span></div>
        <div><span className="eyebrow">Varno. Preprosto. Vaše.</span><h1>Poslovanje pod nadzorom, kjerkoli ste.</h1><p>Čist pregled računov, strank in plačil za mala slovenska podjetja.</p></div>
        <ul><li><CheckCircle2 size={18} />Podatki so varno ločeni po podjetjih</li><li><CheckCircle2 size={18} />Vsaka prijava zahteva e-poštno kodo</li><li><CheckCircle2 size={18} />Pripravljeno za vaš strežnik</li></ul>
      </section>
      <section className="auth-form-wrap"><LoginForm passwordChanged={query.passwordChanged === "1"} /></section>
    </main>
  );
}
