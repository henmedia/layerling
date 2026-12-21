import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { sizedShapesForSelection, withOwnSizeScaled } from "@/lib/alignSize";
import { meshAabb } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { curvedTextPatch } from "@/lib/textGeometry";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function box(id: string, x: number, z: number, width: number, depth = 10, height = 10, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#888888",
    x,
    z,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    ...extra,
  } as WorkplaneShape);
}

function skadisBoard(id: string, x: number, z: number, width = 200, height = 200, depth = 13): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }),
    id,
    width,
    height,
    depth,
    size: Math.max(width, depth),
  } as WorkplaneShape);
}

function gridfinityBin(id: string, x: number, z: number, unitsX: number, unitsZ: number): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }, { width: unitsX * 42 - 0.5, depth: unitsZ * 42 - 0.5 }),
    id,
  } as WorkplaneShape);
}

function gt2Pulley(id: string, x: number, z: number, teeth = 20): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pulley")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }, { teeth }),
    id,
  } as WorkplaneShape);
}

function bearing(id: string, x: number, z: number, outerDiameter = 22): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }, { bearingOuterDiameter: outerDiameter }),
    id,
  } as WorkplaneShape);
}

function threadRod(id: string, x: number, z: number, diameter = 10): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }, { threadDiameter: diameter }),
    id,
  } as WorkplaneShape);
}

function curvedText(id: string, x: number, z: number, text = "HELLO"): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "text")!;
  const straight = canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }, { text }),
    id,
  } as WorkplaneShape);
  return canonicalizeShape({
    ...straight,
    ...curvedTextPatch(straight, { textCurved: true }),
  } as WorkplaneShape);
}

function toolbarShape(kind: "cylinder" | "polygon" | "star", id: string, x: number, z: number): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }),
    id,
  } as WorkplaneShape);
}

const byId = (shapes: WorkplaneShape[], id: string) => shapes.find((shape) => shape.id === id)!;

