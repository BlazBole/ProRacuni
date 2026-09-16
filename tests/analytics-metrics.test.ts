import assert from "node:assert/strict";
import test from "node:test";
import { differenceInDays, median, percentage, percentageChange } from "../src/domain/analytics/metrics";

test("calculates percentages without dividing by zero", () => {
  assert.equal(percentage(25, 100), 25);
  assert.equal(percentage(10, 0), 0);
});

test("reports comparable growth and a new-activity state", () => {
  assert.equal(percentageChange(120, 100), 20);
  assert.equal(percentageChange(0, 0), 0);
  assert.equal(percentageChange(100, 0), null);
});

test("calculates median invoice values", () => {
  assert.equal(median([]), 0);
  assert.equal(median([20, 10, 30]), 20);
  assert.equal(median([10, 20, 30, 40]), 25);
});

test("payment duration never becomes negative", () => {
  assert.equal(differenceInDays(new Date("2026-09-10"), new Date("2026-09-01")), 9);
  assert.equal(differenceInDays(new Date("2026-08-31"), new Date("2026-09-01")), 0);
});
