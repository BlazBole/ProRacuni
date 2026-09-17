import type { PlatformRoleValue } from "./access-policy";

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export type SessionPolicy = {
  absoluteMs: number;
  idleMs: number;
};

export function sessionPolicy(role: PlatformRoleValue): SessionPolicy {
  return role === "PLATFORM_ADMIN"
    ? { absoluteMs: 8 * HOUR_MS, idleMs: 30 * MINUTE_MS }
    : { absoluteMs: 30 * DAY_MS, idleMs: 7 * DAY_MS };
}

export function nextIdleExpiry(now: Date, absoluteExpiry: Date, policy: SessionPolicy): Date {
  return new Date(Math.min(absoluteExpiry.getTime(), now.getTime() + policy.idleMs));
}

export function isSessionExpired(now: Date, absoluteExpiry: Date, idleExpiry: Date): boolean {
  return absoluteExpiry <= now || idleExpiry <= now;
}
