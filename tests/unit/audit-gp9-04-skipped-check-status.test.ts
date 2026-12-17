import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { printCheckSummary } from "@/components/workplane/PrintCheckPanel";
import type { PrintCheckResult } from "@/lib/printCheck";

function basePrintCheckResult(overrides: Partial<PrintCheckResult> = {}): PrintCheckResult {
  return {
    nozzleMm: 0.4,
    minimumWallMm: 0.8,
    pieces: [],
    thinWalls: { places: [], positions: [], rays: 0 },
    wallTriangles: 100,
    overhang: { areaMm2: 0, angle: 45, steepestDegrees: null, bodies: 0, lowestY: null },
    openMeshes: [],
    unchecked: [],
    joined: true,
    ...overrides,
  };
}

describe("Audit gp9-04: check panels do not claim all-clear when part of the check was skipped", () => {
  it("PrintCheckPanel claims all-clear only when all checks ran and no bodies were skipped", () => {
    expect(printCheckSummary(basePrintCheckResult())).toContain("ready for the slicer");
    // Thin walls skipped (> triangle limit): must not claim all-clear.
    expect(printCheckSummary(basePrintCheckResult({ thinWalls: null, wallTriangles: 2_500_000 }))).toBeNull();
    // Unchecked bodies present: must not claim all-clear.
    expect(printCheckSummary(basePrintCheckResult({ unchecked: [{ id: "m1", name: "Broken mesh" }] }))).toBeNull();
    // Thin walls skipped + 1 warning in another check: total checks run is 4, not 5.
    const summary = printCheckSummary(basePrintCheckResult({
      thinWalls: null,
      wallTriangles: 2_500_000,
      overhang: { areaMm2: 12, angle: 45, steepestDegrees: 60, bodies: 1, lowestY: 5 },
    }));
    expect(summary).toContain("1");
    expect(summary).toContain("4");
    expect(summary).not.toContain("5");
  });

  it("LayerCheckPanel does not render the green all-clear banner when bodies were unchecked", () => {
    const source = fs.readFileSync(path.resolve("apps/web/src/components/workplane/LayerCheckPanel.tsx"), "utf8");
    expect(source).toContain("!all.length && !result.unchecked.length");
    expect(source).not.toContain('all.length ? t("layerCheck.summary", { problems: counts.problems, hints: counts.hints }) : t("layerCheck.noFindings")');
  });
});
