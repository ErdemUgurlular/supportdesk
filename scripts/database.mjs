import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Client } from "pg";
import { loadEnvFile } from "node:process";

export async function withDatabase(target, work) {
  const testing = target === "test";
  try {
    loadEnvFile(
      new URL(
        testing ? "../.env.test.local" : "../.env.local",
        import.meta.url,
      ),
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const {
    DB_HOST: host,
    DB_USER: user,
    DB_PASSWORD: password,
    DB_PORT: port,
  } = process.env;
  const database = testing ? process.env.DB_TEST_NAME : process.env.DB_NAME;
  if (!database || !user || !host || !password)
    throw new Error("Missing database connection settings.");
  if (testing && database !== "supportdesk_test")
    throw new Error("DB_TEST_NAME must be supportdesk_test.");
  if (!testing && database === "supportdesk_test")
    throw new Error("Use npm run db:test:setup for the test database.");
  if (
    target === "seed" &&
    (process.env.NODE_ENV === "production" ||
      !["localhost", "127.0.0.1", "::1"].includes(host) ||
      !["supportdesk", "supportdesk_demo"].includes(database))
  )
    throw new Error(
      "Demo data requires a local supportdesk or supportdesk_demo database in development.",
    );
  const client = new Client({
    host,
    user,
    password,
    port: Number(port || 5432),
    database,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    const { rows } = await client.query("SELECT current_database() AS name");
    if (rows[0].name !== database)
      throw new Error("Unexpected database. No changes made.");
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(73190422)");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

export async function migrate(client) {
  const dir = new URL("../database/migrations/", import.meta.url);
  const files = (await readdir(dir))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  await client.query(`CREATE TABLE IF NOT EXISTS public.schema_migrations(
 version integer PRIMARY KEY, filename text NOT NULL, checksum text NOT NULL,
 applied_at timestamptz NOT NULL DEFAULT now())`);
  const { rows } = await client.query(
    "SELECT * FROM public.schema_migrations ORDER BY version",
  );
  if (rows.length > files.length) throw new Error("Missing migration files.");
  for (const [index, filename] of files.entries()) {
    const version = index + 1;
    if (
      !/^\d{3}_[a-z0-9_]+\.sql$/.test(filename) ||
      Number(filename.slice(0, 3)) !== version
    )
      throw new Error("Unexpected migration sequence at " + filename);
    const sql = (await readFile(new URL(filename, dir), "utf8")).replaceAll(
      "\r\n",
      "\n",
    );
    const checksum = createHash("sha256").update(sql).digest("hex");
    const applied = rows[index];
    if (applied) {
      if (
        applied.version !== version ||
        applied.filename !== filename ||
        applied.checksum !== checksum
      )
        throw new Error("Applied migration has changed: " + filename);
      continue;
    }
    await client.query(sql);
    await client.query(
      "INSERT INTO public.schema_migrations(version,filename,checksum) VALUES($1,$2,$3)",
      [version, filename, checksum],
    );
  }
  return files.length - rows.length;
}
