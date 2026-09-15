import assert from "node:assert/strict";
import test from "node:test";
import { formatQuoteNumber, sequenceToRestoreAfterQuoteDeletion } from "../src/domain/quotes/quote-number";
import { isQuoteExpired, quoteStatus } from "../src/domain/quotes/quote-status";

test("formats a quote number in its own yearly series", () => {
  assert.equal(formatQuoteNumber(2026, 1), "P-2026-1");
  assert.equal(formatQuoteNumber(2026, 28), "P-2026-28");
});

test("rejects invalid quote sequence numbers", () => {
  assert.throws(() => formatQuoteNumber(2026, 0), RangeError);
});

test("marks only sent quotes as expired after the validity date", () => {
  const validUntil = new Date("2026-09-15T00:00:00.000Z");
  const nextDay = new Date("2026-09-16T00:00:00.000Z");
  assert.equal(isQuoteExpired("SENT", validUntil, nextDay), true);
  assert.equal(isQuoteExpired("DRAFT", validUntil, nextDay), false);
  assert.equal(isQuoteExpired("APPROVED", validUntil, nextDay), false);
  assert.equal(quoteStatus("SENT", validUntil, nextDay).label, "Potekla");
});

test("restores the deleted sequence when the latest quote is deleted", () => {
  assert.equal(sequenceToRestoreAfterQuoteDeletion(7, false), 7);
});

test("does not delete a numbered quote when a later quote exists", () => {
  assert.equal(sequenceToRestoreAfterQuoteDeletion(7, true), null);
});
