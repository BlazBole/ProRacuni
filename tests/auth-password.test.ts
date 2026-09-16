import assert from "node:assert/strict";
import test from "node:test";
import { confirmedPasswordSchema, passwordSchema } from "../src/domain/auth/password-policy";

test("accepts a production-strength password", () => {
  assert.equal(passwordSchema.safeParse("VarnoGeslo2026").success, true);
});

test("rejects short passwords and passwords without mixed characters", () => {
  assert.equal(passwordSchema.safeParse("Kratko1").success, false);
  assert.equal(passwordSchema.safeParse("samomalecrke123").success, false);
  assert.equal(passwordSchema.safeParse("SAMOVELIKE123").success, false);
  assert.equal(passwordSchema.safeParse("BrezStevilkeGeslo").success, false);
});

test("requires matching password confirmation", () => {
  assert.equal(confirmedPasswordSchema.safeParse({ password: "VarnoGeslo2026", confirmPassword: "VarnoGeslo2026" }).success, true);
  assert.equal(confirmedPasswordSchema.safeParse({ password: "VarnoGeslo2026", confirmPassword: "DrugoGeslo2026" }).success, false);
});
