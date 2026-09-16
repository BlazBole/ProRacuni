import assert from "node:assert/strict";
import test from "node:test";
import { parseInvoiceFilters } from "../src/domain/invoices/filters";

test("parses supported invoice filters", () => {
  assert.deepEqual(parseInvoiceFilters({
    q: "  Novak  ", status: "PAID", source: "LEGACY", year: "2025", from: "2025-01-01", to: "2025-12-31", page: "3",
  }), {
    q: "Novak", status: "PAID", source: "LEGACY", year: 2025, from: "2025-01-01", to: "2025-12-31", page: 3,
  });
});

test("falls back safely for invalid invoice filters", () => {
  assert.deepEqual(parseInvoiceFilters({ status: "HACKED", source: "OTHER", year: "1900", from: "not-a-date", page: "-8" }), {
    q: "", status: "ALL", source: "ALL", year: null, from: "", to: "", page: 1,
  });
});

test("uses only the first query parameter value", () => {
  const filters = parseInvoiceFilters({ status: ["OPEN", "PAID"], page: ["2", "8"] });
  assert.equal(filters.status, "OPEN");
  assert.equal(filters.page, 2);
});
