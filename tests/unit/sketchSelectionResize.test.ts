import { describe, expect, it } from "vitest";
import { resizeSketchPoints, type ResizeHandle, type SelectionBounds } from "@/lib/sketchSelectionResize";
import type { SketchPoint } from "@/types/layerling";

function boundsOf(points: SketchPoint[]): SelectionBounds {
  const xs = points.map((point) => point.x);
  const zs = points.map((point) => point.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}

// Two points one above the other, each with handles to the left and the right: a frame without a width.
const upright = (): SketchPoint[] => [
  { id: "a", x: 3, z: 0, handleIn: { x: 0, z: 2 }, handleOut: { x: 6, z: -2 } },
  { id: "b", x: 3, z: 20, handleIn: { x: 7, z: 18 }, handleOut: { x: -1, z: 22 } },
];

describe("stretching selected sketch points (round 15)", () => {
  it("keeps the handles of points in one line when the frame is pulled along the line", () => {
    const points = upright();
    const [a, b] = resizeSketchPoints(points, boundsOf(points), "s", { x: 3, z: 40 });
    expect(a).toMatchObject({ x: 3, z: 0, handleIn: { x: 0, z: 4 }, handleOut: { x: 6, z: -4 } });
    expect(b).toMatchObject({ x: 3, z: 40, handleIn: { x: 7, z: 36 }, handleOut: { x: -1, z: 44 } });
  });

  it("leaves points in one line where they are, whatever handle is touched, with and without kept proportions", () => {
    const points = upright();
    const bounds = boundsOf(points);
    const grabbed: Record<ResizeHandle, { x: number; z: number }> = {
      nw: { x: 3, z: 0 }, n: { x: 3, z: 0 }, ne: { x: 3, z: 0 }, e: { x: 3, z: 10 }, se: { x: 3, z: 20 }, s: { x: 3, z: 20 }, sw: { x: 3, z: 20 }, w: { x: 3, z: 10 },
    };
    for (const proportional of [false, true]) {
      for (const [handle, at] of Object.entries(grabbed) as Array<[ResizeHandle, { x: number; z: number }]>) {
        const next = resizeSketchPoints(points, bounds, handle, at, proportional);
        next.forEach((point, index) => {
          expect(point.x, `${handle} ${proportional}`).toBeCloseTo(points[index].x, 9);
          expect(point.z, `${handle} ${proportional}`).toBeCloseTo(points[index].z, 9);
          expect(point.handleOut!.x, `${handle} ${proportional}`).toBeCloseTo(points[index].handleOut!.x, 9);
        });
      }
    }
  });

  it("stretches points in one line about their middle when a side is pulled with kept proportions", () => {
    const flat: SketchPoint[] = [{ id: "a", x: 0, z: 5 }, { id: "b", x: 10, z: 5 }];
    const next = resizeSketchPoints(flat, boundsOf(flat), "e", { x: 20, z: 5 }, true);
    expect(next.map((point) => [point.x, point.z])).toEqual([[0, 5], [20, 5]]);
  });

  it("stretches a frame as before when it has a width and a depth", () => {
    const points: SketchPoint[] = [{ id: "a", x: 0, z: 0, handleOut: { x: 4, z: 2 } }, { id: "b", x: 10, z: 20 }];
    const bounds = boundsOf(points);
    expect(resizeSketchPoints(points, bounds, "e", { x: 20, z: 7 })).toMatchObject([{ x: 0, z: 0, handleOut: { x: 8, z: 2 } }, { x: 20, z: 20 }]);
    expect(resizeSketchPoints(points, bounds, "nw", { x: -10, z: 5 }, true)).toMatchObject([{ x: -10, z: -20 }, { x: 10, z: 20 }]);
    expect(resizeSketchPoints(points, bounds, "s", { x: 0, z: 40 }, true)).toMatchObject([{ x: -5, z: 0, handleOut: { x: 3, z: 4 } }, { x: 15, z: 40 }]);
  });

  it("resizes symmetrically about the centre when Alt (fromCenter) is active (#2526)", () => {
    // Box from (0, 0) to (10, 20): centre at (5, 10), half-width 5, half-depth 10.
    const points: SketchPoint[] = [{ id: "a", x: 0, z: 0, handleOut: { x: 4, z: 2 } }, { id: "b", x: 10, z: 20 }];
    const bounds = boundsOf(points);
    // Pulling east handle from 10 to 15 doubles width (halfX = 10 -> scaleX = 2), Z unchanged, centre stays (5, 10).
    expect(resizeSketchPoints(points, bounds, "e", { x: 15, z: 10 }, false, true)).toMatchObject([
      { x: -5, z: 0, handleOut: { x: 3, z: 2 } },
      { x: 15, z: 20 },
    ]);
    // Pulling se corner to (15, 25) scales X by 2 and Z by 1.5 about (5, 10).
    expect(resizeSketchPoints(points, bounds, "se", { x: 15, z: 25 }, false, true)).toMatchObject([
      { x: -5, z: -5, handleOut: { x: 3, z: -2 } },
      { x: 15, z: 25 },
    ]);
    // Combinable with Shift (proportional): se corner to (15, 25) takes max scale = 2 on both axes about (5, 10).
    expect(resizeSketchPoints(points, bounds, "se", { x: 15, z: 25 }, true, true)).toMatchObject([
      { x: -5, z: -10, handleOut: { x: 3, z: -6 } },
      { x: 15, z: 30 },
    ]);
    // Side handle + Shift + Alt: pulling north handle from 0 to -10 (halfZ = 20 -> scale = 2) scales both axes about (5, 10).
    expect(resizeSketchPoints(points, bounds, "n", { x: 5, z: -10 }, true, true)).toMatchObject([
      { x: -5, z: -10, handleOut: { x: 3, z: -6 } },
      { x: 15, z: 30 },
    ]);
  });

  it("keeps points in one line in place when resized from centre without moving the handle (#2526)", () => {
    const points = upright();
    const bounds = boundsOf(points);
    const next = resizeSketchPoints(points, bounds, "e", { x: 3, z: 10 }, false, true);
    expect(next[0].x).toBeCloseTo(3, 9);
    expect(next[1].x).toBeCloseTo(3, 9);
    expect(next[0].z).toBeCloseTo(0, 9);
    expect(next[1].z).toBeCloseTo(20, 9);
  });
});
