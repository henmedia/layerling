import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { signatureFromSerialized } from "@/lib/resourceSignature";
import { MAX_SKADIS_FILLET, MAX_SKADIS_ROUND } from "@/lib/skadisGeometry";

const SRC = join(process.cwd(), "apps/web/src");

/** The modules a file loads at once: its static imports and re-exports, those of types alone left out. */
function staticImports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const found: string[] = [];
  for (const match of text.matchAll(/^\s*(?:import|export)\s+(type\s+)?([^;]*?)\s+from\s+["']([^"']+)["']/gms)) {
    if (match[1]) continue;
    const names = match[2].trim();
    if (names.startsWith("{") && names.endsWith("}")) {
      const parts = names.slice(1, -1).split(",").map((part) => part.trim()).filter(Boolean);
      if (parts.length > 0 && parts.every((part) => part.startsWith("type "))) continue;
    }
    found.push(match[3]);
  }
  for (const match of text.matchAll(/^\s*import\s+["']([^"']+)["']/gm)) found.push(match[1]);
  return found;
}

function resolveModule(spec: string, from: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(candidate) && /\.(ts|tsx|mjs|js)$/.test(candidate)) return normalize(candidate);
  }
  return null;
}

/** Every module of the app the start page loads before anything is asked for, with the module that brought it. */
function startPageModules() {
  const entry = normalize(join(SRC, "app/page.tsx"));
  const broughtBy = new Map<string, string | null>([[entry, null]]);
  const queue = [entry];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const spec of staticImports(current)) {
      const target = resolveModule(spec, current);
      if (target && !broughtBy.has(target)) {
        broughtBy.set(target, current);
        queue.push(target);
      }
    }
  }
  return broughtBy;
}

describe("what the start page loads at once", () => {
  const modules = startPageModules();
  const chain = (file: string) => {
    const steps: string[] = [];
    for (let step: string | null | undefined = file; step; step = modules.get(step)) steps.push(step.slice(SRC.length + 1).replace(/\\/g, "/"));
    return steps.join(" <- ");
  };

  it("leaves the shapes, the history's rules and the editor's parts to be loaded when a design is read", () => {
    const heavy = [
      "lib/workplaneShapes.ts",
      "lib/editorHistory.ts",
      "lib/lylProject.ts",
      "lib/rulerDimensions.ts",
      "lib/gridfinityGeometry.ts",
      "lib/skadisGeometry.ts",
      "lib/threadGeometry.ts",
      "lib/textFonts.ts",
      "lib/pictureIcon.ts",
      "lib/cadMeshRelief.ts",
      "lib/placementWorkplane.ts",
      "lib/projectBackup.ts",
      "lib/designContent.ts",
      "components/StartPageSettings.tsx",
      "components/LayerlingEditor.tsx",
    ];
    // The walk itself found the page's modules: the settings it reads and the store of the framing square.
    expect(modules.size).toBeGreaterThan(50);
    expect(modules.has(normalize(join(SRC, "lib/workplaneSettings.ts")))).toBe(true);
    expect(modules.has(normalize(join(SRC, "lib/cornerRulerStore.ts")))).toBe(true);
    const reached = heavy.map((name) => normalize(join(SRC, name))).filter((file) => modules.has(file)).map(chain);
    expect(reached).toEqual([]);
  });

  it("loads neither three.js nor the ZIP code: the workplane's frame is plain numbers, a backup's ZIP comes when one is made or opened", () => {
    const packages = [...modules.keys()].flatMap((file) => staticImports(file).filter((spec) => /^(three|fflate)(\/|$)/.test(spec)).map((spec) => `${spec} <- ${chain(file)}`));
    expect(packages).toEqual([]);
  });

  it("makes an empty design's history step as the history's rules do", () => {
    // page.tsx (emptyProjectShapeCacheEntry) builds it so before the rules are loaded.
    expect({ shapes: [], selectedIds: [], ...signatureFromSerialized("[]") }).toEqual(editorHistoryEntry([], []));
  });

  it("keeps the Skadis limits that follow from the hook's measures", () => {
    expect(MAX_SKADIS_FILLET).toBe(2);
    expect(MAX_SKADIS_ROUND).toBe(1.5);
  });
});
