import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

// editorMeshCore loads the egg's geometry. When that reached editorBooleans, which loads editorMeshCore, the shared
// modules started in another order, and group cuts and drawings that have nothing to do with eggs failed.
it("the egg's geometry loads neither editorMeshCore nor editorBooleans", () => {
  const seen = new Map<string, string>();
  const queue: [string, string][] = [["eggGeometry", ""]];
  while (queue.length > 0) {
    const [name, from] = queue.pop()!;
    if (seen.has(name)) continue;
    seen.set(name, from);
    const file = path.resolve("apps/web/src/lib", `${name}.ts`);
    if (!existsSync(file)) continue;
    for (const match of readFileSync(file, "utf8").matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from "@\/lib\/([^"]+)";/gm)) queue.push([match[1], name]);
  }
  expect(seen.size).toBeGreaterThan(5);
  expect([...seen].filter(([name]) => name === "editorMeshCore" || name === "editorBooleans")).toEqual([]);
});
