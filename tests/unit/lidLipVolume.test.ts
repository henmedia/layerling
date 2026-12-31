import { describe, expect, it } from "vitest";
import { meshLidLipVolume, meshVolumeAbove } from "@/lib/lidLipVolume";

/** Axis-aligned box `[x0, x1] × [y0, y1] × [z0, z1]` as unindexed outward-facing triangles (y up). */
function boxPositions(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number[] {
  const out: number[] = [];
  const quad = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
  ) => {
    out.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
  };
  // +Y top (normal +y)
  quad(x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0);
  // -Y bottom (normal -y)
  quad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1);
  // +Z front (normal +z)
  quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
  // -Z back (normal -z)
  quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0);
  // +X right (normal +x)
  quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1);
  // -X left (normal -x)
  quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0);
  return out;
}

/** Square pyramid with base `[-half, half]` at `y = y0` and apex `(0, y1, 0)`, outward-facing. */
function pyramidPositions(half: number, y0: number, y1: number): number[] {
  const out: number[] = [];
  const tri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
  ) => {
    out.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };
  // Base at y0 (normal -y)
  tri(-half, y0, -half, half, y0, -half, half, y0, half);
  tri(-half, y0, -half, half, y0, half, -half, y0, half);
  // Four sloped sides
  tri(-half, y0, half, half, y0, half, 0, y1, 0);
  tri(half, y0, half, half, y0, -half, 0, y1, 0);
  tri(half, y0, -half, -half, y0, -half, 0, y1, 0);
  tri(-half, y0, -half, -half, y0, half, 0, y1, 0);
  return out;
}

/** Invert every triangle's winding order. */
function flipWinding(positions: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i + 8 < positions.length; i += 9) {
    out.push(
      positions[i], positions[i + 1], positions[i + 2],
      positions[i + 6], positions[i + 7], positions[i + 8],
      positions[i + 3], positions[i + 4], positions[i + 5],
    );
  }
  return out;
}

describe("lidLipVolume", () => {
  it("computes the exact volume of a box above any horizontal cut plane", () => {
    const box = boxPositions(-5, 0, -4, 5, 10, 4); // 10 × 10 × 8 = 800
    expect(meshVolumeAbove(box, -1)).toBeCloseTo(800, 6);
    expect(meshVolumeAbove(box, 0)).toBeCloseTo(800, 6);
    expect(meshVolumeAbove(box, 2)).toBeCloseTo(640, 6);
    expect(meshVolumeAbove(box, 7.5)).toBeCloseTo(200, 6);
    expect(meshVolumeAbove(box, 10)).toBeCloseTo(0, 6);
    expect(meshVolumeAbove(box, 12)).toBeCloseTo(0, 6);
  });

  it("clips sloped triangles crossing the cut plane (both 1-above and 2-above cases)", () => {
    // Upright pyramid: base 4 × 4 at y = 0, apex at y = 4 -> total volume 16 * 4 / 3 = 64/3.
    // Above y = 2 is a half-scale pyramid (base 2 × 2, height 2) -> volume 4 * 2 / 3 = 8/3.
    const upright = pyramidPositions(2, 0, 4);
    expect(meshVolumeAbove(upright, 0)).toBeCloseTo(64 / 3, 6);
    expect(meshVolumeAbove(upright, 2)).toBeCloseTo(8 / 3, 6);

    // Inverted pyramid: apex at y = 0, base 4 × 4 at y = 4 (2 vertices above y = 2 on every side).
    // Above y = 2 is a frustum: total 64/3 minus bottom half-pyramid 8/3 = 56/3.
    const inverted = flipWinding(pyramidPositions(2, 4, 0));
    expect(meshVolumeAbove(inverted, 0)).toBeCloseTo(64 / 3, 6);
    expect(meshVolumeAbove(inverted, 2)).toBeCloseTo(56 / 3, 6);
  });

  it("measures only what stands above the plate, ignoring magnet pockets below it and any Y offset", () => {
    // Plate: 60 × 40 × 2 at y ∈ [5, 7], plus a 4-wall lip ring standing at y ∈ [7, 11] (outer 50×30, inner 46×26 -> area 248, vol 992).
    const plate = boxPositions(-30, 5, -20, 30, 7, 20);
    const lipNorth = boxPositions(-25, 7, -15, 25, 11, -13);
    const lipSouth = boxPositions(-25, 7, 13, 25, 11, 15);
    const lipWest = boxPositions(-25, 7, -13, -23, 11, 13);
    const lipEast = boxPositions(23, 7, -13, 25, 11, 13);
    // Inverted box inside the plate [5.5, 7] representing a magnet pocket opening at the plate's underside y = 7.
    const pocket = flipWinding(boxPositions(-28, 5.5, -18, -22, 7, -12));

    const lidWithLip = [...plate, ...lipNorth, ...lipSouth, ...lipWest, ...lipEast];
    const lidWithLipAndPocket = [...lidWithLip, ...pocket];
    const expectedRingVolume = (50 * 30 - 46 * 26) * 4;

    expect(meshLidLipVolume(lidWithLip, 2)).toBeCloseTo(expectedRingVolume, 6);
    expect(meshLidLipVolume(lidWithLipAndPocket, 2)).toBeCloseTo(expectedRingVolume, 6);
    // Flat plate only -> 0
    expect(meshLidLipVolume(plate, 2)).toBeCloseTo(0, 6);
  });

  it("handles inverted winding, empty meshes, and non-finite inputs", () => {
    const flipped = flipWinding(boxPositions(0, 0, 0, 10, 6, 10));
    expect(meshLidLipVolume(flipped, 2)).toBeCloseTo(400, 6);
    expect(meshVolumeAbove([], 2)).toBe(0);
    expect(meshLidLipVolume([], 2)).toBe(0);
    expect(Number.isNaN(meshVolumeAbove([0, Number.NaN, 0, 1, 0, 0, 0, 1, 0], 0))).toBe(true);
    expect(Number.isNaN(meshLidLipVolume(flipped, -1))).toBe(true);
  });
});
