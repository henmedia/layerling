import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Issue #2752: a panel kept a flag "still open" that started as true and was only ever set to false, when the panel
 * closed. The dev server (React strict mode) mounts every component, takes it away and mounts it again, so the flag
 * stayed false and the Tool insert did nothing after a file was chosen. An effect that turns such a flag over in its
 * clean-up has to set it back when it runs.
 */

/** The text of every useEffect and useLayoutEffect call, from its opening to its closing bracket. */
function effects(source: string) {
  return [...source.matchAll(/\buse(?:Layout)?Effect\(/g)].map((match) => {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    while (end < source.length && depth > 0) {
      if (source[end] === "(") depth += 1;
      else if (source[end] === ")") depth -= 1;
      end += 1;
    }
    return source.slice(start, end);
  });
}

/** Flags (`useRef(true)` or `useRef(false)`) that a clean-up turns over and no effect body sets back. */
function flagsLeftOver(source: string) {
  const code = source.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, "$1");
  const blocks = effects(code).map((effect) => {
    const cleanup = /^\s*\(\)\s*=>\s*\(\)\s*=>|\breturn\s*\(\)\s*=>/.exec(effect);
    return cleanup ? { body: effect.slice(0, cleanup.index), cleanup: effect.slice(cleanup.index) } : { body: effect, cleanup: "" };
  });
  return [...code.matchAll(/\bconst (\w+) = useRef(?:<boolean>)?\((true|false)\)/g)]
    .filter(([, name, start]) => {
      const turned = new RegExp(`\\b${name}\\.current = ${start === "true" ? "false" : "true"}\\b`);
      const setBack = new RegExp(`\\b${name}\\.current = ${start}\\b`);
      return blocks.some(({ cleanup }) => turned.test(cleanup)) && !blocks.some(({ body }) => setBack.test(body));
    })
    .map(([, name]) => name);
}

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("flags that say a component is still mounted (#2752)", () => {
  const open = "const openRef = useRef(true);\n";
  const gone = "const goneRef = useRef(false);\n";

  it.each([
    ["a clean-up alone", `${open}useEffect(() => () => { openRef.current = false; }, []);`],
    ["a returned clean-up", `${open}useEffect(() => { return () => { openRef.current = false; }; }, []);`],
    ["not the clean-up's first step", `${open}useEffect(() => () => {\n  // Late answers are dropped.\n  runRef.current += 1;\n  openRef.current = false;\n}, []);`],
    ["a layout effect", `${open}useLayoutEffect(() => () => { openRef.current = false; }, []);`],
    ["a flag the other way round", `${gone}useEffect(() => () => { goneRef.current = true; }, []);`],
  ])("finds %s", (_name, source) => {
    expect(flagsLeftOver(source)).toHaveLength(1);
  });

  it.each([
    ["a flag set on mount", `${open}useEffect(() => { openRef.current = true; return () => { openRef.current = false; }; }, []);`],
    ["the other way round, set on mount", `${gone}useEffect(() => { goneRef.current = false; return () => { goneRef.current = true; }; }, []);`],
    ["a clean-up that puts back the first value", `${gone}useEffect(() => () => { goneRef.current = false; }, []);`],
  ])("leaves alone %s", (_name, source) => {
    expect(flagsLeftOver(source)).toEqual([]);
  });

  it("no component leaves such a flag turned over", () => {
    const files = sources(join(process.cwd(), "apps/web/src"));
    expect(files.length).toBeGreaterThan(100);
    expect(files.flatMap((file) => flagsLeftOver(readFileSync(file, "utf8")).map((name) => `${file}: ${name}`))).toEqual([]);
  });
});
