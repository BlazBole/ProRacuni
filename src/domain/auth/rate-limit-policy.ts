export type RateLimitState = {
  attemptCount: number;
  windowStartedAt: Date;
  blockedUntil: Date | null;
};

export type RateLimitPolicy = {
  limit: number;
  windowMs: number;
  blockMs: number;
};

export function nextRateLimitState(current: RateLimitState | null, now: Date, policy: RateLimitPolicy) {
  if (current?.blockedUntil && current.blockedUntil > now) {
    return { ...current, allowed: false, persist: false };
  }

  const windowExpired = !current || now.getTime() - current.windowStartedAt.getTime() >= policy.windowMs;
  const attemptCount = windowExpired ? 1 : current.attemptCount + 1;
  const blockedUntil = attemptCount > policy.limit
    ? new Date(now.getTime() + policy.blockMs)
    : null;

  return {
    attemptCount,
    windowStartedAt: windowExpired ? now : current!.windowStartedAt,
    blockedUntil,
    allowed: blockedUntil === null,
    persist: true,
  };
}
