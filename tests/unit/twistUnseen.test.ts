import { describe, expect, it } from "vitest";
import { twistUnseen } from "@/lib/twistUnseen";
import type { WorkplaneShape } from "@/types/layerling";

function shape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "a", name: "a", kind: "cone", x: 0, z: 0, width: 20, depth: 20, height: 20, size: 20, color: "#888888", extrudeTwist: 90, ...overrides } as WorkplaneShape;
}

describe("a twist that cannot be seen (#2495)", () => {
  it("is every round body with the same width and length", () => {
    for (const kind of ["cylinder", "cone", "curvedCone", "tube", "ring", "ellipse", "sphere", "halfSphere", "paraboloid", "torus", "slot", "sector"] as const) {
      expect(twistUnseen(shape({ kind })), kind).toBe(true);
    }
  });

  it("is not there without a twist", () => {
    expect(twistUnseen(shape({ extrudeTwist: 0 }))).toBe(false);
    expect(twistUnseen(shape({ extrudeTwist: undefined }))).toBe(false);
  });

  it("is not a body with few corners", () => {
    expect(twistUnseen(shape({ sides: 6 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "sphere", steps: 8 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "paraboloid", steps: 8 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "torus", sides: 8 }))).toBe(false);
  });

  it("is not an oval, a part of the round or another kind", () => {
    expect(twistUnseen(shape({ depth: 30 }))).toBe(false);
    expect(twistUnseen(shape({ taperTopWidth: 10 }))).toBe(false);
    expect(twistUnseen(shape({ taperTopScale: 0.5 }))).toBe(true);
    expect(twistUnseen(shape({ kind: "cylinder", cylinderAngle: 180 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "torus", torusRingAngle: 180 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "torus", torusAngle: 180 }))).toBe(true);
    expect(twistUnseen(shape({ kind: "sector", sectorAngle: 180 }))).toBe(false);
    // A full sector with few sides shows its corners turning (Discussion #2687).
    expect(twistUnseen(shape({ kind: "sector", sides: 6 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "slot", depth: 40 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "slot", sides: 23 }))).toBe(true);
    expect(twistUnseen(shape({ kind: "slot", sides: 22 }))).toBe(false);
    expect(twistUnseen(shape({ kind: "polygon" }))).toBe(false);
    expect(twistUnseen(shape({ kind: "polygon", sides: 24 }))).toBe(true);
    expect(twistUnseen(shape({ kind: "box" }))).toBe(false);
  });

  it("is not a body twisted about a pivot off its middle", () => {
    expect(twistUnseen(shape({ rotationPivot: [0.5, 0, 0] }))).toBe(false);
    expect(twistUnseen(shape({ rotationPivot: [0, 0.5, 0] }))).toBe(true);
  });
});
