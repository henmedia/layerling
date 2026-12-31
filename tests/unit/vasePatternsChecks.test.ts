import { describe, expect, it, vi } from "vitest";
import { buildVase, normalizeParams, vaseChecks, lidSafeZoneTo } from "@/lib/vase/vase-geometry.mjs";

/*
 * Print-friendly vase reliefs and print checks (vase-patterns.mjs / vase-geometry.mjs).
 * Kept in its own file so it runs in parallel with vasePatterns.test.ts and vasePatternsBehavior.test.ts.
 */

vi.setConfig({ testTimeout: 120_000 });

describe("print-friendly reliefs", () => {
  /** The steepest a vase leans out over its heights between 5 mm and 170 mm (rise per mm), sampled round it. */
  function steepestOut(params: Record<string, unknown>) {
    const p = normalizeParams(params);
    const mesh = buildVase({ ...params, quality: "standard" });
    // Columns of the grid: the outer wall's vertices sorted by angle and height.
    const columns = new Map<number, Array<[number, number]>>();
    for (let i = 0; i < mesh.vertices.length; i += 3) {
      const z = mesh.vertices[i + 2];
      if (z < 5 || z > p.height - 10) continue;
      const angle = Math.round(Math.atan2(mesh.vertices[i + 1], mesh.vertices[i]) * 1e4);
      const list = columns.get(angle) ?? [];
      list.push([z, Math.hypot(mesh.vertices[i], mesh.vertices[i + 1])]);
      columns.set(angle, list);
    }
    let worst = 0;
    for (const list of columns.values()) {
      // Only the outer wall: the largest radius per height.
      const byZ = new Map<number, number>();
      for (const [z, r] of list) byZ.set(Math.round(z * 1000), Math.max(byZ.get(Math.round(z * 1000)) ?? 0, r));
      const rows = [...byZ.entries()].sort((a, b) => a[0] - b[0]);
      for (let k = 1; k < rows.length; k += 1) {
        const dz = (rows[k][0] - rows[k - 1][0]) / 1000;
        if (dz > 0.05) worst = Math.max(worst, (rows[k][1] - rows[k - 1][1]) / dz);
      }
    }
    return worst;
  }

  it("keeps the lower edges of leaves at 45 degrees or less, and they overhang without it", () => {
    const params = { profile: "zylinder", body: "voll", effect: "blaetter", reliefDepth: 2.4 };
    expect(steepestOut({ ...params, printFriendly: "nein" })).toBeGreaterThan(1.3);
    // 45 degrees is a rise of 1 per mm; between two rows of the grid it may come out a few degrees more.
    expect(steepestOut({ ...params, printFriendly: "ja" })).toBeLessThan(1.15);
  });
});

describe("print checks of a relief", () => {
  it("names lower edges that overhang, and stays quiet when print-friendly keeps them at 45 degrees", () => {
    const loud = vaseChecks({ profile: "zylinder", body: "hohl", effect: "blaetter", reliefDepth: 2.4, printFriendly: "nein" });
    expect(loud.some((note: string) => note.startsWith("Relief: Unterkanten"))).toBe(true);
    const quiet = vaseChecks({ profile: "zylinder", body: "hohl", effect: "blaetter", reliefDepth: 2.4, printFriendly: "ja" });
    expect(quiet.some((note: string) => note.startsWith("Relief: Unterkanten"))).toBe(false);
  });

  it("warns of pattern parts too fine to print", () => {
    const notes = vaseChecks({ profile: "flasche", effect: "wisp", patternCount: 40, patternGroup: 8 });
    expect(notes.some((note: string) => note.startsWith("Feine Musterteile"))).toBe(true);
    expect(vaseChecks({ profile: "zylinder", effect: "waben", patternCount: 8 }).some((note: string) => note.startsWith("Feine Musterteile"))).toBe(false);
  });

  it("suggests a smooth neck where a lid sits, and the range that keeps it smooth", () => {
    const safe = lidSafeZoneTo({ height: 180, lidMode: "stuelp", lidDepth: 12 });
    expect(safe).toBe(91);
    expect(lidSafeZoneTo({ lidMode: "keiner" })).toBeNull();
    const into = vaseChecks({ body: "hohl", effect: "waben", lidMode: "stuelp", zoneTo: 100 });
    expect(into.some((note: string) => note.startsWith("Das Muster reicht bis in den Hals"))).toBe(true);
    const clear = vaseChecks({ body: "hohl", effect: "waben", lidMode: "stuelp", zoneTo: safe });
    expect(clear.some((note: string) => note.startsWith("Das Muster reicht bis in den Hals"))).toBe(false);
  });
});
