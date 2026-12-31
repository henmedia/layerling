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
  // The web tsconfig keeps JSX for Next ("preserve"); tests that render a
  // component need it compiled.
  oxc: {
    jsx: { runtime: "automatic" },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    // German is a language fetched on demand: loaded before every file, as the tests switch to it synchronously.
    setupFiles: ["tests/germanLoaded.setup.ts"],
    maxWorkers: shareTheMachine(),
    // Idle-priority local workers can pause briefly while interactive apps take the CPU, and GitHub's runners are slower.
    testTimeout: 20_000,
  },
});
