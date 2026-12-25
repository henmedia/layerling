import { describe, expect, it } from "vitest";
import { sizeAlignmentState, sizedShapesForSelection, withOwnSizeScaled } from "@/lib/alignSize";
import { meshAabb } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { AlignAxis, AlignTarget, WorkplaneShape } from "@/types/layerling";

/*
 * Align by size stretched a screw hole, a sector or a curved arrow along one axis alone and made an oval of it, while its
 * panel has one row for the diameter: the rule the handles have since package 91 holds here too.
 */
const made = (kind: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 0, z: 0 } as never), id: "part", x: 100, z: 60, elevation: 5, width: 20, depth: 20, size: 20, ...more,
} as WorkplaneShape);
const block = canonicalizeShape({ id: "block", kind: "box", name: "Block", color: "#888888", x: 0, z: 0, elevation: 0, size: 50, width: 50, depth: 34, height: 28, rotation: 0 } as WorkplaneShape);
const KINDS: Array<[string, Partial<WorkplaneShape>]> = [
  ["counterbore", {}], ["countersink", {}], ["doubleCountersink", {}], ["sector", {}], ["arrow", { arrowStyle: "curved" }],
];
/** The part sized to the block along one axis. */
function sized(part: WorkplaneShape, axis: AlignAxis, target: AlignTarget = "center") {
  const result = sizedShapesForSelection([block, part], ["block", "part"], [block, part], "block", axis, target);
  return { ...result, part: result.nextShapes[1] };
}
const footprint = (shape: WorkplaneShape) => [shapeWidth(shape), shapeDepth(shape)].map((value) => Math.round(value * 1e3) / 1e3);
const middle = (shape: WorkplaneShape) => {
  const box = meshAabb(shape);
  return [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2, (box.minZ + box.maxZ) / 2];
};

describe("aligning the size of a shape with one diameter keeps it round", () => {
  it("gives finite sizes where a side stored in a file is 0", () => {
    for (const [width, depth] of [[0, 20], [20, 0]]) {
      const flat = { ...made("sector"), width, depth };
      for (const side of ["width", "depth"] as const) footprint(withOwnSizeScaled(flat, side, 2)).forEach((value) => expect(value).toBeGreaterThan(0));
    }
  });

  it.each(KINDS)("%s: along X and along Y", (kind, more) => {
    const part = made(kind, more);
    const wide = sized(part, "x");
    expect(wide.resized).toBe(1);
    const [width, depth] = footprint(wide.part);
    expect(depth).toBe(width);
    const box = meshAabb(wide.part);
    expect(box.maxX - box.minX).toBeCloseTo(50, 2);
    const long = sized(part, "z");
    expect(new Set(footprint(long.part)).size).toBe(1);
    const other = meshAabb(long.part);
    expect(other.maxZ - other.minZ).toBeCloseTo(34, 2);
    // Its middle stays, across too, and so does its height.
    middle(wide.part).forEach((value, index) => expect(value).toBeCloseTo(middle(part)[index], 2));
    expect(wide.part.height).toBe(part.height);
    // Sized once, it matches: a second click changes nothing.
    expect(sized(wide.part, "x").resized).toBe(0);
  });

  it.each(KINDS)("%s: at a side dot it reaches the line, its other side staying", (kind, more) => {
    const part = made(kind, { ...more, x: 0 });
    const before = meshAabb(part);
    const after = sized(part, "x", "max").part;
    const box = meshAabb(after);
    expect(box.maxX).toBeCloseTo(25, 2);
    expect(box.minX).toBeCloseTo(before.minX, 2);
    expect(new Set(footprint(after)).size).toBe(1);
  });

  it.each(KINDS)("%s lying on its side: upwards too", (kind, more) => {
    const part = made(kind, { ...more, rotationX: 90 });
    const after = sized(part, "y").part;
    const box = meshAabb(after);
    expect(box.maxY - box.minY).toBeCloseTo(28, 2);
    expect(new Set(footprint(after)).size).toBe(1);
  });

  it.each(KINDS)("%s saved as an oval: round at the size it is given, and left alone where it fits already", (kind, more) => {
    const part = made(kind, { ...more, depth: 12 });
    expect(footprint(part)).toEqual([20, 12]);
    for (const axis of ["x", "z"] as const) {
      const after = sized(part, axis).part;
      expect(new Set(footprint(after)).size, axis).toBe(1);
      const box = meshAabb(after);
      expect(axis === "x" ? box.maxX - box.minX : box.maxZ - box.minZ, axis).toBeCloseTo(axis === "x" ? 50 : 34, 2);
    }
    const box = meshAabb(part);
    const same = { ...block, width: box.maxX - box.minX } as WorkplaneShape;
    const kept = sizedShapesForSelection([same, part], ["block", "part"], [same, part], "block", "x", "center");
    expect([kept.resized, kept.nextShapes[1]]).toEqual([0, part]);
    // Its height alone leaves the oval as it is.
    expect(footprint(withOwnSizeScaled(part, "height", 2))).toEqual([20, 12]);
  });

  it("the dot says beforehand that it would change it", () => {
    expect(sizeAlignmentState([block, made("sector")], "block", "x", "center").wouldChange).toBe(true);
  });
});

describe("what has two sizes keeps them", () => {
  it.each([["countersink", { screwHoleSlot: true, width: 28, depth: 12 }], ["arrow", { arrowStyle: "straight" }], ["box", {}], ["tube", {}]] as Array<[string, Partial<WorkplaneShape>]>)("%s %j", (kind, more) => {
    const part = made(kind, more);
    const after = sized(part, "x").part;
    expect(footprint(after)).toEqual([50, footprint(part)[1]]);
  });
});
