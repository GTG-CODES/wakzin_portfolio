import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);

const config = "dist/server/wrangler.json";
if (!existsSync(path.join(root, config))) {
  console.error(
    `Missing ${config}. Run "npm run build" before starting the Railway server.`,
  );
  process.exit(1);
}

const port = process.env.PORT || "8080";
const dataDir =
  process.env.WAKZIN_DATA_DIR ||
  process.env.RAILWAY_VOLUME_MOUNT_PATH ||
  path.join(root, ".railway-data");
const persistDir = path.join(dataDir, "wrangler-state");
mkdirSync(persistDir, { recursive: true });

// wrangler dev exposes worker vars from .dev.vars; Railway supplies them as
// service variables, so materialise the ones the app needs.
const workerVars = ["ADMIN_EMAIL", "ADMIN_PASSWORD", "RESEND_API_KEY", "EMAIL_FROM"];
const devVars = workerVars
  .filter((key) => process.env[key])
  .map((key) => `${key}=${JSON.stringify(process.env[key])}`);
writeFileSync(
  path.join(root, ".dev.vars"),
  devVars.length ? `${devVars.join("\n")}\n` : "",
);

const baseEnv = {
  ...process.env,
  CI: "true",
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_WRITE_LOGS: "false",
};
const wranglerArgs = [
  "--import",
  "./scripts/sites-env.mjs",
  "./node_modules/wrangler/bin/wrangler.js",
];

function runWrangler(args) {
  return spawnSync(process.execPath, [...wranglerArgs, ...args], {
    stdio: "inherit",
    env: baseEnv,
  });
}

function queryRows(sql) {
  const result = spawnSync(
    process.execPath,
    [
      ...wranglerArgs,
      "d1",
      "execute",
      "DB",
      "--local",
      "--config",
      config,
      "--persist-to",
      persistDir,
      "--command",
      sql,
      "--json",
    ],
    { encoding: "utf8", env: baseEnv, stdio: ["ignore", "pipe", "pipe"] },
  );
  if (result.status !== 0) return null;
  try {
    return JSON.parse(result.stdout)?.[0]?.results ?? null;
  } catch {
    return null;
  }
}

const migrations = [
  {
    file: "drizzle/0000_eminent_freak.sql",
    applied() {
      const rows = queryRows(
        "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('projects','site_settings','messages','media')",
      );
      return Array.isArray(rows) && rows.length === 4;
    },
  },
  {
    file: "drizzle/0001_slim_gorgon.sql",
    applied() {
      const rows = queryRows("PRAGMA table_info(projects)");
      return Array.isArray(rows) && rows.some((row) => row.name === "videos");
    },
  },
  {
    file: "drizzle/0002_admin_auth.sql",
    applied() {
      const rows = queryRows(
        "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('admin_credentials','admin_otps')",
      );
      return Array.isArray(rows) && rows.length === 2;
    },
  },
];

for (const migration of migrations) {
  if (migration.applied()) {
    console.log(`Database migration already applied: ${migration.file}`);
    continue;
  }
  console.log(`Applying database migration: ${migration.file}`);
  const result = runWrangler([
    "d1",
    "execute",
    "DB",
    "--local",
    "--config",
    config,
    "--persist-to",
    persistDir,
    "--file",
    migration.file,
  ]);
  if (result.status !== 0) {
    console.error(`Database migration failed: ${migration.file}`);
    process.exit(result.status ?? 1);
  }
}

console.log(
  `Starting Wakzin portfolio on 0.0.0.0:${port} (data directory: ${persistDir})`,
);

const child = spawn(
  process.execPath,
  [
    ...wranglerArgs,
    "dev",
    "--config",
    config,
    "--local",
    "--persist-to",
    persistDir,
    "--env-file",
    path.join(root, ".dev.vars"),
    "--ip",
    "0.0.0.0",
    "--port",
    String(port),
    "--inspector-port",
    "0",
  ],
  { stdio: "inherit", env: baseEnv },
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
