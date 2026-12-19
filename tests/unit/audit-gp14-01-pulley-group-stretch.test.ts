import { describe, expect, it } from "vitest";
import { withOwnSizeScaled } from "@/lib/alignSize";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeAsset(kind: "pulley" | "hinge", overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id: `test-${kind}`,
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  } as WorkplaneShape);
}

function stretchInGroup(shape: WorkplaneShape, fx: number, fy: number, fz: number): WorkplaneShape {
  const helper: WorkplaneShape = {
    id: "helper",
    name: "helper",
    kind: "box",
    color: "#888888",
    x: 200,
    z: 0,
    elevation: 0,
    width: 10,
    depth: 10,
    height: 10,
    size: 10,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
  } as WorkplaneShape;
  const group = groupedShape([shape, helper]);
  if (!group) throw new Error("groupedShape returned null");
  const stretched = canonicalizeShape({
    ...group,
    width: shapeWidth(group) * fx,
    depth: shapeDepth(group) * fz,
    height: group.height * fy,
    size: Math.max(shapeWidth(group) * fx, shapeDepth(group) * fz),
  });
  return restoreGroupedChildren(stretched)[0];
}

describe("pulleys restored from a stretched group (gp14-01)", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["GT2 pulley", {}],
    ["V-groove pulley", { pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveWidth: 6 }],
    ["round rope pulley", { pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4 }],
    ["turned GT2 pulley", { rotationX: 90 }],
  ])("matches scaleShapesByPercent(200) for %s", (_label, overrides) => {
    const start = makeAsset("pulley", overrides);
    const pct = scaleShapesByPercent([start], 200, "each", () => 2000);
    if (!pct.ok) throw new Error(pct.reason);
    const expected = canonicalizeShape({ ...start, ...pct.patches[0].patch } as WorkplaneShape);
    const restored = stretchInGroup(start, 2, 2, 2);

    expect(shapeWidth(restored)).toBeCloseTo(shapeWidth(expected), 4);
    expect(shapeDepth(restored)).toBeCloseTo(shapeDepth(expected), 4);
    expect(restored.height).toBeCloseTo(expected.height, 4);
    expect(restored.teeth).toBe(expected.teeth);
    expect(restored.pulleyBeltWidth).toBeCloseTo(expected.pulleyBeltWidth ?? 0, 4);
    if (expected.pulleyDiameter !== undefined) expect(restored.pulleyDiameter).toBeCloseTo(expected.pulleyDiameter, 4);
    if (expected.pulleyGrooveWidth !== undefined) expect(restored.pulleyGrooveWidth).toBeCloseTo(expected.pulleyGrooveWidth, 4);
    if (expected.pulleyRopeDiameter !== undefined) expect(restored.pulleyRopeDiameter).toBeCloseTo(expected.pulleyRopeDiameter, 4);
  });

  it("matches single-axis width and height scaling for GT2 and round pulleys", () => {
    for (const overrides of [
      {},
      { pulleyGroove: "round" as const, pulleyDiameter: 24, pulleyRopeDiameter: 4 },
    ]) {
      const start = makeAsset("pulley", overrides);
      const wideExpected = withOwnSizeScaled(start, "width", 2);
      const wideRestored = stretchInGroup(start, 2, 1, 1);
      expect(shapeWidth(wideRestored)).toBeCloseTo(shapeWidth(wideExpected), 4);
      expect(wideRestored.height).toBeCloseTo(wideExpected.height, 4);

      const tallExpected = withOwnSizeScaled(start, "height", 2);
      const tallRestored = stretchInGroup(start, 1, 2, 1);
      expect(tallRestored.height).toBeCloseTo(tallExpected.height, 4);
    }
  });

  it("leaves an unstretched pulley unchanged and still scales a hinge in a uniformly stretched group", () => {
    const pulley = makeAsset("pulley");
    const same = stretchInGroup(pulley, 1, 1, 1);
    expect(same.width).toBeCloseTo(pulley.width, 6);
    expect(same.height).toBeCloseTo(pulley.height, 6);
    expect(same.teeth).toBe(pulley.teeth);
    expect(same.elevation).toBeCloseTo(pulley.elevation ?? 0, 6);

    const hinge = makeAsset("hinge", { hingePinDiameter: 3, hingeLeafThickness: 1.2 });
    const stretchedHinge = stretchInGroup(hinge, 2, 2, 2);
    expect(stretchedHinge.hingePinDiameter).toBeCloseTo(6, 4);
    expect(stretchedHinge.hingeLeafThickness).toBeCloseTo(2.4, 4);
  });
});
