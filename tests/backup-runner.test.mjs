import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, rmSync, chmodSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const source = fileURLToPath(new URL("../scripts/manage-backups.mjs", import.meta.url));

function fixture(mode) {
  const root = mkdtempSync(path.join(os.tmpdir(), "proracuni-backup-runner-"));
  mkdirSync(path.join(root, "scripts"));
  mkdirSync(path.join(root, "bin"));
  copyFileSync(source, path.join(root, "scripts", "manage-backups.mjs"));
  writeFileSync(path.join(root, ".env"), `NODE_ENV=${mode}\nCOMPOSE_PROJECT_NAME=fixture-${mode}\nPOSTGRES_DB=fixture_db\nBACKUP_DIRECTORY=../fixture-backups\n`);
  const capture = path.join(root, "capture.jsonl");
  const fake = path.join(root, "bin", "docker");
  writeFileSync(fake, `#!${process.execPath}\nimport {appendFileSync} from 'node:fs';\nappendFileSync(process.env.BACKUP_TEST_CAPTURE, JSON.stringify({args:process.argv.slice(2),project:process.env.COMPOSE_PROJECT_NAME,file:process.env.COMPOSE_FILE})+'\\n');\n`);
  // Fake CLI tests use a POSIX executable; Windows is covered by the Docker restore test.
  chmodSync(fake, 0o755);
  const invoke = (action, ...extra) => spawnSync(process.execPath, [path.join(root, "scripts", "manage-backups.mjs"), action, ...extra], {
    env: { ...process.env, PATH: `${path.join(root, "bin")}${path.delimiter}${process.env.PATH}`,
      BACKUP_TEST_CAPTURE: capture, COMPOSE_PROJECT_NAME: "wrong-live", COMPOSE_FILE: "wrong.yaml", COMPOSE_PROFILES: "production" },
    encoding: "utf8",
  });
  const calls = () => readFileSync(capture, "utf8").trim().split("\n").map(JSON.parse);
  return { root, invoke, calls, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

test("DEV mounts local uploads and isolates project despite inherited LIVE variables", { skip: process.platform === "win32" }, () => {
  const example = fixture("development");
  try {
    const result = example.invoke("once");
    assert.equal(result.status, 0, result.stderr);
    const commands = example.calls();
    assert.equal(commands.length, 2);
    for (const command of commands) {
      assert.equal(command.project, undefined);
      assert.equal(command.file, undefined);
      assert.equal(command.args[command.args.indexOf("--project-name") + 1], "fixture-development");
      assert.ok(command.args.includes(path.join(example.root, "compose.backup-dev.yaml")));
      assert.ok(!command.args.includes("down"));
    }
    assert.deepEqual(commands[1].args.slice(-5), ["run", "--rm", "-T", "backup", "once"]);
  } finally { example.cleanup(); }
});

test("LIVE pre-update only runs backup; it never requests migration or app startup", { skip: process.platform === "win32" }, () => {
  const example = fixture("production");
  try {
    const result = example.invoke("pre-update");
    assert.equal(result.status, 0, result.stderr);
    const command = example.calls().at(-1).args;
    assert.deepEqual(command.slice(-7), ["run", "--rm", "-T", "backup", "once", "--kind", "pre-update"]);
    assert.ok(!command.includes(path.join(example.root, "compose.backup-dev.yaml")));
    assert.ok(!command.includes("migrate"));
    assert.ok(!command.includes("app"));
  } finally { example.cleanup(); }
});

test("backup command rejects invalid worktree configuration before invoking Docker", { skip: process.platform === "win32" }, () => {
  const example = fixture("production");
  try {
    writeFileSync(path.join(example.root, ".env"), "NODE_ENV=production\nCOMPOSE_PROJECT_NAME=../wrong\n");
    const result = example.invoke("once");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /COMPOSE_PROJECT_NAME/);
  } finally { example.cleanup(); }
});
