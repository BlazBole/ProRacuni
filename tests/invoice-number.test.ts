import assert from "node:assert/strict";
import test from "node:test";
import {
  formatInvoiceNumber,
  sequenceToRestoreAfterDeletion,
} from "../src/domain/invoices/invoice-number";

test("formats the requested yearly invoice sequence", () => {
  assert.equal(formatInvoiceNumber(2026, 1), "2026-1");
  assert.equal(formatInvoiceNumber(2026, 42), "2026-42");
});

test("rejects invalid sequence numbers", () => {
  assert.throws(() => formatInvoiceNumber(2026, 0), RangeError);
});

test("restores the deleted sequence when the latest issued invoice is deleted", () => {
  assert.equal(sequenceToRestoreAfterDeletion(7, false), 7);
});

test("does not reuse a sequence when a later invoice exists", () => {
  assert.equal(sequenceToRestoreAfterDeletion(7, true), null);
  assert.equal(sequenceToRestoreAfterDeletion(null, false), null);
});
