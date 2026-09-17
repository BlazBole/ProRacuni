import assert from "node:assert/strict";
import test from "node:test";
import { matchesCompanyDeletionConfirmation } from "../src/domain/companies/company-deletion";

test("company deletion requires the exact tax number", () => {
  assert.equal(matchesCompanyDeletionConfirmation("12345678", "12345678"), true);
  assert.equal(matchesCompanyDeletionConfirmation(" 12345678 ", "12345678"), true);
  assert.equal(matchesCompanyDeletionConfirmation("SI12345678", "12345678"), false);
  assert.equal(matchesCompanyDeletionConfirmation("12345679", "12345678"), false);
  assert.equal(matchesCompanyDeletionConfirmation("", "12345678"), false);
});
