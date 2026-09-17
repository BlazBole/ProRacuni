import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/server/db/client";
import { getServerEnvironment } from "@/server/env";
import { createOpaqueToken, hashOpaqueToken } from "@/server/auth/tokens";
import { SESSION_COOKIE_NAME, sessionCookie } from "@/server/auth/session-cookie";
import { getRequestContext } from "@/server/auth/request-context";

const ABSOLUTE_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const IDLE_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const TOUCH_INTERVAL_MS = 15 * 60 * 1000;
const ADMIN_ABSOLUTE_SESSION_MS = 8 * 60 * 60 * 1000;
const ADMIN_IDLE_SESSION_MS = 30 * 60 * 1000;

export async function createSession(userId: string) {
  const account = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { platformRole: true } });
  const token = createOpaqueToken();
  const now = new Date();
  const isAdmin = account.platformRole === "PLATFORM_ADMIN";
  const expiresAt = new Date(now.getTime() + (isAdmin ? ADMIN_ABSOLUTE_SESSION_MS : ABSOLUTE_SESSION_MS));
  const idleExpiresAt = new Date(now.getTime() + (isAdmin ? ADMIN_IDLE_SESSION_MS : IDLE_SESSION_MS));
  const { ipAddressHash, userAgent } = await getRequestContext();

  await db.session.create({
    data: {
      userId,
      tokenHash: hashOpaqueToken(token, getServerEnvironment().SESSION_PEPPER),
      expiresAt,
      idleExpiresAt,
      ipAddressHash,
      userAgent,
    },
  });

  (await cookies()).set(sessionCookie(token, expiresAt));
}

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const tokenHash = hashOpaqueToken(token, getServerEnvironment().SESSION_PEPPER);
  const session = await db.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      status: true,
      expiresAt: true,
      idleExpiresAt: true,
      lastSeenAt: true,
      user: { select: { id: true, email: true, displayName: true, status: true, platformRole: true } },
    },
  });

  const now = new Date();
  if (!session || session.status !== "ACTIVE" || session.user.status !== "ACTIVE") return null;

  if (session.expiresAt <= now || session.idleExpiresAt <= now) {
    await db.session.updateMany({
      where: { id: session.id, status: "ACTIVE" },
      data: { status: "EXPIRED", revokedAt: now },
    });
    return null;
  }

  if (now.getTime() - session.lastSeenAt.getTime() >= TOUCH_INTERVAL_MS) {
    const idleExpiresAt = new Date(Math.min(
      session.expiresAt.getTime(),
      now.getTime() + (session.user.platformRole === "PLATFORM_ADMIN" ? ADMIN_IDLE_SESSION_MS : IDLE_SESSION_MS),
    ));
    await db.session.update({
      where: { id: session.id },
      data: { lastSeenAt: now, idleExpiresAt },
    });
  }

  return { sessionId: session.id, ...session.user };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export const requireCompanyAccess = cache(async (companyId: string) => {
  const user = await requireUser();
  const membership = await db.companyMembership.findUnique({
    where: { userId_companyId: { userId: user.id, companyId } },
    select: {
      role: true,
      company: {
        select: {
          id: true,
          name: true,
          taxNumber: true,
          registrationNumber: true,
          iban: true,
          addressLine1: true,
          postalCode: true,
          city: true,
          email: true,
          phone: true,
          website: true,
          invoicePlace: true,
          defaultPaymentDays: true,
          defaultCurrency: true,
          legalNote: true,
          logoDocumentId: true,
          advancePaymentReminderEnabled: true,
          vatMonitoringEnabled: true,
        },
      },
    },
  });
  if (!membership) {
    const { recordAuditEvent } = await import("@/server/audit/service");
    await recordAuditEvent({ action: "AUTH_COMPANY_ACCESS_DENIED", category: "SECURITY", outcome: "DENIED", severity: "WARNING", actorUserId: user.id, entityType: "Company", entityId: companyId });
    redirect("/companies");
  }
  return { user, role: membership.role, company: membership.company };
});

export const requirePlatformAdmin = cache(async () => {
  const user = await requireUser();
  if (user.platformRole !== "PLATFORM_ADMIN") {
    const { recordAuditEvent } = await import("@/server/audit/service");
    await recordAuditEvent({ action: "ADMIN_ACCESS_DENIED", category: "SECURITY", outcome: "DENIED", severity: "WARNING", actorUserId: user.id });
    redirect("/companies");
  }
  return user;
});

export async function revokeCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await db.session.updateMany({
      where: {
        tokenHash: hashOpaqueToken(token, getServerEnvironment().SESSION_PEPPER),
        status: "ACTIVE",
      },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}
