import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Whether the script at `moduleUrl` (its `import.meta.url`) is the one node was started with, rather than imported.
 * Both are compared as the disk spells them: node follows a link to the script it starts but keeps the address as it
 * was typed, so in a folder reached through a link the two differed and the script ended without doing anything.
 */
export function isMainScript(moduleUrl, started = process.argv[1]) {
  if (!started) return false;
  try {
    return realpathSync.native(fileURLToPath(moduleUrl)) === realpathSync.native(started);
  } catch {
    return false;
  }
}
