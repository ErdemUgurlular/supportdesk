import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";

import { defineConfig } from "vitest/config";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

// Explicitly load the integration testing environment.
loadEnvFile(path.resolve(projectRoot, ".env.test.local"));

// Validate the test database before starting Vitest.
if (process.env.DB_TEST_NAME !== "supportdesk_test") {
  throw new Error('DB_TEST_NAME must be exactly "supportdesk_test".');
}

if (!process.env.RATE_LIMIT_SECRET) {
  throw new Error("RATE_LIMIT_SECRET must be configured in .env.test.local.");
}

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(projectRoot, "src"),
      "server-only": path.resolve(projectRoot, "tests/mocks/server-only.js"),
    },
  },

  test: {
    environment: "node",

    env: {
      NODE_ENV: "test",
      DB_TEST_NAME: process.env.DB_TEST_NAME,
    },

    include: ["tests/integration/**/*.integration.test.js"],

    clearMocks: true,
    restoreMocks: true,

    testTimeout: 15000,
    hookTimeout: 15000,

    fileParallelism: false,
  },
});
