import { describe, expect, it } from "vitest";
import { heightSnapOffset, type HeightSnapBox } from "@/lib/objectSnap";

const box = (minY: number, maxY: number, minX = 0, maxX = 10): HeightSnapBox => ({
  minY,
  maxY,
  minX,
  maxX,
  minZ: 0,
  maxZ: 10,
});

describe("audit-gp19-05: heightSnapOffset guards", () => {
  it("returns no snap when threshold is 0 even when boxes already line up", () => {
    expect(heightSnapOffset(box(0, 10), [box(0, 10)], 0)).toEqual({ dy: null, guides: [] });
  });

  it("returns no snap when threshold is negative or NaN", () => {
    expect(heightSnapOffset(box(0, 10), [box(0, 10)], -1)).toEqual({ dy: null, guides: [] });
    expect(heightSnapOffset(box(0, 10), [box(0, 10)], Number.NaN)).toEqual({ dy: null, guides: [] });
  });

  it("returns no snap when targets are empty", () => {
    expect(heightSnapOffset(box(0, 10), [], 5)).toEqual({ dy: null, guides: [] });
  });

  it("keeps valid positive threshold snapping unchanged", () => {
    const face = heightSnapOffset(box(10.4, 14.4), [box(0, 10)], 1);
    expect(face.dy).toBeCloseTo(-0.4, 9);
    expect(face.guides).toEqual([{ value: 10, face: true, minX: 0, maxX: 10, minZ: 0, maxZ: 10 }]);

    const mid = heightSnapOffset(box(2.3, 8.3), [box(0, 10)], 1);
    expect(mid.dy).toBeCloseTo(-0.3, 9);
    expect(mid.guides).toEqual([{ value: 5, face: false, minX: 0, maxX: 10, minZ: 0, maxZ: 10 }]);

    const union = heightSnapOffset(box(10.2, 14.2, 20, 30), [box(0, 10, 0, 10), box(5, 10, 40, 50)], 1);
    expect(union.dy).toBeCloseTo(-0.2, 9);
    expect(union.guides).toEqual([{ value: 10, face: true, minX: 0, maxX: 50, minZ: 0, maxZ: 10 }]);
  });
});
