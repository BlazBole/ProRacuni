-- CreateTable
CREATE TABLE "auth_rate_limits" (
    "id" UUID NOT NULL,
    "keyHash" CHAR(64) NOT NULL,
    "action" VARCHAR(40) NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "windowStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "blockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auth_rate_limits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "auth_rate_limits_keyHash_action_key" ON "auth_rate_limits"("keyHash", "action");

-- CreateIndex
CREATE INDEX "auth_rate_limits_blockedUntil_idx" ON "auth_rate_limits"("blockedUntil");
