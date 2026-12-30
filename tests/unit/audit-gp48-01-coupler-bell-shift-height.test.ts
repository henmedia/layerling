import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tubeBellPlan, tubeBellTogglePatch } from "@/lib/tubeBell";
import { resizeKeepingProportionsFromHeight } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

const PF_ASSET = toolbarShapeAssets.find((a) => a.kind === "pipeFitting")!;
const TUBE_ASSET = toolbarShapeAssets.find((a) => a.kind === "tube")!;

function dragItem(shape: WorkplaneShape) {
  return {
    id: shape.id,
    startShape: shape,
    startCenter: new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z),
  } as any;
}

describe("GP48-01: Shift+height drag (resizeKeepingProportionsFromHeight) on coupler and bell-end tube", () => {
  it("shrinks a coupler downward instead of blocking at scale 1.0 due to fixed width", () => {
    const base = makeShapeFromAsset(PF_ASSET, { x: 0, z: 0, elevation: 0 }, {});
    const coupler: WorkplaneShape = {
      ...base,
      ...pipeFittingResolvedPatch(base, {
        pipeFittingType: "coupler",
        pipeFittingEndALength: 60,
        pipeFittingEndBLength: 60,
        pipeFittingMiddleLength: 0,
      }),
    };
    const frame = selectionFrameForShapes([coupler], [coupler.id])!;
    const h0 = frame.max.y - frame.min.y;
    const patches = resizeKeepingProportionsFromHeight([dragItem(coupler)], frame, h0 * 0.5, false, 2000, 2000);
    const patch = patches?.find((entry) => entry.id === coupler.id)?.patch;
    expect(patch).toBeDefined();
    expect(patch!.height).toBeCloseTo(h0 * 0.5, 1);
    expect(patch!.width).toBeCloseTo(coupler.width, 3);
    expect(patch!.elevation ?? coupler.elevation ?? 0).toBeCloseTo(0, 3);
  });

  it("stops a bell-end tube at minHeight/minBoxWidth without pushing its bottom below the plate", () => {
    const base = makeShapeFromAsset(TUBE_ASSET, { x: 0, z: 0, elevation: 0 }, { width: 30, depth: 30, height: 50, bevel: 2 });
    const tube: WorkplaneShape = { ...base, ...tubeBellTogglePatch(base, "start", 0.2) };
    const plan = tubeBellPlan(tube);
    const frame = selectionFrameForShapes([tube], [tube.id])!;

    const patches = resizeKeepingProportionsFromHeight([dragItem(tube)], frame, 3, false, 2000, 2000);
    const patch = patches?.find((entry) => entry.id === tube.id)?.patch;
    expect(patch).toBeDefined();
    const after: WorkplaneShape = { ...tube, ...patch };
    expect(after.height).toBeGreaterThanOrEqual(plan.limits.minHeight - 1e-4);
    expect(after.width).toBeGreaterThanOrEqual(plan.limits.minBoxWidth - 1e-4);
    expect(after.elevation ?? 0).toBeGreaterThanOrEqual(-0.01);
  });
});
