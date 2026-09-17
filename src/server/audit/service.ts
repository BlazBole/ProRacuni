import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { sanitizeAuditMetadata } from "@/domain/admin/audit";
import { db } from "@/server/db/client";
import { getRequestContext } from "@/server/auth/request-context";

type AuditCategory = "BUSINESS" | "SECURITY" | "ADMIN" | "SYSTEM";
type AuditOutcome = "SUCCESS" | "FAILURE" | "DENIED";
type AuditSeverity = "INFO" | "WARNING" | "ERROR" | "CRITICAL";

type RecordAuditEventInput = {
  action: string;
  category: AuditCategory;
  outcome?: AuditOutcome;
  severity?: AuditSeverity;
  actorUserId?: string | null;
  companyId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
};

export async function recordAuditEvent(input: RecordAuditEventInput) {
  try {
    const context = await getRequestContext();
    const metadata = sanitizeAuditMetadata(input.metadata);
    await db.auditEvent.create({
      data: {
        action: input.action.slice(0, 100),
        category: input.category,
        outcome: input.outcome ?? "SUCCESS",
        severity: input.severity ?? "INFO",
        actorUserId: input.actorUserId ?? null,
        companyId: input.companyId ?? null,
        entityType: input.entityType?.slice(0, 80) ?? null,
        entityId: input.entityId?.slice(0, 80) ?? null,
        metadata: metadata as Prisma.InputJsonValue | undefined,
        ipHash: context.ipAddressHash,
        requestId: context.requestId,
        userAgent: context.userAgent,
      },
    });
  } catch (error) {
    console.error("Audit event recording failed", error instanceof Error ? error.name : "UnknownError");
  }
}

export async function recordSystemError(action: string, error: unknown, context?: Omit<RecordAuditEventInput, "action" | "category" | "outcome" | "severity">) {
  await recordAuditEvent({
    ...context,
    action,
    category: "SYSTEM",
    outcome: "FAILURE",
    severity: "ERROR",
    metadata: {
      ...context?.metadata,
      errorType: error instanceof Error ? error.name : "UnknownError",
    },
  });
}
