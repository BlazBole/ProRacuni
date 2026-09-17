import assert from "node:assert/strict";
import test from "node:test";
import { parseAdminEventFilters } from "../src/domain/admin/event-filters";

test("administrator event filters accept only bounded known values", () => {
  assert.deepEqual(parseAdminEventFilters({
    category: "SECURITY",
    outcome: "DENIED",
    severity: "WARNING",
    query: "  prijava  ",
    days: "90",
  }), {
    category: "SECURITY",
    outcome: "DENIED",
    severity: "WARNING",
    query: "prijava",
    days: 90,
  });
});

test("fixed category cannot be overridden through the URL", () => {
  const result = parseAdminEventFilters({ category: "BUSINESS", days: ["7", "90"] }, "ADMIN");
  assert.equal(result.category, "ADMIN");
  assert.equal(result.days, 7);
});

test("invalid filters fall back to the safe 30-day view", () => {
  assert.deepEqual(parseAdminEventFilters({ category: "NOT_A_CATEGORY", days: "365" }), {
    category: undefined,
    days: 30,
  });
});
