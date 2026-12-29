import path from "node:path";
import { defineConfig } from "vitest/config";
import { shareTheMachine } from "./shareTheMachine";

const rootDir = path.resolve(__dirname, "..");

export default defineConfig({
  root: rootDir,
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "apps/web/src"),
    },
  },
  // As in the unit config: an e2e test that renders a panel needs its JSX compiled.
  oxc: {
    jsx: { runtime: "automatic" },
  },
  test: {
    environment: "node",
    include: ["tests/e2e/**/*.e2e.ts"],
    setupFiles: ["tests/vaseMapsLoaded.setup.ts"],
    testTimeout: 120000,
    hookTimeout: 120000,
    maxWorkers: shareTheMachine(),
  },
});
