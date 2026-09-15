import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db/client";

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

    if (current?.blockedUntil && current.blockedUntil > now) return false;

    const windowExpired = !current || now.getTime() - current.windowStartedAt.getTime() >= options.windowMs;
    const attemptCount = windowExpired ? 1 : current.attemptCount + 1;
    const blockedUntil = attemptCount > options.limit
      ? new Date(now.getTime() + options.blockMs)
      : null;

    await transaction.authRateLimit.upsert({
      where: { keyHash_action: { keyHash: options.keyHash, action: options.action } },
      create: {
        keyHash: options.keyHash,
        action: options.action,
        attemptCount,
        windowStartedAt: now,
        blockedUntil,
      },
      update: {
        attemptCount,
        windowStartedAt: windowExpired ? now : current!.windowStartedAt,
        blockedUntil,
      },
    });

    return !blockedUntil;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function clearRateLimit(keyHash: string, action: string): Promise<void> {
  await db.authRateLimit.deleteMany({ where: { keyHash, action } });
}
