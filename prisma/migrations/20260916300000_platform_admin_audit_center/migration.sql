CREATE TYPE "PlatformRole" AS ENUM ('USER', 'PLATFORM_ADMIN');
CREATE TYPE "AuditCategory" AS ENUM ('BUSINESS', 'SECURITY', 'ADMIN', 'SYSTEM');
CREATE TYPE "AuditOutcome" AS ENUM ('SUCCESS', 'FAILURE', 'DENIED');
CREATE TYPE "AuditSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR', 'CRITICAL');

ALTER TABLE "users"
ADD COLUMN "platformRole" "PlatformRole" NOT NULL DEFAULT 'USER';

ALTER TABLE "audit_events"
ADD COLUMN "category" "AuditCategory" NOT NULL DEFAULT 'BUSINESS',
ADD COLUMN "outcome" "AuditOutcome" NOT NULL DEFAULT 'SUCCESS',
ADD COLUMN "severity" "AuditSeverity" NOT NULL DEFAULT 'INFO',
ADD COLUMN "requestId" VARCHAR(100),
ADD COLUMN "userAgent" VARCHAR(500);

UPDATE "audit_events"
SET "category" = 'SECURITY'
WHERE "action" LIKE 'AUTH_%';

CREATE INDEX "audit_events_category_severity_createdAt_idx"
ON "audit_events"("category", "severity", "createdAt");

CREATE INDEX "audit_events_action_createdAt_idx"
ON "audit_events"("action", "createdAt");
