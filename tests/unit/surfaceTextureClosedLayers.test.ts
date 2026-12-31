import { describe, expect, it } from "vitest";
import { createSurfaceTextureSession, normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { prepareSurfaceBase, sliceByField, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

type Vec3 = [number, number, number];

/** A closed box standing on the plate, inside frame (y up), faces wound outward. */
function box(w: number, h: number, d: number): number[] {
  const [x0, x1, y0, y1, z0, z1] = [-w / 2, w / 2, 0, h, -d / 2, d / 2];
  const p: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [3, 2, 6], [3, 6, 7], [0, 3, 7], [0, 7, 4], [1, 5, 6], [1, 6, 2]];
  return faces.flatMap((face) => face.flatMap((i) => p[i]));
}

const CLOSED = { shells: 1, openEdges: 0, nonManifoldEdges: 0 };

/*
 * Seen while checking Discussion #2232: bumps 1.5 mm apart on a slab with smooth edges came out with holes, and a second
 * layer of texture after a dense first one stayed plain.
 */
describe("closed meshes under surface textures", () => {
  it("cuts a triangle squeezed to a line without leaving a hole", () => {
    // A tetrahedron whose edge P-Q holds the point M on one of its two sides: the triangle P, M, Q closes it, without area.
    const vertices = Float64Array.from([0, 0, 0, 10, 0, 0, 4, 0, 0, 5, 8, 0, 5, 3, 7]);
    const [P, Q, M, R, S] = [0, 1, 2, 3, 4];
    const indices = Uint32Array.from([P, Q, M, P, M, S, M, Q, S, P, R, Q, P, S, R, Q, R, S]);
    expect(surfaceMeshReport(indices, 5)).toEqual(CLOSED);
    const field = Float64Array.from({ length: 5 }, (_, i) => vertices[i * 3]);
    const cut = sliceByField({ vertices, indices, parents: Uint32Array.from({ length: 6 }, (_, f) => f) }, field, (i, j) => field[j] - field[i], 1e6, [1, 2, 3, 5, 6, 7, 8], new Uint8Array(6).fill(1));
    expect(cut.indices.length).toBeGreaterThan(indices.length);
    expect(surfaceMeshReport(cut.indices, cut.vertices.length / 3)).toEqual(CLOSED);
  });

  it("does not lay a body onto itself when it takes near points together", () => {
    for (const height of [0.005, 0.00004]) {
      const base = prepareSurfaceBase(box(10, height, 10));
      expect(surfaceMeshReport(base.indices, base.vertices.length / 3), `${height} mm`).toEqual(CLOSED);
    }
  });

  it("leaves a body that comes open as it is, flat triangles on its rim left out", () => {
    // A box without its top, and a triangle without area across two of its rim's edges.
    const open = box(10, 10, 10).filter((_, i) => i < 18 || i >= 36);
    const base = prepareSurfaceBase([...open, -5, 10, -5, 0, 10, -5, 5, 10, -5]);
    expect(base.indices.length / 3).toBe(prepareSurfaceBase(open).indices.length / 3);
    expect(base.removed.degenerate).toBe(1);
    expect(surfaceMeshReport(base.indices, base.vertices.length / 3)).toEqual({ shells: 1, openEdges: 4, nonManifoldEdges: 0 });
  });

  it("stays closed under three layers", { timeout: 120_000 }, () => {
    let positions: ArrayLike<number> = box(50, 50, 50);
    const layers = [{ pattern: "honeycomb", spacing: 4, exceptFaces: ["top", "front"] }, { pattern: "bumps", spacing: 3, faces: ["top"] }, { pattern: "knurl", spacing: 3, faces: ["front"] }];
    for (const layer of layers) {
      const { vertices, indices } = createSurfaceTextureSession(positions).apply(normalizeSurfaceTexture({ depth: 0.3, profile: "round", projection: "allRound", bottomFree: 0, topFree: 0, ...layer }), { preview: true });
      expect(surfaceMeshReport(indices, vertices.length / 3), layer.pattern).toEqual(CLOSED);
      expect(vertices.every(Number.isFinite)).toBe(true);
      positions = Float64Array.from({ length: indices.length * 3 }, (_, i) => vertices[indices[Math.floor(i / 3)] * 3 + (i % 3)]);
    }
  });

  it("gives a second layer its pattern after a first one that took most of the budget", { timeout: 60_000 }, () => {
    const make = (positions: ArrayLike<number>, settings: Record<string, unknown>) => {
      const { vertices, indices } = createSurfaceTextureSession(positions).apply(normalizeSurfaceTexture({ depth: 0.3, profile: "round", projection: "allRound", bottomFree: 0, topFree: 0, ...settings }), { maxTriangles: 100_000 });
      return { vertices, indices, positions: Float64Array.from({ length: indices.length * 3 }, (_, i) => vertices[indices[Math.floor(i / 3)] * 3 + (i % 3)]) };
    };
    const sides = make(box(30, 30, 30), { pattern: "honeycomb", spacing: 5, exceptFaces: ["top"] });
    // More than half of the budget, where the second layer got nothing.
    expect(sides.indices.length / 3).toBeGreaterThan(50_000);
    const both = make(sides.positions, { pattern: "bumps", spacing: 3, faces: ["top"] });
    let sunk = 0;
    for (let i = 0; i < both.positions.length; i += 3) {
      const [x, y, z] = [both.positions[i], both.positions[i + 1], both.positions[i + 2]];
      if (y > 29.5 && y < 29.8 && Math.abs(x) < 13 && Math.abs(z) < 13) sunk += 1;
    }
    expect(sunk).toBeGreaterThan(1000);
    expect(both.indices.length / 3).toBeLessThanOrEqual(100_000);
    expect(surfaceMeshReport(both.indices, both.vertices.length / 3)).toEqual(CLOSED);
  });
});
