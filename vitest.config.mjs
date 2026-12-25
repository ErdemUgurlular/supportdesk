import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import { defineConfig } from "vitest/config";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    {
      name: "supportdesk-jsx",
      enforce: "pre",
      async transform(code, id) {
        const file = id.split("?")[0];
        const relative = path.relative(projectRoot, file).replaceAll("\\", "/");
        if (!/^(src\/|tests\/).*\.(js|jsx)$/.test(relative)) return;
        return transform(code, {
          loader: "jsx",
          jsx: "automatic",
          sourcemap: true,
          sourcefile: file,
        });
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(projectRoot, "src"),
      "server-only": path.resolve(projectRoot, "tests/mocks/server-only.js"),
    },
  },
  test: {
    environment: "jsdom",
    include: [
      "tests/unit/**/*.test.{js,jsx}",
      "tests/components/**/*.test.{js,jsx}",
    ],
    clearMocks: true,
    restoreMocks: true,
    setupFiles: ["tests/components/setup.js"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      reportsDirectory: "./coverage",
    },
  },
});
