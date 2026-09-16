import "server-only";

import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import type { PasswordResetPurpose } from "@/generated/prisma/enums";
import { db } from "@/server/db/client";
import { getServerEnvironment } from "@/server/env";
import { createSelectorVerifier, hashOpaqueToken } from "@/server/auth/tokens";
import { getRequestContext } from "@/server/auth/request-context";
import { sendPasswordCode } from "@/server/auth/mailer";

export const PASSWORD_RESET_COOKIE_NAME = process.env.NODE_ENV === "production"
  ? "__Host-proracuni_password_reset"
  : "proracuni_password_reset";

const PASSWORD_RESET_LIFETIME_MS = 10 * 60 * 1000;

function passwordResetCookie(selector: string, expires: Date) {
  return {
    name: PASSWORD_RESET_COOKIE_NAME,
    value: selector,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires,
    priority: "high" as const,
  };
}

export async function issuePasswordReset(user: {
  id: string;
  email: string;
  displayName: string;
}, purpose: PasswordResetPurpose) {
  const { selector } = createSelectorVerifier();
  const code = randomInt(100_000, 1_000_000).toString();
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_LIFETIME_MS);
  const { ipAddressHash } = await getRequestContext();

  await db.$transaction([
    db.passwordReset.updateMany({
      where: { userId: user.id, status: "PENDING" },
      data: { status: "REVOKED" },
    }),
    db.passwordReset.create({
      data: {
        userId: user.id,
        selector,
        verifierHash: hashOpaqueToken(code, getServerEnvironment().MFA_CODE_PEPPER),
        purpose,
        expiresAt,
        requestedIpHash: ipAddressHash,
      },
    }),
  ]);

  try {
    await sendPasswordCode({
      to: user.email,
      displayName: user.displayName,
      code,
      purpose,
    });
  } catch (error) {
    await db.passwordReset.updateMany({
      where: { selector, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    throw error;
  }

  (await cookies()).set(passwordResetCookie(selector, expiresAt));
}

export async function issueDummyPasswordResetCookie() {
  const { selector } = createSelectorVerifier();
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_LIFETIME_MS);
  (await cookies()).set(passwordResetCookie(selector, expiresAt));
}

export async function getPendingPasswordReset() {
  const selector = (await cookies()).get(PASSWORD_RESET_COOKIE_NAME)?.value;
  if (!selector) return null;

  return db.passwordReset.findFirst({
    where: { selector, status: "PENDING", expiresAt: { gt: new Date() } },
    select: {
      id: true,
      selector: true,
      verifierHash: true,
      purpose: true,
      attemptCount: true,
      expiresAt: true,
      user: { select: { id: true, email: true, displayName: true, status: true } },
    },
  });
}

export async function clearPasswordResetCookie() {
  (await cookies()).delete(PASSWORD_RESET_COOKIE_NAME);
}
