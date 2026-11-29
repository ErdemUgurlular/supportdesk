import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

loadEnvFile(fileURLToPath(new URL("./.env.test.local", import.meta.url)));
if (process.env.DB_TEST_NAME !== "supportdesk_test") {
  throw new Error("DB_TEST_NAME must be supportdesk_test");
}
for (const key of [
  "DB_HOST",
  "DB_USER",
  "DB_PASSWORD",
  "SESSION_SECRET",
  "RATE_LIMIT_SECRET",
]) {
  if (!process.env[key]) {
    throw new Error(`Missing ${key}`);
  }
}
if (process.env.SESSION_SECRET.length < 32)
  throw new Error("SESSION_SECRET is too short");

if (process.env.TRUSTED_CLIENT_IP_HEADER) {
  throw new Error("TRUSTED_CLIENT_IP_HEADER must be empty during E2E testing.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 20000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3100",
    browserName: "chromium",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node scripts/start-e2e.mjs",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
