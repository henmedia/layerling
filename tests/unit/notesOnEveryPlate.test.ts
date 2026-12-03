import { describe, expect, it } from "vitest";
import { clampToPlates, plateCenterX, plateCenterZ } from "@/lib/buildPlates";

// Discussion #2323: a note (or a measuring point) set on the floor of plate 2 was clamped to the first plate and
// jumped to its right edge. Points now stay within reach of all plates.
describe("clampToPlates", () => {
  const two = { width: 256, depth: 256, plates: ["", ""] };

  it("keeps a point on plate 2 where it is", () => {
    const x = plateCenterX(two, 1) + 40;
    expect(clampToPlates(two, x, 30)).toEqual({ x, z: 30 });
  });

  it("still keeps a point within all plates", () => {
    const right = plateCenterX(two, 1) + 128;
    expect(clampToPlates(two, right + 500, 900)).toEqual({ x: right, z: 128 });
    expect(clampToPlates(two, -900, -900)).toEqual({ x: -128, z: -128 });
  });

  it("reaches the second row of plates", () => {
    const rows = { width: 200, depth: 200, plates: ["", "", ""], platesPerRow: 2 };
    const z = plateCenterZ(rows, 2) + 50;
    expect(clampToPlates(rows, 10, z)).toEqual({ x: 10, z });
  });

  it("is the first plate alone with one plate", () => {
    expect(clampToPlates({ width: 200, depth: 100 }, 300, -300)).toEqual({ x: 100, z: -50 });
  });
});
