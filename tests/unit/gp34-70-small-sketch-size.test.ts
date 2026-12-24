import { describe, expect, it } from "vitest";
import { resizeSketchPoints, resizeSketchPointsToSize, type SelectionBounds } from "@/lib/sketchSelectionResize";
import type { SketchPoint } from "@/types/layerling";

const box = (width: number, depth: number): SketchPoint[] => [[0, 0], [width, 0], [width, depth], [0, depth]].map(([x, z], index) => ({ id: `p${index}`, x, z }));
const boundsOf = (points: SketchPoint[]): SelectionBounds => {
  const xs = points.map((p) => p.x), zs = points.map((p) => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
};
const typed = (width: number, depth: number, axis: "x" | "z", size: number, proportional: boolean) => {
  const points = box(width, depth);
  const next = boundsOf(resizeSketchPointsToSize(points, boundsOf(points), axis, size, proportional));
  return [Number(next.width.toFixed(6)), Number(next.depth.toFixed(6))];
};

describe("gp34-70: a small size typed into the frame of a selection", () => {
  it("is taken below half a millimetre", () => {
    expect(typed(0.4, 0.4, "x", 0.2, false)).toEqual([0.2, 0.4]);
    expect(typed(5, 3, "z", 0.1, false)).toEqual([5, 0.1]);
  });

  it("is not held up by the short side while the proportions are kept", () => {
    expect(typed(20, 2, "x", 1, true)).toEqual([1, 0.1]);
    expect(typed(20, 2, "z", 0.2, true)).toEqual([2, 0.2]);
  });

  it("leaves the floor of half a millimetre for a dragged handle", () => {
    const points = box(5, 3);
    expect(boundsOf(resizeSketchPoints(points, boundsOf(points), "e", { x: 0.1, z: 3 })).width).toBeCloseTo(0.5, 9);
  });
});
