import { describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  createSurfaceTextureSession,
  makeSurfaceTextureLayout,
  normalizeSurfaceTexture,
  surfaceTexturePositions,
  surfaceTextureValueAt,
  type SurfaceTextureResult,
} from "@/lib/surfaceTexture";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { analyzeTriangleSoup } from "@/lib/svgImport";

/**
 * Squares as a checkerboard (Discussion #2801): every other square, as the dark ones of a chessboard, less deep or high
 * by a share of the depth; at the full share only every other square stands out, and with the pattern as a part of its
 * own the board comes in two colours. Round a body an even number goes round, so the board closes at the seam.
 */

type Vec3 = [number, number, number];

/** A closed box standing on the plate, inside frame (y up, the front at z = d / 2), faces wound outward. */
function box(w: number, h: number, d: number): number[] {
  const [x0, x1, y0, y1, z0, z1] = [-w / 2, w / 2, 0, h, -d / 2, d / 2];
  const p: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7], [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2]];
  return faces.flatMap((face) => face.flatMap((i) => p[i]));
}

/** A closed cylinder standing on the plate (inside frame, y up), faces wound outward. */
function cylinder(radius: number, height: number, segments = 96): number[] {
  const out: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3) => out.push(...a, ...b, ...c);
  const at = (k: number, y: number): Vec3 => {
    const a = (2 * Math.PI * k) / segments;
    return [radius * Math.cos(a), y, radius * Math.sin(a)];
  };
  for (let k = 0; k < segments; k += 1) {
    tri(at(k, 0), at(k, height), at(k + 1, height));
    tri(at(k, 0), at(k + 1, height), at(k + 1, 0));
    tri([0, height, 0], at(k + 1, height), at(k, height));
    tri([0, 0, 0], at(k, 0), at(k + 1, 0));
  }
  return out;
}

function volume(positions: ArrayLike<number>) {
  let sum = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => positions[i + k]);
    sum += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return sum;
}

function partPositions(part: NonNullable<SurfaceTextureResult["part"]>) {
  return Array.from(part.indices, (i) => [part.vertices[i * 3], part.vertices[i * 3 + 1], part.vertices[i * 3 + 2]]).flat();
}

function expectClosed(result: SurfaceTextureResult) {
  expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
  const analysis = analyzeTriangleSoup(surfaceTexturePositions(result));
  expect(analysis.degenerateTriangles).toBe(0);
  expect(analysis.boundaryEdges).toBe(0);
  expect(analysis.nonManifoldEdges).toBe(0);
}

const BOX = { w: 40, h: 30, d: 25 };
const FRONT = BOX.d / 2;

describe("squares as a checkerboard", () => {
  it("knows the setting: off by default, a share from 0 to 1", () => {
    expect(normalizeSurfaceTexture({ pattern: "squares" }).tileChecker).toBe(0);
    expect(normalizeSurfaceTexture({ pattern: "squares", tileChecker: "0.5" }).tileChecker).toBe(0.5);
    expect(normalizeSurfaceTexture({ pattern: "squares", tileChecker: 3 }).tileChecker).toBe(1);
    expect(normalizeSurfaceTexture({ pattern: "squares", tileChecker: -1 }).tileChecker).toBe(0);
  });

  it("lowers every other square by the share, a wall in the gap as high as the square it bounds", () => {
    const session = createSurfaceTextureSession(box(BOX.w, BOX.h, BOX.d));
    for (const share of [0.5, 1]) {
      const s = normalizeSurfaceTexture({ pattern: "squares", spacing: 3.2, tileGap: 3.2, tileChecker: share });
      const layout = makeSurfaceTextureLayout(session.base, { ...s, projection: "allRound" });
      // The front's middle square begins at (-1.6, h / 2 - 1.6), the squares 6.4 mm apart (see surfaceTextureTiles).
      const oy = BOX.h / 2 - 1.6;
      const value = (x: number, y: number) => +surfaceTextureValueAt(x, -FRONT, y, 0, -1, 0, s, layout).toFixed(9);
      const other = 1 - share;
      // The middle square and its diagonal neighbours stand to the full height; those beside it, above and below, lower.
      expect([value(0, oy + 1.6), value(6.4, oy + 1.6 + 6.4), value(-6.4, oy + 1.6 - 6.4)]).toEqual([1, 1, 1]);
      expect([value(6.4, oy + 1.6), value(-6.4, oy + 1.6), value(0, oy + 1.6 + 6.4), value(0, oy + 1.6 - 6.4)]).toEqual([other, other, other, other]);
      // Halfway down the wall on either side of the gap between them: the middle square's, then the lower one's.
      expect(value(1.65, oy + 1)).toBe(0.5);
      expect(value(4.75, oy + 1)).toBe(+(0.5 * other).toFixed(9));
      expect(value(3.2, oy + 1)).toBe(0);
    }
  });

  it("raises only every other square at the full share, the body closed, and as its own part half as much", () => {
    const session = createSurfaceTextureSession(box(BOX.w, BOX.h, BOX.d));
    const all = session.apply({ pattern: "squares", spacing: 4, tileGap: 1, patternPart: true });
    const board = session.apply({ pattern: "squares", spacing: 4, tileGap: 1, patternPart: true, tileChecker: 1 });
    expectClosed(board);
    expect(all.part && board.part).toBeTruthy();
    // The squares that stand out come as the second colour: about half the volume of all squares.
    const ratio = volume(partPositions(board.part!)) / volume(partPositions(all.part!));
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.6);
    // And the body itself is the plain box under them, with every other square on top.
    expect(volume(surfaceTexturePositions(board))).toBeLessThan(volume(surfaceTexturePositions(all)));
  }, 120_000);

  it("goes round a cylinder with an even number of squares, so the board closes at the seam", () => {
    for (const spacing of [3, 3.2, 3.6, 4]) {
      const plain = applySurfaceTexture(cylinder(12, 20), { pattern: "squares", spacing, tileGap: 1.4 });
      const board = applySurfaceTexture(cylinder(12, 20), { pattern: "squares", spacing, tileGap: 1.4, tileChecker: 1 });
      expectClosed(board);
      const k = board.stats.around!;
      expect(k % 2).toBe(0);
      // The nearest even number to what goes round without the checkerboard.
      expect(Math.abs(k - plain.stats.around!)).toBeLessThanOrEqual(1);
      expect(board.stats.tiles!.size).toBe(spacing);
    }
  }, 180_000);

  it("goes up to two squares round a cylinder that only has room for one and a bit", () => {
    // 16.8 mm round: 1.4 periods of 12 mm. One square would leave the seam with its own colour next to it.
    const board = applySurfaceTexture(cylinder(2.6738, 12), { pattern: "squares", spacing: 2, tileGap: 10, tileChecker: 1 });
    expect(board.stats.around).toBe(2);
  }, 120_000);
});
