import assert from "node:assert/strict";
import test from "node:test";
import { canAccessPlatformAdmin, canMutateCompanyData } from "../src/domain/auth/access-policy";

test("only platform administrators can access the administration center", () => {
  assert.equal(canAccessPlatformAdmin("PLATFORM_ADMIN"), true);
  assert.equal(canAccessPlatformAdmin("USER"), false);
});

test("view-only memberships cannot change company data", () => {
  assert.equal(canMutateCompanyData("OWNER"), true);
  assert.equal(canMutateCompanyData("ACCOUNTANT"), true);
  assert.equal(canMutateCompanyData("VIEWER"), false);
});
