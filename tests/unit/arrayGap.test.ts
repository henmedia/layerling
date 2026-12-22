import { describe, expect, it } from "vitest";
import { arrayWithFit, arrayWithGap, gapStep, type ArraySettings } from "@/lib/shapeArray";

const base: ArraySettings = {
  mode: "row", count: 4, spacingX: 40, spacingY: 0, spacingZ: 0, angle: 360, centerX: 0, centerY: 0, rotateCopies: true, rise: 0, radiusChange: 0,
};
const size = { x: 2, y: 20, z: 60 };

describe("a pattern with gaps between the pieces (#2974)", () => {
  it("adds the pieces' size along each moving axis, the way the gap runs", () => {
    expect(arrayWithGap({ ...base, gap: true }, size)).toMatchObject({ spacingX: 42, spacingY: 0, spacingZ: 0 });
    expect(arrayWithGap({ ...base, gap: true, spacingX: -40, spacingZ: 1 }, size)).toMatchObject({ spacingX: -42, spacingY: 0, spacingZ: 61 });
  });

  it("puts the pieces side by side when every gap of a row is 0", () => {
    expect(arrayWithGap({ ...base, gap: true, spacingX: 0 }, size)).toMatchObject({ spacingX: 2, spacingY: 0, spacingZ: 0 });
  });

  it("counts columns, rows and layers of a grid", () => {
    expect(arrayWithGap({ ...base, mode: "grid", gap: true, spacingX: 0, rowSpacing: -5, layerSpacing: 3 }, size)).toMatchObject({ spacingX: 2, rowSpacing: -25, layerSpacing: 63 });
  });

  it("leaves steps and a row spread over a body as they are", () => {
    expect(arrayWithGap(base, size)).toEqual(base);
    const fitted = arrayWithFit({ ...base, gap: true, fit: { axis: "x", bodyId: "plate" } }, { minX: 0, maxX: 2, minZ: 0, maxZ: 20 }, { minX: 0, maxX: 100, minZ: 0, maxZ: 40 });
    expect(arrayWithGap(fitted, size).spacingX).toBe(fitted.spacingX);
  });

  it("counts only the layers of a circle", () => {
    expect(arrayWithGap({ ...base, mode: "circle", gap: true, layerSpacing: 5 }, size)).toMatchObject({ spacingX: 40, layerSpacing: 65 });
  });

  it("turns one gap into a step the way it runs", () => {
    expect(gapStep(0, 20)).toBe(20);
    expect(gapStep(-3, 20)).toBe(-23);
  });
});
