import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("integration runner is isolated from DEV Compose on every platform", async () => {
  const source = await readFile("scripts/run-integration-tests.mjs", "utf8");

  assert.match(source, /--project-name["'], composeProjectName/);
  assert.match(source, /proracuni-integration-tests/);
  assert.match(source, /delete merged\.COMPOSE_PROJECT_NAME/);
  assert.doesNotMatch(source, /--remove-orphans/);
  assert.doesNotMatch(source, /npx\.cmd/);
  assert.match(source, /node_modules["'], "prisma"[\s\S]*build["'], "index\.js"/);
});
