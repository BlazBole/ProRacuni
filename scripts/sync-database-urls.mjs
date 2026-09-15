import { readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const envPath = path.resolve(process.cwd(), ".env");

function parseEnvironment(source) {
  const values = new Map();

  for (const rawLine of source.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const separator = line.indexOf("=");
    if (separator < 1) continue;

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }

  return values;
}

function requireValue(values, key) {
  const value = values.get(key);
  if (!value) throw new Error(`Missing ${key} in .env`);
  return value;
}

function replaceOrAppend(source, key, value, newline) {
  const matcher = new RegExp(`^${key}=.*$`, "mu");
  if (matcher.test(source)) return source.replace(matcher, `${key}=${value}`);

  const suffix = source.length === 0 || source.endsWith("\n") ? "" : newline;
  return `${source}${suffix}${key}=${value}${newline}`;
}

async function main() {
  const source = await readFile(envPath, "utf8");
  const fileStat = await stat(envPath);
  const values = parseEnvironment(source);
  const user = requireValue(values, "POSTGRES_USER");
  const password = requireValue(values, "POSTGRES_PASSWORD");
  const database = requireValue(values, "POSTGRES_DB");
  const hostPort = requireValue(values, "POSTGRES_PORT");

  if (!/^\d{1,5}$/u.test(hostPort) || Number(hostPort) > 65535) {
    throw new Error("POSTGRES_PORT must be a valid TCP port");
  }

  const credentials = `${encodeURIComponent(user)}:${encodeURIComponent(password)}`;
  const encodedDatabase = encodeURIComponent(database);
  const localUrl = `postgresql://${credentials}@localhost:${hostPort}/${encodedDatabase}?schema=public`;
  const internalUrl = `postgresql://${credentials}@database:5432/${encodedDatabase}?schema=public`;
  const newline = source.includes("\r\n") ? "\r\n" : "\n";

  let updated = replaceOrAppend(source, "DATABASE_URL", localUrl, newline);
  updated = replaceOrAppend(updated, "DATABASE_URL_INTERNAL", internalUrl, newline);

  const temporaryPath = `${envPath}.tmp`;
  await writeFile(temporaryPath, updated, { mode: fileStat.mode });
  await rename(temporaryPath, envPath);
  console.log("Updated DATABASE_URL and DATABASE_URL_INTERNAL in .env. Secrets were not printed.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
