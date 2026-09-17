import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const databaseUrl = "postgresql://proracuni_test:integration-test-only@127.0.0.1:55432/proracuni_test?schema=public";
const composeProjectName = "proracuni-integration-tests";
const composeArguments = ["compose", "--project-name", composeProjectName, "-f", "compose.test.yaml"];
const prismaCli = resolve(process.cwd(), "node_modules", "prisma", "build", "index.js");

function childEnvironment(environment = {}) {
  const merged = { ...process.env, ...environment };
  delete merged.COMPOSE_PROJECT_NAME;
  return merged;
}

function run(command, args, environment = {}) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: childEnvironment(environment),
    stdio: "inherit",
    shell: false,
  });

  if (result.error) {
    if (result.error.code === "ENOENT") {
      throw new Error(`Ukaza '${command}' ni mogoče najti. Preverite, ali je Docker Desktop nameščen in zagnan.`);
    }
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`Ukaz '${command} ${args.join(" ")}' se je končal s kodo ${result.status}.`);
  }
}

let composeAttempted = false;

try {
  composeAttempted = true;
  run("docker", [...composeArguments, "up", "-d", "--wait"]);

  run(process.execPath, [prismaCli, "migrate", "deploy"], { DATABASE_URL: databaseUrl });
  run(process.execPath, ["--import", "tsx", "--test", "--test-concurrency=1", "tests/integration/database.integration.test.ts"], {
    TEST_DATABASE_URL: databaseUrl,
    ALLOW_TEST_DATABASE_RESET: "1",
  });
} finally {
  if (composeAttempted) {
    const result = spawnSync("docker", [...composeArguments, "down", "--volumes"], {
      cwd: process.cwd(),
      env: childEnvironment(),
      stdio: "inherit",
      shell: false,
    });

    if (result.status !== 0) {
      console.error("Opozorilo: začasnega testnega okolja ni bilo mogoče samodejno ustaviti.");
    }
  }
}
