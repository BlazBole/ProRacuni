"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { db } from "@/server/db/client";
import { getServerEnvironment } from "@/server/env";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { clearMfaCookie, getPendingMfaChallenge, issueMfaChallenge, MFA_COOKIE_NAME } from "@/server/auth/mfa";
import { createSession, getCurrentUser, revokeCurrentSession } from "@/server/auth/session";
import { tokensMatch } from "@/server/auth/tokens";
import { clearRateLimit, consumeRateLimit } from "@/server/auth/rate-limit";
import { getRequestContext, hashRateLimitKey } from "@/server/auth/request-context";
import { passwordSchema } from "@/domain/auth/password-policy";
import { recordAuditEvent, recordSystemError } from "@/server/audit/service";

const emailSchema = z.string().trim().toLowerCase().email("Vnesite veljaven e-poštni naslov.").max(254);
const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Vnesite ime in priimek.").max(160),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "Gesli se ne ujemata.",
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Vnesite geslo.").max(128),
});

const codeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Vnesite šestmestno kodo."),
});

function fieldErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}

export async function registerAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const result = registerSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!result.success) return { fieldErrors: fieldErrors(result.error) };

  const request = await getRequestContext();
  const rateKey = hashRateLimitKey(`${request.ipAddressHash}:${result.data.email}`);
  const allowed = await consumeRateLimit({
    action: "register",
    keyHash: rateKey,
    limit: 4,
    windowMs: 15 * 60 * 1000,
    blockMs: 30 * 60 * 1000,
  });
  if (!allowed) {
    await recordAuditEvent({ action: "AUTH_RATE_LIMITED", category: "SECURITY", outcome: "DENIED", severity: "WARNING", metadata: { flow: "registration" } });
    return { message: "Preveč poskusov. Poskusite znova čez 30 minut." };
  }

  const existing = await db.user.findUnique({
    where: { email: result.data.email },
    select: { id: true, email: true, displayName: true, status: true },
  });
  if (existing?.status === "ACTIVE" || existing?.status === "SUSPENDED") {
    return { message: "Račun s tem e-poštnim naslovom že obstaja. Uporabite prijavo." };
  }

  try {
    const passwordHash = await hashPassword(result.data.password);
    const user = existing
      ? await db.user.update({
          where: { id: existing.id },
          data: {
            displayName: result.data.displayName,
            credential: { upsert: { create: { passwordHash }, update: { passwordHash, passwordChangedAt: new Date() } } },
          },
          select: { id: true, email: true, displayName: true },
        })
      : await db.user.create({
          data: {
            displayName: result.data.displayName,
            email: result.data.email,
            credential: { create: { passwordHash } },
          },
          select: { id: true, email: true, displayName: true },
        });

    await issueMfaChallenge(user, "REGISTRATION");
    await clearRateLimit(rateKey, "register");
  } catch (error) {
    console.error("Registration failed", error);
    await recordSystemError("SYSTEM_REGISTRATION_ERROR", error);
    return { message: "Registracije trenutno ni mogoče dokončati. Preverite SMTP nastavitve in poskusite znova." };
  }

  redirect("/verify-mfa");
}

export async function loginAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const result = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!result.success) return { fieldErrors: fieldErrors(result.error) };

  const request = await getRequestContext();
  const rateKey = hashRateLimitKey(`${request.ipAddressHash}:${result.data.email}`);
  const allowed = await consumeRateLimit({
    action: "login",
    keyHash: rateKey,
    limit: 5,
    windowMs: 15 * 60 * 1000,
    blockMs: 15 * 60 * 1000,
  });
  if (!allowed) {
    await recordAuditEvent({ action: "AUTH_RATE_LIMITED", category: "SECURITY", outcome: "DENIED", severity: "WARNING", metadata: { flow: "login", subjectHash: hashRateLimitKey(result.data.email) } });
    return { message: "Preveč neuspelih prijav. Poskusite znova čez 15 minut." };
  }

  const user = await db.user.findUnique({
    where: { email: result.data.email },
    select: {
      id: true,
      email: true,
      displayName: true,
      status: true,
      credential: { select: { passwordHash: true } },
    },
  });
  const passwordValid = user?.credential
    ? await verifyPassword(user.credential.passwordHash, result.data.password)
    : false;

  if (!user || !passwordValid || user.status !== "ACTIVE") {
    await recordAuditEvent({ action: "AUTH_LOGIN_FAILED", category: "SECURITY", outcome: "FAILURE", severity: "WARNING", actorUserId: user?.id, metadata: { subjectHash: hashRateLimitKey(result.data.email) } });
    return { message: "E-poštni naslov ali geslo ni pravilno." };
  }

  try {
    await issueMfaChallenge(user, "LOGIN");
    await clearRateLimit(rateKey, "login");
  } catch (error) {
    console.error("Login MFA delivery failed", error);
    await recordSystemError("SYSTEM_LOGIN_EMAIL_ERROR", error, { actorUserId: user.id });
    return { message: "Potrditvene kode ni bilo mogoče poslati. Preverite SMTP nastavitve in poskusite znova." };
  }

  redirect("/verify-mfa");
}

