import os from "node:os";

// Drops the current process (and any child processes it spawns, which inherit the priority class
// on Windows and Unix) to idle/low CPU priority on developer machines. In idle periods it still
// uses 100% of available cores, but yields immediately to interactive desktop work. CI keeps defaults.
export function lowerPriority() {
  if (process.env.CI) return;
  try {
    os.setPriority(os.constants.priority.PRIORITY_LOW);
  } catch {
    // Not allowed here: run at the priority we were given.
  }
}
