import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Issue #2752: a panel kept a flag "still open" that started as true and was only ever set to false, when the panel
 * closed. The dev server (React strict mode) mounts every component, takes it away and mounts it again, so the flag
 * stayed false and the Tool insert did nothing after a file was chosen. An effect that clears such a flag in its
 * clean-up has to set it as well.
 */
const CLEARED_ONLY = /useEffect\(\s*\(\)\s*=>\s*\(\)\s*=>\s*\{?\s*(\w+)\.current\s*=\s*false\b/g;

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("flags that say a component is still mounted (#2752)", () => {
  it("finds the pattern that broke the Tool insert in the dev server", () => {
    expect("useEffect(() => () => { mountedRef.current = false; }, []);".match(CLEARED_ONLY)).toHaveLength(1);
    expect("useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);".match(CLEARED_ONLY)).toBeNull();
  });

  it("no effect only clears such a flag without setting it", () => {
    const files = sources(join(process.cwd(), "apps/web/src"));
    expect(files.length).toBeGreaterThan(100);
    const found = files.flatMap((file) => [...readFileSync(file, "utf8").matchAll(CLEARED_ONLY)].map((match) => `${file}: ${match[1]}`));
    expect(found).toEqual([]);
  });
});