describe("Audit gp24-06: alignSize clamping and anchoring", () => {
  it("does not scale the orthogonal horizontal axis when a Skadis board or Gridfinity bin clamps/snaps", () => {
    // Skadis board 200 x 13 x 200 scaled to width 20 clamps width to 30; its 13 mm depth must stay intact.
    const board = skadisBoard("board", 0, 0, 200, 200, 13);
    const scaledBoard = withOwnSizeScaled(board, "width", 20 / 200);
    expect(shapeWidth(scaledBoard)).toBeCloseTo(30, 5);
    expect(shapeDepth(scaledBoard)).toBeCloseTo(13, 5);

    // Same through sizedShapesForSelection (center dot to a 20 mm anchor).
    const anchorSmall = box("anchor", 200, 0, 20);
    const alignedBoard = byId(
      sizedShapesForSelection([board, anchorSmall], ["board", "anchor"], [board, anchorSmall], "anchor", "x", "center", null).nextShapes,
      "board",
    );
    expect(shapeWidth(alignedBoard)).toBeCloseTo(30, 5);
    expect(shapeDepth(alignedBoard)).toBeCloseTo(13, 5);

    // Gridfinity 2x3 bin (83.5 x 125.5) aligned on X toward 55 mm snaps X to 1 unit (41.5), Z must stay 3 units (125.5).
    const bin = gridfinityBin("bin", 0, 0, 2, 3);
    const anchorBin = box("anchor-bin", 200, 0, 55);
    const alignedBin = byId(
      sizedShapesForSelection([bin, anchorBin], ["bin", "anchor-bin"], [bin, anchorBin], "anchor-bin", "x", "center", null).nextShapes,
      "bin",
    );
    expect(shapeWidth(alignedBin)).toBeCloseTo(41.5, 4);
    expect(shapeDepth(alignedBin)).toBeCloseTo(shapeDepth(bin), 4);
  });

  it("still scales a thread uniformly when one horizontal axis is aligned (control case)", () => {
    const rod = threadRod("rod", 0, 0, 10);
    const anchor = box("anchor", 80, 0, 20);
    const aligned = byId(
      sizedShapesForSelection([rod, anchor], ["rod", "anchor"], [rod, anchor], "anchor", "x", "center", null).nextShapes,
      "rod",
    );
    expect(shapeWidth(aligned)).toBeCloseTo(20, 2);
    expect(shapeDepth(aligned)).toBeCloseTo(20, 2);
  });

  it("keeps the fixed max side anchored when target is 'min' and the shape clamps or snaps", () => {
    // Skadis board spans x = 0..200; anchor minX is 180 -> wanted range 180..200 (20 mm), board clamps to 30 mm.
    // The fixed right side (maxX = 200) must stay at 200 (board spans 170..200), not detach to 180..210.
    const board = skadisBoard("board", 100, 0, 200, 200, 13);
    const anchor = box("anchor", 190, 60, 20); // minX = 180, maxX = 200
    const res = sizedShapesForSelection([board, anchor], ["board", "anchor"], [board, anchor], "anchor", "x", "min", null);
    const after = byId(res.nextShapes, "board");
    const aabb = meshAabb(after);
    expect(aabb.maxX).toBeCloseTo(200, 3);
    expect(aabb.minX).toBeCloseTo(170, 3);
    expect(shapeDepth(after)).toBeCloseTo(13, 5);

    // Bearing spans x = 0..22; anchor minX is 18 -> wanted range 18..22 (4 mm), bearing clamps to min OD 8 mm.
    // Fixed maxX = 22 must stay at 22 (bearing spans 14..22), not shift to 18..26.
    const brg = bearing("brg", 11, 0, 22);
    const brgAnchor = box("brg-anchor", 20, 40, 4); // minX = 18, maxX = 22
    const brgRes = sizedShapesForSelection([brg, brgAnchor], ["brg", "brg-anchor"], [brg, brgAnchor], "brg-anchor", "x", "min", null);
    const brgAfter = byId(brgRes.nextShapes, "brg");
    expect(meshAabb(brgAfter).maxX).toBeCloseTo(22, 2);
    expect(meshAabb(brgAfter).minX).toBeCloseTo(14, 2);
  });

  it("keeps the shape centered on its own middle when target is 'center' and the shape clamps or snaps", () => {
    // GT2 pulley at x = -20 aligned to 35 mm anchor snaps to discrete teeth (~35.something != 35); its center must stay at x = -20.
    const pulley = gt2Pulley("pulley", -20, 5, 20);
    const anchor = box("anchor", 40, 0, 35);
    const res = sizedShapesForSelection([pulley, anchor], ["pulley", "anchor"], [pulley, anchor], "anchor", "x", "center", null);
    const after = byId(res.nextShapes, "pulley");
    const aabb = meshAabb(after);
    expect((aabb.minX + aabb.maxX) / 2).toBeCloseTo(-20, 3);
    expect(after.x).toBeCloseTo(-20, 3);

    // Bearing at x = 15 aligned to 4 mm anchor clamps to 8 mm; its center must stay at x = 15 (11..19), not shift to 17.
    const brg = bearing("brg", 15, 0, 22);
    const smallAnchor = box("small", 50, 0, 4);
    const brgRes = sizedShapesForSelection([brg, smallAnchor], ["brg", "small"], [brg, smallAnchor], "small", "x", "center", null);
    const brgAfter = byId(brgRes.nextShapes, "brg");
    expect(brgAfter.x).toBeCloseTo(15, 3);
    expect(meshAabb(brgAfter).minX).toBeCloseTo(11, 2);
    expect(meshAabb(brgAfter).maxX).toBeCloseTo(19, 2);
  });

  it("keeps target 'max' anchoring identical when clamped (fixed min side stays put)", () => {
    const brg = bearing("brg", 11, 0, 22); // 0..22
    const anchor = box("anchor", 2, 40, 4); // 0..4, maxX = 4 -> wanted 0..4, clamps to 8 mm -> 0..8
    const res = sizedShapesForSelection([brg, anchor], ["brg", "anchor"], [brg, anchor], "anchor", "x", "max", null);
    const after = byId(res.nextShapes, "brg");
    expect(meshAabb(after).minX).toBeCloseTo(0, 2);
    expect(meshAabb(after).maxX).toBeCloseTo(8, 2);
  });

  it("scales curved text via the both-ways fallback and matches main on box, cylinder, polygon, and star controls", () => {
    // Curved "HELLO" grows along X on center, max, and min targets instead of being skipped.
    const label = curvedText("label", 0, 0, "HELLO");
    const labelBefore = meshAabb(label);
    const anchor = box("anchor", 200, 0, 200); // spans 100..300

    const centerRes = sizedShapesForSelection([label, anchor], ["label", "anchor"], [label, anchor], "anchor", "x", "center", null);
    expect(centerRes.resized).toBe(1);
    expect(centerRes.skipped).toBe(0);
    const centerLabel = byId(centerRes.nextShapes, "label");
    const centerBox = meshAabb(centerLabel);
    expect(centerBox.maxX - centerBox.minX).toBeCloseTo(200, 0);
    expect((centerBox.minX + centerBox.maxX) / 2).toBeCloseTo((labelBefore.minX + labelBefore.maxX) / 2, 1);

    const maxRes = sizedShapesForSelection([label, anchor], ["label", "anchor"], [label, anchor], "anchor", "x", "max", null);
    expect(maxRes.resized).toBe(1);
    expect(maxRes.skipped).toBe(0);
    const maxBox = meshAabb(byId(maxRes.nextShapes, "label"));
    expect(maxBox.minX).toBeCloseTo(labelBefore.minX, 1);
    expect(maxBox.maxX).toBeCloseTo(300, 0);

    const leftAnchor = box("left-anchor", -200, 0, 200); // spans -300..-100
    const minRes = sizedShapesForSelection([label, leftAnchor], ["label", "left-anchor"], [label, leftAnchor], "left-anchor", "x", "min", null);
    expect(minRes.resized).toBe(1);
    expect(minRes.skipped).toBe(0);
    const minBox = meshAabb(byId(minRes.nextShapes, "label"));
    expect(minBox.maxX).toBeCloseTo(labelBefore.maxX, 1);
    expect(minBox.minX).toBeCloseTo(-300, 0);

    // Controls matching main: box and polygon stretch one axis; cylinder and star stay round.
    const ctrlAnchor = box("ctrl-anchor", 100, 0, 60); // spans 70..130
    const ctrlBox = box("ctrl-box", 0, 0, 20, 12, 10);
    const ctrlBoxAfter = byId(sizedShapesForSelection([ctrlBox, ctrlAnchor], ["ctrl-box", "ctrl-anchor"], [ctrlBox, ctrlAnchor], "ctrl-anchor", "x", "center", null).nextShapes, "ctrl-box");
    expect(shapeWidth(ctrlBoxAfter)).toBeCloseTo(60, 4);
    expect(shapeDepth(ctrlBoxAfter)).toBeCloseTo(12, 4);

    const ctrlPoly = toolbarShape("polygon", "ctrl-poly", 0, 0);
    const polyDepthBefore = shapeDepth(ctrlPoly);
    const ctrlPolyAfter = byId(sizedShapesForSelection([ctrlPoly, ctrlAnchor], ["ctrl-poly", "ctrl-anchor"], [ctrlPoly, ctrlAnchor], "ctrl-anchor", "x", "center", null).nextShapes, "ctrl-poly");
    expect(meshAabb(ctrlPolyAfter).maxX - meshAabb(ctrlPolyAfter).minX).toBeCloseTo(60, 2);
    expect(shapeDepth(ctrlPolyAfter)).toBeCloseTo(polyDepthBefore, 4);

    const ctrlCyl = toolbarShape("cylinder", "ctrl-cyl", 0, 0);
    const ctrlCylAfter = byId(sizedShapesForSelection([ctrlCyl, ctrlAnchor], ["ctrl-cyl", "ctrl-anchor"], [ctrlCyl, ctrlAnchor], "ctrl-anchor", "x", "center", null).nextShapes, "ctrl-cyl");
    expect(meshAabb(ctrlCylAfter).maxX - meshAabb(ctrlCylAfter).minX).toBeCloseTo(60, 2);
    expect(shapeDepth(ctrlCylAfter)).toBeCloseTo(shapeWidth(ctrlCylAfter), 6);

    const ctrlStar = toolbarShape("star", "ctrl-star", 0, 0);
    const ctrlStarAfter = byId(sizedShapesForSelection([ctrlStar, ctrlAnchor], ["ctrl-star", "ctrl-anchor"], [ctrlStar, ctrlAnchor], "ctrl-anchor", "x", "center", null).nextShapes, "ctrl-star");
    expect(meshAabb(ctrlStarAfter).maxX - meshAabb(ctrlStarAfter).minX).toBeCloseTo(60, 2);
    expect(shapeDepth(ctrlStarAfter)).toBeCloseTo(shapeWidth(ctrlStarAfter), 6);
  });
});
