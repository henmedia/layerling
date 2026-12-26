import { readFileSync } from "node:fs";
import { join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { articulateSolid, automaticFoldJoints, DEFAULT_FLEXI_FOLD, FLEXI_DEFAULTS, normalizeFlexiOptions } from "@/lib/flexiJoints";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

describe("Audit gp35-21 (S4-H): folding flexi joints respect body height", () => {
  it("steps down on tooShort when joints are omitted on taller bodies", () => {
    const cases: Array<[number, number]> = [
      [16, 3],
      [19, 2],
      [20, 2],
      [25, 2],
      [30, 1],
    ];
    for (const [height, expected] of cases) {
      const box = runtime.Manifold.cube([120, height, 40], true).translate([0, height / 2, 0]);
      try {
        const result = articulateSolid(runtime, box, normalizeFlexiOptions({ bend: "fold", clearance: 0.4, swing: 45 }));
        if ("error" in result) throw new Error(`height ${height} failed: ${JSON.stringify(result.error)}`);
        expect(result.folds, `height=${height}`).toHaveLength(expected);
        expect(result.links).toHaveLength(expected + 1);
        result.links.forEach((link) => link.delete());
      } finally {
        box.delete();
      }
    }
  }, 30_000);

  it("suggests a joint count accepted by articulateSolid across heights 5 to 30", () => {
    // Without height, the legacy signature stays compatible.
    expect(automaticFoldJoints(55)).toBe(4);
    for (const height of [5, 7, 10, 16, 19, 20, 25, 30]) {
      const suggested = automaticFoldJoints(120, height, FLEXI_DEFAULTS.clearance, DEFAULT_FLEXI_FOLD);
      const box = runtime.Manifold.cube([120, height, 40], true).translate([0, height / 2, 0]);
      try {
        const result = articulateSolid(runtime, box, normalizeFlexiOptions({ bend: "fold", joints: suggested, clearance: 0.4, swing: 45 }));
        if ("error" in result) throw new Error(`height ${height} suggested ${suggested} failed: ${JSON.stringify(result.error)}`);
        expect(result.folds).toHaveLength(suggested);
        result.links.forEach((link) => link.delete());
      } finally {
        box.delete();
      }
    }
  }, 30_000);

  it("passes extent.y from FlexiPanel when switching to fold bend", () => {
    const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const extIdx = editor.indexOf("const flexiExtent = useCallback");
    expect(extIdx).toBeGreaterThan(-1);
    expect(editor.slice(extIdx, extIdx + 250)).toContain("y: bounds.maxY - bounds.minY");
    const idx = editor.indexOf("const turned = patch.bend && patch.bend !== current.bend");
    expect(idx).toBeGreaterThan(-1);
    expect(editor.slice(idx, idx + 350)).toContain("automaticFoldJoints(nextLength, extent.y");
  });
});
