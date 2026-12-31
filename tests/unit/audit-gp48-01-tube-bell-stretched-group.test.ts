import { describe, expect, it } from "vitest";
import { groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tubeBellPlan, tubeBellTogglePatch, tubeHasActiveBell } from "@/lib/tubeBell";
import type { WorkplaneShape } from "@/types/layerling";

const TUBE_ASSET = toolbarShapeAssets.find((a) => a.kind === "tube")!;

function makeBellTube(): WorkplaneShape {
  const base = makeShapeFromAsset(TUBE_ASSET, { x: 0, z: 0, elevation: 0 }, { width: 30, depth: 30, height: 50, bevel: 2 });
  return { ...base, ...tubeBellTogglePatch(base, "start", 0.2) };
}

describe("GP48-01: tube with active bell end stays round and valid when ungrouped from a stretched group", () => {
  it("keeps bell active, round, and >= minHeight when group was stretched unevenly and shrunk below minHeight", () => {
    const tube = makeBellTube();
    const origPlan = tubeBellPlan(tube);
    expect(origPlan.active).toBe(true);

    const group: WorkplaneShape = {
      id: "grp-stretch",
      kind: "box",
      name: "Group",
      color: "#cccccc",
      x: 0,
      z: 0,
      elevation: 0,
      width: tube.width * 2, // 2x in X, 1x in Z
      depth: tube.depth,
      size: tube.width * 2,
      height: 8, // below minHeight (~13.53)
      rotation: 0,
      groupedShapes: [{ ...tube, x: 0, z: 0, elevation: 0 }],
    };

    expect(groupOpensAsDrawn(group)).toBe(false);
    const [restored] = restoreGroupedChildren(group);
    const plan = tubeBellPlan(restored);

    expect(Math.abs(restored.width - restored.depth)).toBeLessThan(1e-4);
    expect(restored.height).toBeGreaterThanOrEqual(origPlan.limits.minHeight - 1e-4);
    expect(plan.active).toBe(true);
    expect(plan.effectiveBellEnd).toBe("start");
    // It stood on the plate in the flat group, and stands there at its least height too.
    expect(restored.elevation).toBeCloseTo(0, 4);
  });

  it("clamps bell width to minBoxWidth when group is scaled down uniformly", () => {
    const tube = makeBellTube();
    const origPlan = tubeBellPlan(tube);

    const group: WorkplaneShape = {
      id: "grp-shrink",
      kind: "box",
      name: "Group",
      color: "#cccccc",
      x: 0,
      z: 0,
      elevation: 0,
      width: 4,
      depth: 4,
      size: 4,
      height: 5,
      rotation: 0,
      groupedShapes: [{ ...tube, x: 0, z: 0, elevation: 0 }],
    };

    const [restored] = restoreGroupedChildren(group);
    expect(tubeHasActiveBell(restored)).toBe(true);
    expect(restored.width).toBeGreaterThanOrEqual(origPlan.limits.minBoxWidth - 1e-4);
    expect(restored.depth).toBeCloseTo(restored.width, 4);
    expect(restored.height).toBeGreaterThanOrEqual(origPlan.limits.minHeight - 1e-4);
  });

  it("leaves a plain tube without bell end free to stretch oval as before", () => {
    const plain = makeShapeFromAsset(TUBE_ASSET, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20, bevel: 2 });
    const group: WorkplaneShape = {
      id: "grp-plain",
      kind: "box",
      name: "Group",
      color: "#cccccc",
      x: 0,
      z: 0,
      elevation: 0,
      width: 40,
      depth: 20,
      size: 40,
      height: 10,
      rotation: 0,
      groupedShapes: [{ ...plain, x: 0, z: 0, elevation: 0 }],
    };

    const [restored] = restoreGroupedChildren(group);
    expect(restored.width).toBeCloseTo(40, 3);
    expect(restored.depth).toBeCloseTo(20, 3);
    expect(restored.height).toBeCloseTo(10, 3);
  });
});