export async function verifyMfaAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const result = codeSchema.safeParse({ code: formData.get("code") });
  if (!result.success) return { fieldErrors: fieldErrors(result.error) };

  const challenge = await getPendingMfaChallenge();
  if (!challenge) {
    await clearMfaCookie();
    return { message: "Koda je potekla. Začnite prijavo znova." };
  }

  if (challenge.attemptCount >= 5) {
    await db.mfaChallenge.update({ where: { id: challenge.id }, data: { status: "REVOKED" } });
    await clearMfaCookie();
    await recordAuditEvent({ action: "AUTH_MFA_LOCKED", category: "SECURITY", outcome: "DENIED", severity: "WARNING", actorUserId: challenge.user.id });
    return { message: "Preveč napačnih poskusov. Začnite prijavo znova." };
  }

  const valid = tokensMatch(result.data.code, challenge.verifierHash, getServerEnvironment().MFA_CODE_PEPPER);
  if (!valid) {
    const attemptCount = challenge.attemptCount + 1;
    await db.mfaChallenge.update({
      where: { id: challenge.id },
      data: { attemptCount, status: attemptCount >= 5 ? "REVOKED" : "PENDING" },
    });
    if (attemptCount >= 5) await clearMfaCookie();
    await recordAuditEvent({ action: attemptCount >= 5 ? "AUTH_MFA_LOCKED" : "AUTH_MFA_FAILED", category: "SECURITY", outcome: attemptCount >= 5 ? "DENIED" : "FAILURE", severity: "WARNING", actorUserId: challenge.user.id, metadata: { attemptCount } });
    return { message: attemptCount >= 5
      ? "Preveč napačnih poskusov. Začnite prijavo znova."
      : `Koda ni pravilna. Preostali poskusi: ${5 - attemptCount}.` };
  }

  const now = new Date();
  const consumed = await db.mfaChallenge.updateMany({
    where: { id: challenge.id, status: "PENDING", expiresAt: { gt: now } },
    data: { status: "CONSUMED", approvedAt: now, consumedAt: now },
  });
  if (consumed.count !== 1) return { message: "Koda je že uporabljena ali je potekla." };

  if (challenge.purpose === "REGISTRATION") {
    await db.user.update({
      where: { id: challenge.user.id },
      data: { status: "ACTIVE", emailVerifiedAt: now },
    });
  }

  await createSession(challenge.user.id);
  await recordAuditEvent({ actorUserId: challenge.user.id, action: challenge.purpose === "REGISTRATION" ? "AUTH_REGISTERED" : "AUTH_LOGIN", category: "SECURITY" });
  await clearMfaCookie();
  redirect("/companies");
}

export async function resendMfaAction(): Promise<void> {
  const challenge = await getPendingMfaChallenge();
  if (!challenge) redirect("/login");

  const request = await getRequestContext();
  const rateKey = hashRateLimitKey(`${request.ipAddressHash}:${challenge.user.id}`);
  const allowed = await consumeRateLimit({
    action: "mfa-resend",
    keyHash: rateKey,
    limit: 3,
    windowMs: 15 * 60 * 1000,
    blockMs: 15 * 60 * 1000,
  });
  if (!allowed) {
    await recordAuditEvent({ action: "AUTH_RATE_LIMITED", category: "SECURITY", outcome: "DENIED", severity: "WARNING", actorUserId: challenge.user.id, metadata: { flow: "mfa-resend" } });
    redirect("/verify-mfa?error=rate-limit");
  }

  try {
    await issueMfaChallenge(challenge.user, challenge.purpose as "REGISTRATION" | "LOGIN");
    await recordAuditEvent({ action: "AUTH_MFA_RESENT", category: "SECURITY", actorUserId: challenge.user.id });
  } catch (error) {
    console.error("MFA resend failed", error);
    await recordSystemError("SYSTEM_MFA_EMAIL_ERROR", error, { actorUserId: challenge.user.id });
    redirect("/verify-mfa?error=delivery");
  }
  redirect("/verify-mfa?resent=1");
}

export async function cancelMfaAction(): Promise<void> {
  const selector = (await cookies()).get(MFA_COOKIE_NAME)?.value;
  if (selector) {
    await db.mfaChallenge.updateMany({ where: { selector, status: "PENDING" }, data: { status: "REVOKED" } });
  }
  await clearMfaCookie();
  redirect("/login");
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  await revokeCurrentSession();
  if (user) await recordAuditEvent({ action: "AUTH_LOGOUT", category: "SECURITY", actorUserId: user.id });
  redirect("/login");
}
