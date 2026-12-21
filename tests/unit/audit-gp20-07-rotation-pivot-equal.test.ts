import { describe, expect, it } from "vitest";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#3b82f6",
    x: 260,
    z: 180,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 14,
    height: 16,
    rotation: 0,
    ...overrides,
  };
}

describe("audit gp20-07: workplaneShapesEqual compares rotationPivot by value", () => {
  it("treats two shapes with equal rotationPivot tuples in distinct arrays as equal", () => {
    const a = makeBox({ rotationPivot: [0.25, -0.1, 0.5] });
    const b = makeBox({ rotationPivot: [0.25, -0.1, 0.5] });
    expect(workplaneShapesEqual(a, b)).toBe(true);
  });

  it("still detects differing rotationPivot coordinates and defined vs undefined", () => {
    const base = makeBox({ rotationPivot: [0.25, -0.1, 0.5] });
    expect(workplaneShapesEqual(base, makeBox({ rotationPivot: [0.25, -0.1, 0.4] }))).toBe(false);
    expect(workplaneShapesEqual(base, makeBox({ rotationPivot: undefined }))).toBe(false);
    expect(workplaneShapesEqual(makeBox(), makeBox())).toBe(true);
  });
});
