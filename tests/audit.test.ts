import assert from "node:assert/strict";
import test from "node:test";
import { auditActionLabel, sanitizeAuditMetadata } from "../src/domain/admin/audit";

test("audit metadata removes secrets and limits values", () => {
  const result = sanitizeAuditMetadata({
    stage: "database",
    password: "must-not-be-logged",
    sessionToken: "must-not-be-logged",
    smtpPassword: "must-not-be-logged",
    count: 4,
    long: "x".repeat(500),
  });

  assert.deepEqual(result, {
    stage: "database",
    count: 4,
    long: "x".repeat(300),
  });
});

test("audit action labels are readable and unknown actions have a safe fallback", () => {
  assert.equal(auditActionLabel("AUTH_LOGIN_FAILED"), "Neuspešna prijava");
  assert.equal(auditActionLabel("CUSTOM_EVENT"), "custom event");
});
