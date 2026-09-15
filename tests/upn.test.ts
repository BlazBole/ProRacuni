import assert from "node:assert/strict";
import test from "node:test";
import { buildUpnQrPayload, formatUpnAmount } from "../src/domain/payments/upn";

test("formats UPN amounts in cents using eleven digits", () => {
  assert.equal(formatUpnAmount("1.268,74 €"), "00000126874");
  assert.equal(formatUpnAmount(672), "00000067200");
});

test("adds exactly twenty newline-terminated UPN fields", () => {
  const payload = buildUpnQrPayload({
    amount: "672,00",
    purpose: "Plačilo računa 2026-1",
    recipientIban: "SI56 1010 0006 0376 869",
    recipientReference: "SI99",
    recipientName: "Primer podjetje s.p.",
    recipientAddress: "Glavna ulica 1",
    recipientCity: "1000 Ljubljana",
  });

  const fields = payload.slice(0, -1).split("\n");
  assert.equal(fields.length, 20);
  assert.equal(fields[0], "UPNQR");
  assert.equal(fields[8], "00000067200");
  assert.match(fields[19], /^\d{3}$/);
});
