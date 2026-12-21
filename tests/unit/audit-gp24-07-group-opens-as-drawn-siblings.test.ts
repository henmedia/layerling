import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { groupOpensAsDrawn, groupedShape, restoreGroupedChildren, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function makeBox(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 10,
    size: 20,
    rotation: 0,
    ...overrides,
  });
}

function fromAsset(assetId: string, id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === assetId);
  if (!asset) throw new Error(`Missing library asset ${assetId}`);
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  });
}

describe("Audit gp24-07: groupOpensAsDrawn keeps resized groups with clamped or round-only parametric parts intact", () => {
  it("keeps control cases open as drawn (unresized groups, uniformly scaled round parts, height-stretched thread, stretched cylinder)", () => {
    const threadGroup = groupedShape([fromAsset("thread", "t1"), makeBox("lug", { x: 25, width: 10, depth: 10 })])!;
    const heightStretchedThread = canonicalizeShape({ ...threadGroup, height: threadGroup.height * 1.5 });
    expect(groupOpensAsDrawn(threadGroup)).toBe(true);
    expect(groupOpensAsDrawn(heightStretchedThread)).toBe(true);

    const gear = fromAsset("gear", "g1", { gearProfile: "involute" });
    const gearGroup = groupedShape([gear, makeBox("lug", { x: 40, width: 10, depth: 10 })])!;
    const uniformGear = canonicalizeShape({
      ...gearGroup,
      width: shapeWidth(gearGroup) * 1.5,
      depth: shapeDepth(gearGroup) * 1.5,
      height: gearGroup.height * 1.5,
      size: shapeWidth(gearGroup) * 1.5,
    });
    expect(groupOpensAsDrawn(gearGroup)).toBe(true);
    expect(groupOpensAsDrawn(uniformGear)).toBe(true);

    // Cylinder stretched unevenly becomes an ellipse in restoreGroupedChildren, so it still opens as drawn.
    const cyl = canonicalizeShape({
      id: "c1",
      name: "c1",
      kind: "cylinder",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 10,
      size: 20,
      rotation: 0,
    });
    const cylGroup = groupedShape([cyl, makeBox("lug", { x: 25, width: 10, depth: 10 })])!;
    const ovalCylGroup = canonicalizeShape({ ...cylGroup, width: shapeWidth(cylGroup) * 1.5, size: shapeWidth(cylGroup) * 1.5 });
    expect(groupOpensAsDrawn(ovalCylGroup)).toBe(true);

    // Uniformly scaled GT2 pulley and rope pulley keep opening as drawn despite integer tooth snapping (<= 0.32 mm).
    const gt2Group = groupedShape([fromAsset("pulley", "pl-u"), makeBox("lug", { x: 40, width: 10, depth: 10 })])!;
    for (const factor of [0.7, 1.021, 1.1, 1.5]) {
      const scaled = canonicalizeShape({
        ...gt2Group,
        width: shapeWidth(gt2Group) * factor,
        depth: shapeDepth(gt2Group) * factor,
        height: gt2Group.height * factor,
        size: shapeWidth(gt2Group) * factor,
      });
      expect(groupOpensAsDrawn(scaled), `GT2 uniform x${factor}`).toBe(true);
    }

    const ropeGroup = groupedShape([fromAsset("ropePulley", "rp-u"), makeBox("lug", { x: 50, width: 10, depth: 10 })])!;
    for (const factor of [0.7, 1.1, 1.5]) {
      const scaled = canonicalizeShape({
        ...ropeGroup,
        width: shapeWidth(ropeGroup) * factor,
        depth: shapeDepth(ropeGroup) * factor,
        height: ropeGroup.height * factor,
        size: shapeWidth(ropeGroup) * factor,
      });
      expect(groupOpensAsDrawn(scaled), `ropePulley uniform x${factor}`).toBe(true);
    }
  });

  it("keeps resized groups closed when canonicalizeShape snaps or clamps thread, gridfinity, pipeClamp, or pulley", () => {
    // Thread stretched unevenly in X vs Z: threadFootprintPatch forces it circular instead of oval.
    const threadBase = groupedShape([fromAsset("thread", "t1"), makeBox("lug", { x: 25, width: 10, depth: 10 })])!;
    const unevenThread = canonicalizeShape({
      ...threadBase,
      width: shapeWidth(threadBase) * 1.6,
      size: shapeWidth(threadBase) * 1.6,
    });
    expect(groupOpensAsDrawn(unevenThread)).toBe(false);

    // Thread scaled uniformly below minimum diameter: canonicalizeShape clamps it to min diameter.
    const tinyThread = canonicalizeShape({
      ...threadBase,
      width: shapeWidth(threadBase) * 0.05,
      depth: shapeDepth(threadBase) * 0.05,
      height: threadBase.height * 0.05,
      size: shapeWidth(threadBase) * 0.05,
    });
    expect(groupOpensAsDrawn(tinyThread)).toBe(false);

    // Gridfinity bin stretched off the 42 mm grid: canonicalizeShape snaps width/depth back to whole units.
    const binBase = groupedShape([fromAsset("gridfinity", "gf1", { gridfinityType: "bin" }), makeBox("lug", { x: 50, width: 10, depth: 10 })])!;
    const stretchedBin = canonicalizeShape({
      ...binBase,
      width: shapeWidth(binBase) * 1.35,
      depth: shapeDepth(binBase) * 1.35,
      size: shapeWidth(binBase) * 1.35,
    });
    expect(groupOpensAsDrawn(stretchedBin)).toBe(false);

    // Pipe clamp stretched in X/Z: canonicalizeShape resets width/depth from pipeClampPlan.
    const clampBase = groupedShape([fromAsset("pipeClamp", "pc1"), makeBox("lug", { x: 40, width: 10, depth: 10 })])!;
    const stretchedClamp = canonicalizeShape({
      ...clampBase,
      width: shapeWidth(clampBase) * 1.5,
      depth: shapeDepth(clampBase) * 1.5,
      size: shapeWidth(clampBase) * 1.5,
    });
    expect(groupOpensAsDrawn(stretchedClamp)).toBe(false);

    // Pulley stretched unevenly in X vs Z or scaled down into minimum clamps stays closed.
    const pulleyBase = groupedShape([fromAsset("pulley", "pl1"), makeBox("lug", { x: 40, width: 10, depth: 10 })])!;
    const unevenPulley = canonicalizeShape({
      ...pulleyBase,
      width: shapeWidth(pulleyBase) * 1.5,
      size: shapeWidth(pulleyBase) * 1.5,
    });
    expect(groupOpensAsDrawn(unevenPulley)).toBe(false);

    const clampedPulley = canonicalizeShape({
      ...pulleyBase,
      width: shapeWidth(pulleyBase) * 0.5,
      depth: shapeDepth(pulleyBase) * 0.5,
      height: pulleyBase.height * 0.5,
      size: shapeWidth(pulleyBase) * 0.5,
    });
    expect(groupOpensAsDrawn(clampedPulley)).toBe(false);

    // Rope pulley stretched unevenly in X or Y stays closed.
    const ropeBase = groupedShape([fromAsset("ropePulley", "rp1"), makeBox("lug", { x: 50, width: 10, depth: 10 })])!;
    const unevenRope = canonicalizeShape({
      ...ropeBase,
      width: shapeWidth(ropeBase) * 1.5,
      size: shapeWidth(ropeBase) * 1.5,
    });
    expect(groupOpensAsDrawn(unevenRope)).toBe(false);

    // Sliced cylinder cannot convert to ellipse in restoreGroupedChildren, so uneven stretch stays closed.
    const slicedCyl = canonicalizeShape({
      id: "sc1",
      name: "sc1",
      kind: "cylinder",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 10,
      size: 20,
      rotation: 0,
      cylinderAngle: 180,
    });
    const slicedBase = groupedShape([slicedCyl, makeBox("lug", { x: 25, width: 10, depth: 10 })])!;
    const unevenSliced = canonicalizeShape({
      ...slicedBase,
      width: shapeWidth(slicedBase) * 1.5,
      size: shapeWidth(slicedBase) * 1.5,
    });
    expect(groupOpensAsDrawn(unevenSliced)).toBe(false);
  });

  it("keeps unevenly stretched groups closed for round-only shapes (gear, star, knurl, hirth) that cannot become ovals", () => {
    for (const [assetId, overrides] of [
      ["gear", { gearProfile: "involute" as const }],
      ["star", {}],
      ["knurl", {}],
      ["hirth", {}],
    ] as const) {
      const part = fromAsset(assetId, `${assetId}-1`, overrides);
      const base = groupedShape([part, makeBox("lug", { x: 45, width: 10, depth: 10 })])!;
      const uneven = canonicalizeShape({
        ...base,
        width: shapeWidth(base) * 1.6,
        size: shapeWidth(base) * 1.6,
      });
      // Confirm restoreGroupedChildren really forces width === depth instead of the stretched oval.
      const restored = restoreGroupedChildren(uneven)[0];
      expect(shapeWidth(restored)).toBeCloseTo(shapeDepth(restored), 4);
      expect(groupOpensAsDrawn(uneven), assetId).toBe(false);
    }
  });

  it("stays single-level on nested groups (does not recurse into nested groups)", () => {
    const inner = groupedShape([fromAsset("thread", "t1"), makeBox("lug", { x: 25, width: 10, depth: 10 })])!;
    const outer = groupedShape([inner, makeBox("base", { x: -45 })])!;
    const stretchedOuter = canonicalizeShape({
      ...outer,
      width: shapeWidth(outer) * 1.4,
      size: shapeWidth(outer) * 1.4,
    });
    expect(groupOpensAsDrawn(stretchedOuter)).toBe(true);
    const edgeParts = restoreGroupedChildrenForEdges(stretchedOuter).map((entry) => entry.shape);
    expect(edgeParts).toHaveLength(2);
    const basePart = edgeParts.find((part) => part.kind === "box" && !part.groupedShapes?.length);
    const innerPart = edgeParts.find((part) => Boolean(part.groupedShapes?.length));
    expect(basePart).toBeDefined();
    expect(innerPart).toBeDefined();
    expect(groupOpensAsDrawn(innerPart!)).toBe(false);
  });
});
