import "server-only";
import nodemailer from "nodemailer";
import { getServerEnvironment } from "@/server/env";

export async function sendMfaCode(input: {
  to: string;
  displayName: string;
  code: string;
  purpose: "REGISTRATION" | "LOGIN";
}) {
  const title = input.purpose === "REGISTRATION" ? "Potrditev registracije" : "Potrditev prijave";
  await sendCodeEmail({ ...input, title });
}

export async function sendPasswordCode(input: {
  to: string;
  displayName: string;
  code: string;
  purpose: "FORGOT_PASSWORD" | "CHANGE_PASSWORD";
}) {
  const title = input.purpose === "FORGOT_PASSWORD" ? "Ponastavitev gesla" : "Sprememba gesla";
  await sendCodeEmail({ ...input, title });
}

async function sendCodeEmail(input: {
  to: string;
  displayName: string;
  code: string;
  title: string;
}) {
  const environment = getServerEnvironment();
  const transporter = nodemailer.createTransport({
    host: environment.SMTP_HOST,
    port: environment.SMTP_PORT,
    secure: environment.SMTP_SECURE === "true",
    auth: environment.SMTP_USER && environment.SMTP_PASSWORD
      ? { user: environment.SMTP_USER, pass: environment.SMTP_PASSWORD }
      : undefined,
    requireTLS: environment.SMTP_PORT === 587,
  });
  await transporter.sendMail({
    from: environment.SMTP_FROM,
    to: input.to,
    subject: `${input.code} je vaša koda za ProRačuni`,
    text: `${input.title}\n\nPozdravljeni, ${input.displayName}.\n\nVaša potrditvena koda je: ${input.code}\n\nKoda velja 10 minut. Če zahteve niste poslali vi, sporočilo prezrite.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#17221d">
        <div style="font-weight:800;color:#176b49;margin-bottom:24px">ProRačuni</div>
        <h1 style="font-size:24px">${input.title}</h1>
        <p>Pozdravljeni, ${escapeHtml(input.displayName)}.</p>
        <p>Za nadaljevanje vnesite naslednjo potrditveno kodo:</p>
        <div style="font-size:34px;letter-spacing:10px;font-weight:800;background:#eef7f2;padding:18px 22px;border-radius:12px;text-align:center">${input.code}</div>
        <p style="color:#69756f;font-size:13px">Koda velja 10 minut. Če zahteve niste poslali vi, sporočilo prezrite.</p>
      </div>`,
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character]!);
}
