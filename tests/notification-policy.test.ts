import assert from "node:assert/strict";
import test from "node:test";
import {
  getAdvanceReminderStages,
  getPreviousMonth,
  getVatAlertStage,
  monthKey,
} from "../src/domain/notifications/policy";

test("advance reminders start on the 10th and add the final reminder on the 18th", () => {
  assert.deepEqual(getAdvanceReminderStages(9), []);
  assert.deepEqual(getAdvanceReminderStages(10), ["FIRST"]);
  assert.deepEqual(getAdvanceReminderStages(17), ["FIRST"]);
  assert.deepEqual(getAdvanceReminderStages(18), ["FIRST", "FINAL"]);
  assert.deepEqual(getAdvanceReminderStages(31), ["FIRST", "FINAL"]);
});

test("VAT stages preserve the early warning and both current legal thresholds", () => {
  assert.equal(getVatAlertStage(49_999.99), null);
  assert.equal(getVatAlertStage(50_000), "APPROACHING");
  assert.equal(getVatAlertStage(60_000), "APPROACHING");
  assert.equal(getVatAlertStage(60_000.01), "NEXT_YEAR");
  assert.equal(getVatAlertStage(66_000), "NEXT_YEAR");
  assert.equal(getVatAlertStage(66_000.01), "IMMEDIATE");
});

test("previous accounting period handles the year boundary", () => {
  assert.deepEqual(getPreviousMonth(2026, 1), { year: 2025, month: 12 });
  assert.deepEqual(getPreviousMonth(2026, 9), { year: 2026, month: 8 });
  assert.equal(monthKey({ year: 2026, month: 9 }), "2026-09");
});
