import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { groupOpensAsDrawn, groupedShape, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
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

function makeBearing(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    bearingOuterDiameter: 40,
    bearingBore: 12,
    bearingWidth: 10,
    width: 40,
    depth: 40,
    height: 10,
    size: 40,
    ...overrides,
  });
}

function makeOpenPatternBoard(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    width: 160,
    height: 120,
    depth: 13,
    size: 160,
    skadisBoard: 5,
    skadisBoardPattern: "voronoi",
    skadisPatternRib: 2.5,
    ...overrides,
  });
}

describe("Audit gp23-07: groupOpensAsDrawn keeps resized bearing and clamped Wall-System groups intact", () => {
  it("opens unresized groups with a bearing or open-pattern board as before (control case)", () => {
    const bearingGroup = groupedShape([makeBearing("b1"), makeBox("side", { x: 30, width: 10, depth: 10 })])!;
    const skadisGroup = groupedShape([makeOpenPatternBoard("sk1"), makeBox("tab", { x: 95, width: 10, depth: 10 })])!;
    const plainStretched = (() => {
      const g = groupedShape([makeBox("p1"), makeBox("p2", { x: 30, hole: true })])!;
      return canonicalizeShape({ ...g, width: shapeWidth(g) * 1.5, size: shapeWidth(g) * 1.5 });
    })();

    expect(groupOpensAsDrawn(bearingGroup)).toBe(true);
    expect(groupOpensAsDrawn(skadisGroup)).toBe(true);
    expect(groupOpensAsDrawn(plainStretched)).toBe(true);
  });

  it("keeps a resized group containing a bearing closed when stretched unevenly, scaled uniformly, or scaled below limits", () => {
    const base = groupedShape([makeBearing("b1"), makeBox("side", { x: 30, width: 10, depth: 10 })])!;

    const uneven = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 1.5,
      size: shapeWidth(base) * 1.5,
    });
    expect(groupOpensAsDrawn(uneven)).toBe(false);

    const uniformUp = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 1.5,
      depth: shapeDepth(base) * 1.5,
      height: base.height * 1.5,
      size: shapeWidth(base) * 1.5,
    });
    expect(groupOpensAsDrawn(uniformUp)).toBe(false);

    const smallClamped = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 0.2,
      depth: shapeDepth(base) * 0.2,
      height: base.height * 0.2,
      size: shapeWidth(base) * 0.2,
    });
    expect(groupOpensAsDrawn(smallClamped)).toBe(false);

    // Nested inside another group, restoreGroupedChildrenForEdges keeps the stretched bearing group whole.
    const outer = groupedShape([uneven, makeBox("plate", { x: 100 })])!;
    const edgeParts = restoreGroupedChildrenForEdges(outer).map((entry) => entry.shape);
    expect(edgeParts).toHaveLength(2);
    expect(edgeParts.some((part) => Boolean(part.groupedShapes?.length))).toBe(true);
  });

  it("opens a stretched outer group one level at a time for the edge tool: base box stays exact while nested bearing inner group stays whole", () => {
    const inner = groupedShape([makeBearing("b1"), makeBox("lug", { x: 25, width: 10, depth: 10 })])!;
    const outer = groupedShape([inner, makeBox("base", { x: -40 })])!;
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
    expect(basePart!.importedMesh).toBeUndefined();
    expect(shapeWidth(basePart!)).toBeCloseTo(28, 4);
    expect(innerPart).toBeDefined();
    expect(groupOpensAsDrawn(innerPart!)).toBe(false);
  });

  it("matches main for a stretched outer group containing a nested Slot Peg group", () => {
    const pegAsset = libraryShapeAssets.find((entry) => entry.id === "skadisRailPeg")!;
    const peg = canonicalizeShape({ ...makeShapeFromAsset(pegAsset, 0, 0), id: "peg1", x: 0, z: 0, elevation: 0 });
    const inner = groupedShape([peg, makeBox("lug", { x: 25, width: 10, depth: 10 })])!;
    const outer = groupedShape([inner, makeBox("base", { x: -40 })])!;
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
    expect(basePart!.importedMesh).toBeUndefined();
    expect(innerPart).toBeDefined();
    expect(groupOpensAsDrawn(innerPart!)).toBe(false);
  });

  it("keeps a resized group containing an open-pattern Wall-System board closed when scaling clamps its dimensions", () => {
    const base = groupedShape([makeOpenPatternBoard("sk1"), makeBox("tab", { x: 95, width: 10, depth: 10 })])!;

    // 10% asks for 16x12x1.3 -> canonicalizeShape would clamp to 30x30x5.
    const tiny = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 0.1,
      depth: shapeDepth(base) * 0.1,
      height: base.height * 0.1,
      size: shapeWidth(base) * 0.1,
    });
    expect(groupOpensAsDrawn(tiny)).toBe(false);

    // 30% asks for 48x36x3.9 -> depth would clamp to skadisBoard (5 mm).
    const depthClamped = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 0.3,
      depth: shapeDepth(base) * 0.3,
      height: base.height * 0.3,
      size: shapeWidth(base) * 0.3,
    });
    expect(groupOpensAsDrawn(depthClamped)).toBe(false);
  });
});
