import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const project = `proracuni-backup-test-${randomUUID().slice(0, 8)}`;
const environment = { ...process.env };
for (const key of ["COMPOSE_PROJECT_NAME", "COMPOSE_FILE", "COMPOSE_PROFILES", "COMPOSE_ENV_FILES"]) delete environment[key];
const args = ["compose", "--project-name", project, "-f", path.join(root, "compose.backup-test.yaml")];
const run = (command) => spawnSync("docker", [...args, ...command], { cwd: root, env: environment, stdio: "inherit", shell: false });
let attempted = false;
try {
  const checks = spawnSync(process.execPath, ["--test", "tests/backup-runner.test.mjs"], { cwd: root, stdio: "inherit", shell: false });
  if (checks.status !== 0) throw new Error("Preverjanje izbire backup okolja ni uspelo.");
  attempted = true;
  const result = run(["run", "--build", "--rm", "-T", "test-backup"]);
  if (result.error) throw new Error("Docker ni dosegljiv. Zaženite Docker Desktop.");
  if (result.status !== 0) throw new Error("Preizkus izdelave in obnove backupa ni uspel.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Preizkus ni uspel.");
  process.exitCode = 1;
} finally {
  if (attempted) {
    // Only the unique test project can be removed; no real project volumes are touched.
    const result = run(["down", "--volumes"]);
    if (result.error || result.status !== 0) {
      console.error(`Začasnega testnega projekta ${project} ni bilo mogoče očistiti.`);
      process.exitCode = 1;
    }
  }
}
