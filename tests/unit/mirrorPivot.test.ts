import { describe, expect, it } from "vitest";
import { alignNaturalCenter } from "@/lib/alignCenter";
import { effectiveMirrorAnchorId, mirrorPivotCoordinate, mirroredShapesForSelection } from "@/lib/mirrorPivot";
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

describe("Mirror across the middle of a reference part (Discussion #2660)", () => {
  it("keeps the reference part in place and mirrors the other parts across its middle", () => {
    const box = makeShape({ id: "box", kind: "box", x: 10, z: 0, width: 20, depth: 20, height: 20 });
    const wedge = makeShape({ id: "wedge", kind: "wedge", x: 35, z: 0, width: 10, depth: 10, height: 10 });

    const res = mirroredShapesForSelection([box, wedge], ["box", "wedge"], [box, wedge], "x", "box");
    expect(res.moved).toBe(1);
    // Reference stays untouched and unmirrored.
    expect(res.nextShapes[0]).toBe(box);
    expect(res.nextShapes[0].mirrorX).toBeFalsy();
    // Wedge mirrors across box's middle (x = 10): 2*10 - 35 = -15, and flips its own mirrorX flag.
    expect(res.nextShapes[1].x).toBeCloseTo(-15, 4);
    expect(res.nextShapes[1].mirrorX).toBe(true);
  });

  it("works across z (front-back) and y (top-bottom) planes", () => {
    const ref = makeShape({ id: "ref", x: 0, z: 20, elevation: 10, width: 20, depth: 20, height: 20 }); // y middle = 20
    const part = makeShape({ id: "part", kind: "wedge", x: 0, z: 50, elevation: 30, width: 10, depth: 10, height: 10 }); // y middle = 35

    const acrossZ = mirroredShapesForSelection([ref, part], ["ref", "part"], [ref, part], "z", "ref");
    expect(acrossZ.nextShapes[0]).toBe(ref);
    expect(acrossZ.nextShapes[1].z).toBeCloseTo(-10, 4);
    expect(acrossZ.nextShapes[1].mirrorZ).toBe(true);

    const acrossY = mirroredShapesForSelection([ref, part], ["ref", "part"], [ref, part], "y", "ref");
    expect(acrossY.nextShapes[0]).toBe(ref);
    // Pivot y = 20, part middle = 35 -> new middle = 5, height = 10 -> elevation = 0.
    expect(acrossY.nextShapes[1].elevation).toBeCloseTo(0, 4);
    expect(acrossY.nextShapes[1].mirrorY).toBe(true);
  });

  it("uses alignCenter's own middle when the reference is a triangle or teardrop", () => {
    const tri = makeShape({ id: "tri", kind: "polygon", sides: 3, x: 0, z: 0, width: 34.641, depth: 30, height: 10 });
    const part = makeShape({ id: "part", kind: "wedge", x: 0, z: 40, width: 10, depth: 10, height: 10 });
    const naturalZ = alignNaturalCenter(tri)!.z;

    expect(mirrorPivotCoordinate([tri, part], "z", "tri")).toBeCloseTo(naturalZ, 4);
    const res = mirroredShapesForSelection([tri, part], ["tri", "part"], [tri, part], "z", "tri");
    expect(res.nextShapes[1].z).toBeCloseTo(2 * naturalZ - 40, 3);
  });

  it("without a reference mirrors the whole selection across its own box middle as before", () => {
    const box = makeShape({ id: "box", x: 0, z: 0, width: 20, depth: 20, height: 20 }); // -10..10
    const wedge = makeShape({ id: "wedge", kind: "wedge", x: 30, z: 0, width: 10, depth: 10, height: 10 }); // 25..35
    // Whole selection spans -10..35 -> pivot = 12.5
    const res = mirroredShapesForSelection([box, wedge], ["box", "wedge"], [box, wedge], "x", null);
    expect(res.moved).toBe(2);
    expect(res.nextShapes[0].x).toBeCloseTo(25, 4);
    expect(res.nextShapes[0].mirrorX).toBe(true);
    expect(res.nextShapes[1].x).toBeCloseTo(-5, 4);
    expect(res.nextShapes[1].mirrorX).toBe(true);
  });

  it("treats a locked part as the reference automatically and returns null for a single-part selection", () => {
    const locked = makeShape({ id: "locked", x: 10, z: 0, locked: true });
    const free = makeShape({ id: "free", x: 30, z: 0 });

    expect(effectiveMirrorAnchorId([locked], "locked")).toBeNull();
    expect(effectiveMirrorAnchorId([locked, free], null)).toBe("locked");
    expect(effectiveMirrorAnchorId([locked, free], "free")).toBe("locked");

    const res = mirroredShapesForSelection([locked, free], ["locked", "free"], [locked, free], "x", effectiveMirrorAnchorId([locked, free], null));
    expect(res.moved).toBe(1);
    expect(res.nextShapes[0]).toBe(locked);
    expect(res.nextShapes[1].x).toBeCloseTo(-10, 4);
  });
});
