import { basename } from "node:path";
import { describe, expect, it } from "vitest";
import { filesLoadedBy } from "../../scripts/start-page-sentences.mjs";

/*
 * The start page checks the saved settings of the shapes, and for their limits it loaded the whole arithmetic of them.
 * The limits of the largest are in files of their own (lib/brickLimits.ts and so on), which is all it needs.
 */
describe("the start page and the shapes' settings", () => {
  it("loads the shapes' limits, not their arithmetic", () => {
    const loaded = new Set(filesLoadedBy(["app/page.tsx", "app/layout.tsx", "app/error.tsx"]).map((file: string) => basename(file)));
    const arithmetic = ["brick.ts", "braille.ts", "pipeClampPlan.ts", "panelScale.ts", "shaftBore.ts", "latticeTower.ts", "houseRoof.ts", "workplaneGrid.ts", "cagedLadder.ts", "gratingPlatform.ts"];
    expect(arithmetic.filter((name) => loaded.has(name))).toEqual([]);
    for (const name of ["brickLimits.ts", "brailleLimits.ts", "pipeClampLimits.ts", "workplaneGridDefaults.ts"]) expect(loaded.has(name), name).toBe(true);
  });
});
