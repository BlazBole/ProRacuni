-- Accountant notification preferences are enabled by default for existing companies.
ALTER TABLE "companies"
ADD COLUMN "advancePaymentReminderEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "vatMonitoringEnabled" BOOLEAN NOT NULL DEFAULT true;

CREATE TYPE "NotificationType" AS ENUM (
  'ADVANCE_PAYMENT_FIRST',
  'ADVANCE_PAYMENT_FINAL',
  'VAT_APPROACHING',
  'VAT_NEXT_YEAR_THRESHOLD',
  'VAT_IMMEDIATE_THRESHOLD'
);

CREATE TYPE "NotificationSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

CREATE TABLE "notifications" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "type" "NotificationType" NOT NULL,
  "severity" "NotificationSeverity" NOT NULL,
  "dedupeKey" VARCHAR(180) NOT NULL,
  "groupKey" VARCHAR(180),
  "title" VARCHAR(200) NOT NULL,
  "message" VARCHAR(1000) NOT NULL,
  "href" VARCHAR(500),
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "readAt" TIMESTAMP(3),
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notifications_userId_dedupeKey_key" ON "notifications"("userId", "dedupeKey");
CREATE INDEX "notifications_userId_resolvedAt_occurredAt_idx" ON "notifications"("userId", "resolvedAt", "occurredAt");
CREATE INDEX "notifications_companyId_type_idx" ON "notifications"("companyId", "type");
CREATE INDEX "notifications_userId_groupKey_idx" ON "notifications"("userId", "groupKey");

ALTER TABLE "notifications"
ADD CONSTRAINT "notifications_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications"
ADD CONSTRAINT "notifications_companyId_fkey"
FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
