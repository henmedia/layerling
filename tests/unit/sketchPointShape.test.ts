import { describe, expect, it } from "vitest";
import { sketchPointShape } from "@/components/SketchEntityShapes";

// Discussion #2625: the kind of a sketch point shows in its shape, as in Inkscape.
describe("sketchPointShape", () => {
  it("circle smooth, square with handles of its own, diamond for a plain corner", () => {
    expect(sketchPointShape({ x: 0, z: 0, mode: "smooth", handleIn: { x: -1, z: 0 }, handleOut: { x: 1, z: 0 } })).toBe("circle");
    expect(sketchPointShape({ x: 0, z: 0, mode: "split" })).toBe("diamond");
    expect(sketchPointShape({ x: 0, z: 0, mode: "split", handleIn: { x: 0, z: 2 } })).toBe("square");
    expect(sketchPointShape({ x: 0, z: 0, mode: "corner" })).toBe("diamond");
    expect(sketchPointShape({ x: 0, z: 0 })).toBe("diamond");
    expect(sketchPointShape({ x: 0, z: 0, mode: "corner", handleOut: { x: 1, z: 0 } })).toBe("square");
    expect(sketchPointShape({ x: 1, z: 1, handleIn: { x: 1, z: 1 } })).toBe("diamond");
  });
});
