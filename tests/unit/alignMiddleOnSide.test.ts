import { describe, expect, it } from "vitest";
import { alignNaturalCenter } from "@/lib/alignCenter";
import { alignPlateShape, ALIGN_PLATE_ID } from "@/lib/alignDistribute";
import { alignAxesForWorkplane } from "@/lib/alignFrame";
import { alignedShapesForSelection, middleOnSideAlignmentState } from "@/lib/alignMiddleOnSide";
import { alignBounds } from "@/lib/alignSize";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeShape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    id: "s1",
    name: "Shape",
    kind: "box",
    color: "#5b5ce2",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...overrides,
  });
}

describe("Align: middle onto a side (Discussion #2659)", () => {
  it("puts a cylinder's centre onto the right (max x) and left (min x) side of a fixed box", () => {
    const box = makeShape({ id: "box", kind: "box", x: 0, z: 0, width: 40, depth: 20, height: 20 });
    const cyl = makeShape({ id: "cyl", kind: "cylinder", x: 50, z: 0, width: 10, depth: 10, height: 20 });

    const right = alignedShapesForSelection([box, cyl], ["box", "cyl"], [box, cyl], "box", "x", "max", null, true);
    expect(right.moved).toBe(1);
    expect(right.nextShapes[0].x).toBe(0);
    // Box spans x = -20..20, so cylinder's middle lands at x = 20 (half sticks out).
    expect(right.nextShapes[1].x).toBeCloseTo(20, 4);

    const stateAfter = middleOnSideAlignmentState(right.nextShapes, "box", "x", "max", null);
    expect(stateAfter.aligned).toBe(true);
    expect(stateAfter.wouldMove).toBe(false);

    const left = alignedShapesForSelection([box, cyl], ["box", "cyl"], [box, cyl], "box", "x", "min", null, true);
    expect(left.moved).toBe(1);
    expect(left.nextShapes[1].x).toBeCloseTo(-20, 4);
  });

  it("works on z (front/back) and y (bottom/top)", () => {
    const box = makeShape({ id: "box", x: 0, z: 10, elevation: 5, width: 20, depth: 30, height: 40 });
    const peg = makeShape({ id: "peg", kind: "cylinder", x: 0, z: -30, elevation: 0, width: 10, depth: 10, height: 12 });

    const back = alignedShapesForSelection([box, peg], ["box", "peg"], [box, peg], "box", "z", "max", null, true);
    expect(back.nextShapes[1].z).toBeCloseTo(25, 4);

    const front = alignedShapesForSelection([box, peg], ["box", "peg"], [box, peg], "box", "z", "min", null, true);
    expect(front.nextShapes[1].z).toBeCloseTo(-5, 4);

    const top = alignedShapesForSelection([box, peg], ["box", "peg"], [box, peg], "box", "y", "max", null, true);
    // Box top is 5 + 40 = 45; peg height is 12 so middle at 45 means elevation = 39.
    expect(top.nextShapes[1].elevation).toBeCloseTo(39, 4);

    const bottom = alignedShapesForSelection([box, peg], ["box", "peg"], [box, peg], "box", "y", "min", null, true);
    // Box bottom is 5; peg middle at 5 means elevation = -1.
    expect(bottom.nextShapes[1].elevation).toBeCloseTo(-1, 4);
  });

  it("uses the own natural middle for triangles and teardrops (alignCenter.ts)", () => {
    const box = makeShape({ id: "box", x: 0, z: 0, width: 40, depth: 20, height: 20 });
    const tri = makeShape({ id: "tri", kind: "polygon", sides: 3, x: 0, z: 50, width: 34.641, depth: 30, height: 10 });
    const back = alignedShapesForSelection([box, tri], ["box", "tri"], [box, tri], "box", "z", "max", null, true);
    const movedTri = back.nextShapes[1];
    const naturalAfter = alignNaturalCenter(movedTri)!;
    expect(naturalAfter).not.toBeNull();
    // Box back edge is z = 10 -> triangle's natural middle lands at z = 10.
    expect(naturalAfter.z).toBeCloseTo(10, 3);

    const drop = makeShape({ id: "drop", kind: "teardrop", x: 0, z: 0, elevation: 0, width: 9.5, depth: 20, height: 11.4724 });
    const top = alignedShapesForSelection([box, drop], ["box", "drop"], [box, drop], "box", "y", "max", null, true);
    const dropNatural = alignNaturalCenter(top.nextShapes[1])!;
    expect(dropNatural.y).toBeCloseTo(20, 3);
  });

  it("supports the build plate as reference (ALIGN_PLATE_ID)", () => {
    const box = makeShape({ id: "box", x: 0, z: 0, width: 20, depth: 20, height: 10 });
    const plate = alignPlateShape(200, 200, 0, 0);
    const result = alignedShapesForSelection([box], ["box"], [box, plate], ALIGN_PLATE_ID, "x", "max", null, true);
    expect(result.moved).toBe(1);
    // Plate spans x = -100..100 -> box middle lands at x = 100.
    expect(result.nextShapes[0].x).toBeCloseTo(100, 4);
  });

  it("follows workplane axes when a rotated workplane is active", () => {
    const angle = Math.PI / 4;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const axes = alignAxesForWorkplane({
      origin: { x: 0, y: 0, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
      xAxis: { x: c, y: 0, z: s },
      zAxis: { x: -s, y: 0, z: c },
    });
    expect(axes).not.toBeNull();

    const box = makeShape({ id: "box", x: 0, z: 0, width: 20, depth: 20, height: 10, rotation: -45 });
    const cyl = makeShape({ id: "cyl", kind: "cylinder", x: 40, z: 40, width: 10, depth: 10, height: 10 });
    const result = alignedShapesForSelection([box, cyl], ["box", "cyl"], [box, cyl], "box", "x", "max", axes, true);
    const boxBounds = alignBounds(box, axes);
    const cylBoundsAfter = alignBounds(result.nextShapes[1], axes);
    expect((cylBoundsAfter.minX + cylBoundsAfter.maxX) / 2).toBeCloseTo(boxBounds.maxX, 3);
  });

  it("centre target with middleOnSide behaves like normal centre alignment and never moves locked parts", () => {
    const locked = makeShape({ id: "locked", x: 0, z: 0, width: 20, depth: 20, height: 20, locked: true });
    const other = makeShape({ id: "other", x: 40, z: 0, width: 10, depth: 10, height: 10 });

    const res = alignedShapesForSelection([locked, other], ["locked", "other"], [locked, other], "locked", "x", "center", null, true);
    expect(res.nextShapes[0].x).toBe(0);
    expect(res.nextShapes[1].x).toBeCloseTo(0, 4);
  });
});
