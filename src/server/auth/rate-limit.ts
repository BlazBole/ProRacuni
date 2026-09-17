import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db/client";
import { nextRateLimitState } from "@/domain/auth/rate-limit-policy";

type RateLimitOptions = {
  action: string;
  keyHash: string;
  limit: number;
  windowMs: number;
  blockMs: number;
};

export async function consumeRateLimit(options: RateLimitOptions): Promise<boolean> {
  const now = new Date();

  return db.$transaction(async (transaction) => {
    const current = await transaction.authRateLimit.findUnique({
      where: { keyHash_action: { keyHash: options.keyHash, action: options.action } },
    });

    const next = nextRateLimitState(current, now, options);
    if (!next.persist) return false;

    await transaction.authRateLimit.upsert({
      where: { keyHash_action: { keyHash: options.keyHash, action: options.action } },
      create: {
        keyHash: options.keyHash,
        action: options.action,
        attemptCount: next.attemptCount,
        windowStartedAt: next.windowStartedAt,
        blockedUntil: next.blockedUntil,
      },
      update: {
        attemptCount: next.attemptCount,
        windowStartedAt: next.windowStartedAt,
        blockedUntil: next.blockedUntil,
      },
    });

    return next.allowed;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function clearRateLimit(keyHash: string, action: string): Promise<void> {
  await db.authRateLimit.deleteMany({ where: { keyHash, action } });
}
