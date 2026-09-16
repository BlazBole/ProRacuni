CREATE TYPE "PasswordResetPurpose" AS ENUM ('FORGOT_PASSWORD', 'CHANGE_PASSWORD');

ALTER TABLE "password_resets"
  ADD COLUMN "purpose" "PasswordResetPurpose" NOT NULL DEFAULT 'FORGOT_PASSWORD',
  ADD COLUMN "attemptCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "requestedIpHash" CHAR(64);
