import assert from "node:assert/strict";
import test from "node:test";
import { canPermanentlyDeleteClient, matchesClientDeletionConfirmation } from "../src/domain/clients/client-deletion";

test("client deletion requires the exact displayed name", () => {
  assert.equal(matchesClientDeletionConfirmation("Podjetje Primer d.o.o.", "Podjetje Primer d.o.o."), true);
  assert.equal(matchesClientDeletionConfirmation("  Podjetje Primer d.o.o.  ", "Podjetje Primer d.o.o."), true);
  assert.equal(matchesClientDeletionConfirmation("podjetje primer d.o.o.", "Podjetje Primer d.o.o."), false);
  assert.equal(matchesClientDeletionConfirmation("Podjetje Primer", "Podjetje Primer d.o.o."), false);
  assert.equal(matchesClientDeletionConfirmation("", "Podjetje Primer d.o.o."), false);
});

test("only clients without invoices or quotes can be permanently deleted", () => {
  assert.equal(canPermanentlyDeleteClient(0, 0), true);
  assert.equal(canPermanentlyDeleteClient(1, 0), false);
  assert.equal(canPermanentlyDeleteClient(0, 1), false);
  assert.equal(canPermanentlyDeleteClient(3, 2), false);
  assert.equal(canPermanentlyDeleteClient(-1, 0), false);
});
