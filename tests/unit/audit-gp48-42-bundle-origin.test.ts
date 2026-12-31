import { describe, expect, it } from "vitest";
import { expandBundles, exportBundleOriginOf, visibleExportShapes } from "@/lib/editorBooleans";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { pipeTestRingsShape } from "@/lib/pipeTestRings";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

function makeTestRingsBundle() {
  const asset = libraryShapeAssets.find((entry) => entry.id === "pipeFitting")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
  const fitting = canonicalizeShape({
    ...base,
    ...pipeFittingResolvedPatch(base, {
      pipeFittingType: "elbow",
      pipeFittingAngle: 135,
      pipeFittingEndADiameter: 25,
      pipeFittingEndBDiameter: 20,
      pipeFittingEndACentre: 35,
      pipeFittingEndBCentre: 30,
    }),
  });
  return canonicalizeShape(pipeTestRingsShape(fitting));
}

describe("audit gp48-42: resized bundle parts keep exportBundleOrigin", () => {
  it("omits exportBundleOrigin for an unresized bundle", () => {
    const bundle = makeTestRingsBundle();
    expect(bundle.groupOperation).toBe("bundle");
    const parts = expandBundles([bundle]);
    expect(parts.length).toBe(2);
    for (const part of parts) {
      expect(exportBundleOriginOf(part)).toBeUndefined();
    }
  });

  it("attaches exportBundleOrigin with child, bundle, and stretch for a resized bundle", () => {
    const bundle = makeTestRingsBundle();
    const scaledResult = scaleShapesByPercent([bundle], 120, "each", () => 1000);
    expect(scaledResult.ok).toBe(true);
    if (!scaledResult.ok) return;
    const scaled = canonicalizeShape({ ...bundle, ...scaledResult.patches[0]!.patch });

    const { visible } = visibleExportShapes([scaled], { keepExact: true });
    expect(visible.length).toBe(2);
    for (let i = 0; i < visible.length; i++) {
      const origin = exportBundleOriginOf(visible[i]!);
      expect(origin).toBeDefined();
      expect(origin!.group).toBe(scaled);
      expect(origin!.part).toBe(scaled.groupedShapes![i]);
      expect(origin!.stretch[0]).toBeCloseTo(1.2, 4);
      expect(origin!.stretch[1]).toBeCloseTo(1.2, 4);
      expect(origin!.stretch[2]).toBeCloseTo(1.2, 4);
    }
  });
});
