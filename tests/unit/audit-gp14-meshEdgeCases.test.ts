import { describe, expect, it } from "vitest";
import { silhouettePath } from "@/lib/meshSilhouette";
import { meshDiagonal } from "@/lib/meshSurfaceSegments";

describe("meshSilhouette and meshSurfaceSegments empty-input edge cases (audit gp-14)", () => {
  it("skips empty loops in silhouettePath instead of throwing", () => {
    expect(silhouettePath([])).toBe("");
    expect(silhouettePath([[]])).toBe("");
    expect(
      silhouettePath([
        [],
        [
          { x: 0, z: 0 },
          { x: 10, z: 0 },
          { x: 0, z: 10 },
        ],
      ]),
    ).toBe("M 0 0 L 10 0 L 0 10 Z");
  });

  it("returns 0 instead of Infinity for meshDiagonal on an empty mesh", () => {
    expect(meshDiagonal({ points: [], triangles: [] })).toBe(0);
  });
});
