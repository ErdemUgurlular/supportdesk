import { Pool } from "pg";

const isTest = process.env.NODE_ENV === "test";

const database = isTest ? process.env.DB_TEST_NAME : process.env.DB_NAME;

// Prevent connections to an unintended database.
if (!database) {
  throw new Error(`${isTest ? "DB_TEST_NAME" : "DB_NAME"} is not configured.`);
}

// Prevent integration tests from using another database.
if (isTest && database !== "supportdesk_test") {
  throw new Error(`Unsafe test database configuration: ${database}`);
}

// Keep development and testing connection pools separate.
const globalForPg = globalThis as typeof globalThis & {
  pgTestPool?: Pool;
  pgPool?: Pool;
};
const poolKey = isTest ? "pgTestPool" : "pgPool";

const pool =
  globalForPg[poolKey] ??
  new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg[poolKey] = pool;
}

export default pool;
