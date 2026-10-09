import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
const action = process.argv[2];
const extra = process.argv.slice(3);
const allowed = new Set(["once", "pre-update", "start", "stop", "status", "verify", "logs"]);

try {
  if (!allowed.has(action) || (action !== "verify" && extra.length) || extra.length > 1) {
    throw new Error("Neveljaven backup ukaz. Uporabite npm run backup, backup:start, backup:status ali backup:verify.");
  }
  const local = parseEnv(readFileSync(path.join(root, ".env"), "utf8"));
  const environment = { ...process.env, ...local };
  // Keep target selection tied to this worktree's .env, not a shell from the other worktree.
  const project = local.COMPOSE_PROJECT_NAME;
  if (!project || !/^[a-z0-9][a-z0-9_-]*$/.test(project)) {
    throw new Error("V tej mapi nastavite veljaven COMPOSE_PROJECT_NAME v .env.");
  }
  if (!["development", "production"].includes(local.NODE_ENV)) {
    throw new Error("V .env mora biti NODE_ENV=development ali production.");
  }
  const args = ["compose", "--project-name", project, "--env-file", path.join(root, ".env"),
    "-f", path.join(root, "compose.yaml")];
  if (local.NODE_ENV === "development") {
    args.push("-f", path.join(root, "compose.backup-dev.yaml"));
  }
  // Do not let an inherited Compose variable redirect a backup to another database.
  for (const key of ["COMPOSE_FILE", "COMPOSE_PROJECT_NAME", "COMPOSE_PROFILES", "COMPOSE_ENV_FILES"]) {
    delete environment[key];
  }
  const run = (command) => {
    const result = spawnSync("docker", [...args, ...command], { cwd: root, env: environment, stdio: "inherit", shell: false });
    if (result.error) throw new Error("Docker ni dosegljiv. Zaženite Docker Desktop oziroma Docker na VPS-u.");
    if (result.status !== 0) throw new Error(`Backup ukaz ni uspel (koda ${result.status}).`);
  };
  console.log(`ProRačuni backup: ${project}, baza ${local.POSTGRES_DB}, okolje ${local.NODE_ENV}`);
  if (action === "start") run(["up", "--build", "-d", "backup"]);
  else if (action === "stop") run(["stop", "backup"]);
  else if (action === "logs") run(["logs", "--tail=100", "backup"]);
  else {
    if (action === "once" || action === "pre-update") run(["build", "backup"]);
    const command = action === "pre-update" ? ["once", "--kind", "pre-update"] : [action, ...extra];
    // Database only: this never starts migrations or the app before a pre-update copy.
    run(["run", "--rm", "-T", "backup", ...command]);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Backup ukaz ni uspel.");
  process.exitCode = 1;
}
