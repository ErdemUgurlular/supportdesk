import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    {
      name: "supportdesk-jsx",
      enforce: "pre",
      async transform(code, id) {
        const file = id.split("?")[0];
        const relative = path.relative(root, file).replaceAll("\\", "/");
        if (!/^(src\/|tests\/components\/).*\.(js|jsx)$/.test(relative)) return;
        return transform(code, {
          loader: "jsx",
          jsx: "automatic",
          sourcemap: true,
          sourcefile: file,
        });
      },
    },
  ],
  resolve: { alias: { "@": path.resolve(root, "src") } },
  test: {
    environment: "jsdom",
    include: ["tests/components/**/*.test.{js,jsx}"],
    setupFiles: ["tests/components/setup.js"],
    clearMocks: true,
    restoreMocks: true,
  },
});
