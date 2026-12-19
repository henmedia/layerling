import { describe, expect, it } from "vitest";
import { carryShapePivot, shapePivotFromWorld, shapePivotOrCentre, shapePivotWorld, unselectedShapePivots } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box",
    name: "Box",
    kind: "box",
    color: "#ff9e2c",
    x: 0,
    z: 0,
    elevation: 0,
    size: 60,
    width: 60,
    depth: 10,
    height: 6,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function expectPoint(actual: { x: number; y: number; z: number } | null, expected: { x: number; y: number; z: number }) {
  expect(actual).not.toBeNull();
  expect(actual!.x).toBeCloseTo(expected.x, 6);
  expect(actual!.y).toBeCloseTo(expected.y, 6);
  expect(actual!.z).toBeCloseTo(expected.z, 6);
}

describe("a pivot kept with its body", () => {
  it("is absent until one is set", () => {
    expect(shapePivotWorld(box())).toBeNull();
  });

  it("comes back where it was set", () => {
    const shape = box({ x: 12, z: -4, elevation: 2, rotation: 30, rotationX: 15 });
    const point = { x: -10, y: 5, z: 3 };
    expectPoint(shapePivotWorld({ ...shape, rotationPivot: shapePivotFromWorld(shape, point) }), point);
  });

  it("moves with the body", () => {
    const shape = box();
    const rotationPivot = shapePivotFromWorld(shape, { x: -25, y: 3, z: 0 });
    expectPoint(shapePivotWorld({ ...shape, x: 20, rotationPivot }), { x: -5, y: 3, z: 0 });
  });

  it("turns with the body about its centre", () => {
    const shape = box();
    const rotationPivot = shapePivotFromWorld(shape, { x: -25, y: 3, z: 0 });
    expectPoint(shapePivotWorld({ ...shape, rotation: 90, rotationPivot }), { x: 0, y: 3, z: 25 });
  });

  it("scales with the body", () => {
    const shape = box();
    const rotationPivot = shapePivotFromWorld(shape, { x: -25, y: 3, z: 0 });
    expectPoint(shapePivotWorld({ ...shape, width: 120, rotationPivot }), { x: -50, y: 3, z: 0 });
  });

  it("stays on its spot when the body is rebuilt in a new frame", () => {
    const turned = box({ rotation: 90 });
    const withPivot = { ...turned, rotationPivot: shapePivotFromWorld(turned, { x: 0, y: 3, z: 25 }) };
    // The same body with the turn baked in: no rotation, width and depth swapped.
    const baked = box({ width: 10, depth: 60, size: 60 });
    expectPoint(shapePivotWorld(carryShapePivot(withPivot, baked)), { x: 0, y: 3, z: 25 });
  });
});

describe("the pivot the inspector shows (Discussion #2699)", () => {
  it("is the body's centre while it has no pivot of its own", () => {
    const shape = box({ x: 40, z: -15, elevation: 2, rotation: 30, rotationX: 20 });
    expect(shapePivotWorld(shape)).toBeNull();
    expectPoint(shapePivotOrCentre(shape), { x: 40, y: 5, z: -15 });
  });

  it("is the body's own pivot once it has one", () => {
    const shape = box({ x: 40, z: -15, rotation: 30 });
    const withPivot = { ...shape, rotationPivot: shapePivotFromWorld(shape, { x: 0, y: 0, z: 0 }) };
    expectPoint(shapePivotOrCentre(withPivot), { x: 0, y: 0, z: 0 });
  });

  it("a point typed from the centre stores a pivot there", () => {
    const shape = box({ x: 40, z: -15, rotation: 30 });
    const typed = { ...shapePivotOrCentre(shape), x: 0, z: 0 };
    const withPivot = { ...shape, rotationPivot: shapePivotFromWorld(shape, typed) };
    expectPoint(shapePivotWorld(withPivot), { x: 0, y: 3, z: 0 });
  });
});

describe("unselectedShapePivots (Discussion #140)", () => {
  it("returns own pivots for unselected visible bodies and skips bodies without one", () => {
    const a = box({ id: "a", x: 10, z: 0 });
    const aWithPivot = { ...a, rotationPivot: shapePivotFromWorld(a, { x: -20, y: 3, z: 0 }) };
    const b = box({ id: "b", x: 50, z: 20 });
    const result = unselectedShapePivots([aWithPivot, b], []);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("a");
    expectPoint(result[0].point, { x: -20, y: 3, z: 0 });
  });

  it("omits selected bodies so no double marker appears", () => {
    const a = box({ id: "a", rotationPivot: [0.5, 0, 0] });
    const b = box({ id: "b", x: 40, rotationPivot: [-0.5, 0, 0] });
    const result = unselectedShapePivots([a, b], ["a"]);
    expect(result.map((entry) => entry.id)).toEqual(["b"]);
  });

  it("omits hidden and preview-only bodies", () => {
    const visible = box({ id: "vis", rotationPivot: [0.5, 0, 0] });
    const hidden = box({ id: "hid", hidden: true, rotationPivot: [0.5, 0, 0] });
    const preview = box({ id: "prev", previewOnly: true, rotationPivot: [0.5, 0, 0] });
    const result = unselectedShapePivots([visible, hidden, preview], []);
    expect(result.map((entry) => entry.id)).toEqual(["vis"]);
  });

  it("uses only a closed group's own pivot and ignores pivots on its inner parts", () => {
    const innerWithPivot = box({ id: "inner", rotationPivot: [0.5, 0, 0] });
    const groupNoOwnPivot = box({ id: "grp-no-pivot", groupedShapes: [innerWithPivot] });
    const groupWithOwnPivot = box({
      id: "grp-with-pivot",
      x: 30,
      rotationPivot: [0, 0, 0.5],
      groupedShapes: [innerWithPivot],
    });
    const result = unselectedShapePivots([groupNoOwnPivot, groupWithOwnPivot], []);
    expect(result.map((entry) => entry.id)).toEqual(["grp-with-pivot"]);
    expectPoint(result[0].point, shapePivotWorld(groupWithOwnPivot)!);
  });
});
