import os from "node:os";
import { lowerPriority } from "../scripts/share-the-machine.mjs";

// On a developer machine the tests share the CPU with the editor, a dev server and often a second test run, so every
// run (npm test, npx vitest, the release script) takes half the threads and drops to idle priority; the worker
// processes inherit it. Without this Vitest takes all threads but one at normal priority. CI keeps Vitest's defaults.
export function shareTheMachine(): number | undefined {
  if (process.env.CI) return undefined;
  lowerPriority();
  return Math.max(1, Math.floor(os.availableParallelism() / 2));
}
