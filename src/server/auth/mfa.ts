import "server-only";
import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import type { MfaPurpose } from "@/generated/prisma/enums";
import { db } from "@/server/db/client";
import { getServerEnvironment } from "@/server/env";
import { createSelectorVerifier, hashOpaqueToken } from "@/server/auth/tokens";
import { getRequestContext } from "@/server/auth/request-context";
import { sendMfaCode } from "@/server/auth/mailer";

export const MFA_COOKIE_NAME = process.env.NODE_ENV === "production"
  ? "__Host-proracuni_mfa"
  : "proracuni_mfa";

const MFA_LIFETIME_MS = 10 * 60 * 1000;

export async function issueMfaChallenge(user: {
  id: string;
  email: string;
  displayName: string;
}, purpose: Extract<MfaPurpose, "REGISTRATION" | "LOGIN">) {
  const { selector } = createSelectorVerifier();
  const code = randomInt(100_000, 1_000_000).toString();
  const expiresAt = new Date(Date.now() + MFA_LIFETIME_MS);
  const { ipAddressHash } = await getRequestContext();

  await db.$transaction([
    db.mfaChallenge.updateMany({
      where: { userId: user.id, status: "PENDING" },
      data: { status: "REVOKED" },
    }),
    db.mfaChallenge.create({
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
    await sendMfaCode({ to: user.email, displayName: user.displayName, code, purpose });
  } catch (error) {
    await db.mfaChallenge.updateMany({
      where: { selector, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    throw error;
  }

  (await cookies()).set({
    name: MFA_COOKIE_NAME,
    value: selector,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    priority: "high",
  });
}

export async function getPendingMfaChallenge() {
  const selector = (await cookies()).get(MFA_COOKIE_NAME)?.value;
  if (!selector) return null;

  return db.mfaChallenge.findFirst({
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

export async function clearMfaCookie() {
  (await cookies()).delete(MFA_COOKIE_NAME);
}

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"•".repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}
