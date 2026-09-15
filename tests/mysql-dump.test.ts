import assert from "node:assert/strict";
import test from "node:test";
import { parseMySqlDump } from "../src/domain/migration/mysql-dump";

test("parses multi-row MySQL inserts without splitting quoted commas or parentheses", () => {
  const result = parseMySqlDump("INSERT INTO `Demo` (`id`, `name`, `note`) VALUES (1, 'Ana, Maja', 'A (B)'), (2, 'O\\'Brien', NULL);", "Demo");
  assert.deepEqual(result.rows, [
    { id: "1", name: "Ana, Maja", note: "A (B)" },
    { id: "2", name: "O'Brien", note: null },
  ]);
});

test("combines compatible INSERT statements", () => {
  const result = parseMySqlDump("INSERT INTO `Demo` (`id`) VALUES (1);\nINSERT INTO `Demo` (`id`) VALUES (2);", "Demo");
  assert.deepEqual(result.rows.map((row) => row.id), ["1", "2"]);
});

test("rejects malformed row widths", () => {
  assert.throws(() => parseMySqlDump("INSERT INTO `Demo` (`id`, `name`) VALUES (1);", "Demo"), /Expected 2 values/);
});
