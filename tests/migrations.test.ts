import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const migrationsDirectory = path.resolve("prisma/migrations");

test("every Prisma migration directory contains a non-empty migration.sql", async () => {
  const entries = await readdir(migrationsDirectory, { withFileTypes: true });
  const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();

  assert.ok(directories.length > 0, "At least one migration is required.");
  assert.equal(new Set(directories).size, directories.length, "Migration directory names must be unique.");

  for (const directory of directories) {
    const sql = await readFile(path.join(migrationsDirectory, directory, "migration.sql"), "utf8");
    assert.ok(sql.trim().length > 0, `${directory}/migration.sql must not be empty.`);
  }
});

test("the administration audit migration is included in the release", async () => {
  const sql = await readFile(
    path.join(migrationsDirectory, "20260916300000_platform_admin_audit_center", "migration.sql"),
    "utf8",
  );

  assert.match(sql, /platformRole/);
  assert.match(sql, /audit_events/);
});
