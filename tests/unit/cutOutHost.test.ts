import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { defaultCutOutHost } from "@/lib/cutOutHost";

function shape(
  id: string,
  kind: "box" | "cylinder",
  { x = 0, z = 0, elevation = 0, width = 20, depth = width, height = 20, rotation = 0, rotationX = 0, rotationZ = 0 } = {},
): WorkplaneShape {
  return {
    id,
    name: id,
    kind,
    color: "#d41721",
    x,
    z,
    elevation,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation,
    rotationX,
    rotationZ,
  } as WorkplaneShape;
}

describe("defaultCutOutHost", () => {
  it("picks the larger body for two bodies and keeps the second on an equal-volume tie", () => {
    const small = shape("small", "cylinder", { width: 10, height: 20 });
    const large = shape("large", "box", { width: 40, depth: 40, height: 20 });
    expect(defaultCutOutHost([small, large])?.id).toBe("large");
    expect(defaultCutOutHost([large, small])?.id).toBe("large");

    const a = shape("a", "box", { width: 20, depth: 20, height: 20 });
    const b = shape("b", "box", { width: 20, depth: 20, height: 20, x: 5 });
    expect(defaultCutOutHost([a, b])?.id).toBe("b");
  });

  it("picks the top log lying across two parallel bottom logs", () => {
    // Two parallel bottom logs along Z (rotated 90° around X), separated along X.
    const leftLog = shape("leftLog", "cylinder", { x: -30, z: 0, elevation: 0, width: 20, depth: 20, height: 120, rotationX: 90 });
    const rightLog = shape("rightLog", "cylinder", { x: 30, z: 0, elevation: 0, width: 20, depth: 20, height: 120, rotationX: 90 });
    // Top log along X (rotated 90° around Z), shorter than the bottom logs so volume alone would not pick it,
    // resting in the upper half of both bottom logs so its box overlaps both.
    const topLog = shape("topLog", "cylinder", { x: 0, z: 0, elevation: 15, width: 20, depth: 20, height: 90, rotationZ: 90 });
    expect(defaultCutOutHost([leftLog, rightLog, topLog])?.id).toBe("topLog");
    expect(defaultCutOutHost([topLog, leftLog, rightLog])?.id).toBe("topLog");
  });

  it("picks a plate with several bolts sticking through it", () => {
    const plate = shape("plate", "box", { x: 0, z: 0, elevation: 0, width: 80, depth: 40, height: 8 });
    const bolt1 = shape("bolt1", "cylinder", { x: -25, z: 0, elevation: -5, width: 6, height: 20 });
    const bolt2 = shape("bolt2", "cylinder", { x: 0, z: 0, elevation: -5, width: 6, height: 20 });
    const bolt3 = shape("bolt3", "cylinder", { x: 25, z: 0, elevation: -5, width: 6, height: 20 });
    expect(defaultCutOutHost([bolt1, bolt2, plate, bolt3])?.id).toBe("plate");
  });

  it("breaks an overlap-count tie by larger bounding volume", () => {
    // All three overlap each other (each overlaps 2 others).
    const small = shape("small", "box", { x: 0, z: 0, width: 10, depth: 10, height: 10 });
    const medium = shape("medium", "box", { x: 0, z: 0, width: 20, depth: 20, height: 20 });
    const biggest = shape("biggest", "box", { x: 0, z: 0, width: 30, depth: 30, height: 25 });
    expect(defaultCutOutHost([small, biggest, medium])?.id).toBe("biggest");

    // None overlap each other (each overlaps 0 others).
    const apart1 = shape("apart1", "box", { x: -100, width: 10, depth: 10, height: 10 });
    const apart2 = shape("apart2", "box", { x: 0, width: 35, depth: 20, height: 15 });
    const apart3 = shape("apart3", "box", { x: 100, width: 15, depth: 15, height: 15 });
    expect(defaultCutOutHost([apart1, apart3, apart2])?.id).toBe("apart2");
  });
});
