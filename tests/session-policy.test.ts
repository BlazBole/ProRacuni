import assert from "node:assert/strict";
import test from "node:test";
import { isSessionExpired, nextIdleExpiry, sessionPolicy } from "../src/domain/auth/session-policy";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

test("administrator sessions are substantially shorter than accountant sessions", () => {
  assert.deepEqual(sessionPolicy("PLATFORM_ADMIN"), {
    absoluteMs: 8 * HOUR_MS,
    idleMs: 30 * MINUTE_MS,
  });
  assert.deepEqual(sessionPolicy("USER"), {
    absoluteMs: 30 * DAY_MS,
    idleMs: 7 * DAY_MS,
  });
});

test("idle expiry can never outlive the absolute session expiry", () => {
  const now = new Date("2026-09-17T10:00:00.000Z");
  const absoluteExpiry = new Date("2026-09-17T10:20:00.000Z");

  assert.equal(
    nextIdleExpiry(now, absoluteExpiry, sessionPolicy("PLATFORM_ADMIN")).toISOString(),
    absoluteExpiry.toISOString(),
  );
});

test("a session expires on either the absolute or idle boundary", () => {
  const now = new Date("2026-09-17T10:00:00.000Z");

  assert.equal(isSessionExpired(now, now, new Date("2026-09-17T11:00:00.000Z")), true);
  assert.equal(isSessionExpired(now, new Date("2026-09-17T11:00:00.000Z"), now), true);
  assert.equal(
    isSessionExpired(
      now,
      new Date("2026-09-17T11:00:00.000Z"),
      new Date("2026-09-17T10:30:00.000Z"),
    ),
    false,
  );
});
