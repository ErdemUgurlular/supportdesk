import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Pool } from "pg";

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const expectedDatabaseName = "supportdesk_test";

function assertSafeDatabaseConfiguration() {
  const database = process.env.DB_TEST_NAME ?? null;

  if (database !== "supportdesk_test") {
    throw new Error(
      `Refusing to initialize the database. DB_TEST_NAME must be exactly "supportdesk_test". The current value is ${database}.`,
    );
  }

  if (
    !process.env.DB_HOST ||
    !process.env.DB_USER ||
    !process.env.DB_PASSWORD
  ) {
    throw new Error(
      "DB_HOST, DB_USER, and DB_PASSWORD must be set in .env.test.local.",
    );
  }
}

assertSafeDatabaseConfiguration();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_TEST_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 1,
  connectionTimeoutMillis: 5000,
});

try {
  const databaseResult = await pool.query("SELECT current_database() AS name");
  const actualDatabaseName = databaseResult.rows[0]?.name;

  if (actualDatabaseName !== expectedDatabaseName) {
    throw new Error(
      `Connected to ${JSON.stringify(actualDatabaseName)} instead of ${expectedDatabaseName}. No schema changes were made.`,
    );
  }

  const schemaPath = path.join(projectRoot, "SupportDesk_database_setup.sql");
  const fullSetupSql = await readFile(schemaPath, "utf8");

  // The current setup file keeps first-admin promotion and sample-ticket
  // insertion after this marker. Integration setup must create schema only.
  const optionalDataMarker =
    "-- 9. OPTIONAL: PROMOTE YOUR FIRST ACCOUNT TO ADMIN";
  const markerIndex = fullSetupSql.indexOf(optionalDataMarker);

  if (markerIndex === -1) {
    throw new Error(
      `Could not find the optional-data boundary in ${schemaPath}. Refusing to execute an unreviewed SQL range.`,
    );
  }

  const schemaSql = fullSetupSql.slice(0, markerIndex).trim();

  if (!schemaSql.includes("CREATE TABLE IF NOT EXISTS public.users")) {
    throw new Error(
      "The extracted SQL does not contain the expected SupportDesk schema.",
    );
  }

  await pool.query(schemaSql);

  console.log(
    `SupportDesk schema is ready in ${expectedDatabaseName}. Optional admin/sample data was not executed.`,
  );
} finally {
  await pool.end();
}
