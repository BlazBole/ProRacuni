import assert from "node:assert/strict";
import test from "node:test";
import { nextRateLimitState } from "../src/domain/auth/rate-limit-policy";

const policy = { limit: 2, windowMs: 60_000, blockMs: 300_000 };
const start = new Date("2026-09-17T10:00:00.000Z");

test("rate limiting permits the configured number of attempts and blocks the next one", () => {
  const first = nextRateLimitState(null, start, policy);
  const second = nextRateLimitState(first, new Date(start.getTime() + 1_000), policy);
  const third = nextRateLimitState(second, new Date(start.getTime() + 2_000), policy);

  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(third.allowed, false);
  assert.equal(third.attemptCount, 3);
  assert.equal(third.blockedUntil?.toISOString(), "2026-09-17T10:05:02.000Z");
});

test("an active block is denied without extending or rewriting it", () => {
  const blockedUntil = new Date("2026-09-17T10:05:00.000Z");
  const result = nextRateLimitState({ attemptCount: 3, windowStartedAt: start, blockedUntil }, new Date("2026-09-17T10:01:00.000Z"), policy);

  assert.equal(result.allowed, false);
  assert.equal(result.persist, false);
  assert.equal(result.blockedUntil, blockedUntil);
});

test("an expired attempt window starts a new counter", () => {
  const result = nextRateLimitState(
    { attemptCount: 2, windowStartedAt: start, blockedUntil: null },
    new Date(start.getTime() + policy.windowMs),
    policy,
  );

  assert.equal(result.allowed, true);
  assert.equal(result.attemptCount, 1);
  assert.equal(result.windowStartedAt.toISOString(), "2026-09-17T10:01:00.000Z");
});
