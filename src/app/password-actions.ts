"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { confirmedPasswordSchema } from "@/domain/auth/password-policy";
import { db } from "@/server/db/client";
import { getServerEnvironment } from "@/server/env";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  clearPasswordResetCookie,
  getPendingPasswordReset,
  issueDummyPasswordResetCookie,
  issuePasswordReset,
} from "@/server/auth/password-reset";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { getRequestContext, hashRateLimitKey } from "@/server/auth/request-context";
import { requireUser, revokeCurrentSession } from "@/server/auth/session";
import { tokensMatch } from "@/server/auth/tokens";

const emailSchema = z.string().trim().toLowerCase().email("Vnesite veljaven e-poštni naslov.").max(254);
const codeSchema = z.string().trim().regex(/^\d{6}$/, "Vnesite šestmestno kodo.");

const completeResetSchema = confirmedPasswordSchema.and(z.object({ code: codeSchema }));

function fieldErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}

export async function requestPasswordResetAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const result = emailSchema.safeParse(formData.get("email"));
  if (!result.success) return { fieldErrors: { email: result.error.issues.map((issue) => issue.message) } };

  const request = await getRequestContext();
  const rateKey = hashRateLimitKey(`${request.ipAddressHash}:${result.data}`);
  const allowed = await consumeRateLimit({
    action: "password-reset-request",
    keyHash: rateKey,
    limit: 3,
    windowMs: 15 * 60 * 1000,
    blockMs: 30 * 60 * 1000,
  });
  if (!allowed) return { message: "Preveč zahtev. Poskusite znova čez 30 minut." };

  const user = await db.user.findUnique({
    where: { email: result.data },
    select: { id: true, email: true, displayName: true, status: true },
  });

  if (user?.status === "ACTIVE") {
    try {
      await issuePasswordReset(user, "FORGOT_PASSWORD");
    } catch (error) {
      console.error("Password reset delivery failed", error);
      await issueDummyPasswordResetCookie();
    }
  } else {
    await issueDummyPasswordResetCookie();
  }

  redirect("/reset-password?requested=1");
}

export async function beginPasswordChangeAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const currentPassword = z.string().min(1, "Vnesite trenutno geslo.").max(128).safeParse(formData.get("currentPassword"));
  if (!currentPassword.success) return { fieldErrors: { currentPassword: currentPassword.error.issues.map((issue) => issue.message) } };

  const request = await getRequestContext();
  const rateKey = hashRateLimitKey(`${request.ipAddressHash}:${user.id}`);
  const allowed = await consumeRateLimit({
    action: "password-change-request",
    keyHash: rateKey,
    limit: 3,
    windowMs: 15 * 60 * 1000,
    blockMs: 30 * 60 * 1000,
  });
  if (!allowed) return { message: "Preveč poskusov. Poskusite znova čez 30 minut." };

  const account = await db.user.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, displayName: true, status: true, credential: { select: { passwordHash: true } } },
  });
  const valid = account?.credential
    ? await verifyPassword(account.credential.passwordHash, currentPassword.data)
    : false;
  if (!account || account.status !== "ACTIVE" || !valid) return { message: "Trenutno geslo ni pravilno." };

  try {
    await issuePasswordReset(account, "CHANGE_PASSWORD");
  } catch (error) {
    console.error("Password change delivery failed", error);
    return { message: "Kode ni bilo mogoče poslati. Preverite e-poštne nastavitve in poskusite znova." };
  }

  redirect("/profile/change-password");
}

export async function completePasswordResetAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const result = completeResetSchema.safeParse({
    code: formData.get("code"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!result.success) return { fieldErrors: fieldErrors(result.error) };

  const reset = await getPendingPasswordReset();
  if (!reset || reset.user.status !== "ACTIVE") {
    await clearPasswordResetCookie();
    return { message: "Zahteva ne obstaja ali je potekla. Začnite postopek znova." };
  }
  if (reset.attemptCount >= 5) {
    await db.passwordReset.updateMany({ where: { id: reset.id, status: "PENDING" }, data: { status: "REVOKED" } });
    await clearPasswordResetCookie();
    return { message: "Preveč napačnih poskusov. Začnite postopek znova." };
  }

  const valid = tokensMatch(result.data.code, reset.verifierHash, getServerEnvironment().MFA_CODE_PEPPER);
  if (!valid) {
    const attemptCount = reset.attemptCount + 1;
    await db.passwordReset.updateMany({
      where: { id: reset.id, status: "PENDING" },
      data: { attemptCount: { increment: 1 }, status: attemptCount >= 5 ? "REVOKED" : "PENDING" },
    });
    if (attemptCount >= 5) await clearPasswordResetCookie();
    return { message: attemptCount >= 5
      ? "Preveč napačnih poskusov. Začnite postopek znova."
      : `Koda ni pravilna. Preostali poskusi: ${5 - attemptCount}.` };
  }

  const now = new Date();
  const passwordHash = await hashPassword(result.data.password);
  const request = await getRequestContext();
  const changed = await db.$transaction(async (transaction) => {
    const consumed = await transaction.passwordReset.updateMany({
      where: { id: reset.id, status: "PENDING", expiresAt: { gt: now } },
      data: { status: "CONSUMED", consumedAt: now },
    });
    if (consumed.count !== 1) return false;
    await transaction.credential.update({
      where: { userId: reset.user.id },
      data: { passwordHash, passwordChangedAt: now },
    });
    await transaction.session.updateMany({
      where: { userId: reset.user.id, status: "ACTIVE" },
      data: { status: "REVOKED", revokedAt: now },
    });
    await transaction.passwordReset.updateMany({
      where: { userId: reset.user.id, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    await transaction.auditEvent.create({
      data: {
        actorUserId: reset.user.id,
        action: reset.purpose === "CHANGE_PASSWORD" ? "AUTH_PASSWORD_CHANGED" : "AUTH_PASSWORD_RESET",
        ipHash: request.ipAddressHash,
      },
    });
    return true;
  });
  if (!changed) return { message: "Koda je že uporabljena ali je potekla." };

  await revokeCurrentSession();
  await clearPasswordResetCookie();
  redirect("/login?passwordChanged=1");
}

export async function cancelPasswordResetAction(): Promise<void> {
  const reset = await getPendingPasswordReset();
  if (reset) await db.passwordReset.updateMany({ where: { id: reset.id, status: "PENDING" }, data: { status: "REVOKED" } });
  await clearPasswordResetCookie();
  redirect(reset?.purpose === "CHANGE_PASSWORD" ? "/profile" : "/login");
}
