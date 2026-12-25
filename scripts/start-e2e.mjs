import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import pg from "pg";
const require = createRequire(import.meta.url);
const database = process.env.DB_TEST_NAME;
if (database !== "supportdesk_test") throw new Error("Unsafe E2E database");
const env = { ...process.env, NODE_ENV: "production", DB_NAME: database };
const pool = new pg.Pool({
  host: env.DB_HOST,
  port: Number(env.DB_PORT || 5432),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database,
});
try {
  const { rows } = await pool.query("SELECT current_database() AS name");
  if (rows[0].name !== database) throw new Error("Wrong E2E database");
} finally {
  await pool.end();
}

const nextBin = require.resolve("next/dist/bin/next");

// Build the production app
await new Promise((resolve, reject) => {
  const build = spawn(process.execPath, [nextBin, "build"], {
    env,
    stdio: "inherit",
  });
  build.on("exit", (code) =>
    code === 0
      ? resolve()
      : reject(new Error(`Build failed with exit code ${code}`)),
  );
  build.on("error", reject);
});

// Start the production server
const child = spawn(
  process.execPath,
  [nextBin, "start", "--port", "3100", "--hostname", "localhost"],
  { env, stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});
