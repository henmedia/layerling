import { describe, expect, it } from "vitest";
import { faceSketchLoops } from "@/lib/faceSketchOutline";
import type { SectionFrame } from "@/lib/sectionView";

const FRAME: SectionFrame = {
  origin: { x: 0, y: 0, z: 0 },
  xAxis: { x: 1, y: 0, z: 0 },
  yAxis: { x: 0, y: 1, z: 0 },
  zAxis: { x: 0, y: 0, z: 1 },
};

function loopArea(points: ReadonlyArray<{ u: number; v: number }>): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length]!;
    sum += points[i]!.u * next.v - next.u * points[i]!.v;
  }
  return Math.abs(sum) / 2;
}

describe("faceSketchLoops duplicate coplanar triangles", () => {
  it("keeps the full face outline when one triangle on the face is duplicated", () => {
    const mesh = {
      vertices: [
        [0, 0, 0] as const,
        [20, 0, 0] as const,
        [20, 0, 20] as const,
        [0, 0, 20] as const,
      ],
      faces: [
        [0, 2, 1] as const,
        [0, 3, 2] as const,
        [0, 2, 1] as const,
      ],
    };
    const loops = faceSketchLoops([mesh], FRAME, [10, 0, 10]);
    expect(loops).not.toBeNull();
    expect(loops!).toHaveLength(1);
    expect(loopArea(loops![0]!.points)).toBeCloseTo(400, 6);
  });

  it("keeps the face outline when two meshes contribute identical overlapping triangles", () => {
    const square = {
      vertices: [
        [0, 0, 0] as const,
        [20, 0, 0] as const,
        [20, 0, 20] as const,
        [0, 0, 20] as const,
      ],
      faces: [
        [0, 2, 1] as const,
        [0, 3, 2] as const,
      ],
    };
    const loops = faceSketchLoops([square, square], FRAME, [10, 0, 10]);
    expect(loops).not.toBeNull();
    expect(loops!).toHaveLength(1);
    expect(loopArea(loops![0]!.points)).toBeCloseTo(400, 6);
  });

  it("keeps normal faces with a hole touching a corner unchanged", () => {
    const mesh = {
      vertices: [
        [0, 0, 0] as const,
        [20, 0, 0] as const,
        [20, 0, 20] as const,
        [0, 0, 20] as const,
        [10, 0, 4] as const,
        [4, 0, 10] as const,
      ],
      faces: [
        [0, 3, 5] as const,
        [5, 3, 2] as const,
        [5, 2, 4] as const,
        [4, 2, 1] as const,
        [0, 4, 1] as const,
      ],
    };
    const loops = faceSketchLoops([mesh], FRAME, [15, 0, 15]);
    expect(loops).not.toBeNull();
    expect(loops!).toHaveLength(2);
    const areas = loops!.map((l) => loopArea(l.points)).sort((a, b) => b - a);
    expect(areas[0]).toBeCloseTo(400, 6);
    expect(areas[1]).toBeCloseTo(42, 6);
  });
});
