import { describe, expect, it } from "vitest";
import { mergeFlatPoints } from "@/lib/surfaceTextureMesh";
import { nearestSurfacePoint } from "@/lib/surfaceTextureUnfold";
import { woodFrame } from "@/lib/surfaceTextureWood";

describe("audit gp2-13: surface texture and unfold edge cases", () => {
  it("mergeFlatPoints preserves open-mesh boundary vertices instead of collapsing them inward", () => {
    // Open flat 2x1 quad grid on z=0 with an interior vertex v=4 and boundary vertices around it.
    // Boundary vertex v=1 (x=10, y=0) has 3 incident triangles (left, middle-left, middle-right) or we construct
    // a 3-triangle fan around a boundary vertex adjacent to an interior vertex.
    const vertices = new Float64Array([
      0, 0, 0,    // 0: boundary
      10, 0, 0,   // 1: boundary (3 triangles: (0,1,4), (1,5,4), (1,2,5) -> shares 2 tris with interior vertex 4? Wait: (0,1,4), (1,4,5) -> 2 tris with 4, plus (1,5,2) -> 3 tris total)
      20, 0, 0,   // 2: boundary
      0, 10, 0,   // 3: boundary
      10, 10, 0,  // 4: interior
      20, 10, 0,  // 5: boundary
      0, 20, 0,   // 6: boundary
      10, 20, 0,  // 7: boundary
      20, 20, 0,  // 8: boundary
    ]);
    // 2x2 grid of quads split so boundary vertex 1 has 3 triangles and shares 2 of them with interior vertex 4
    const indices = new Uint32Array([
      0, 1, 4,
      0, 4, 3,
      1, 5, 4,
      1, 2, 5,
      3, 4, 7,
      3, 7, 6,
      4, 5, 8,
      4, 8, 7,
    ]);
    const result = mergeFlatPoints(vertices, indices);
    // Compute total area of the open mesh — must stay 20x20 = 400 (no boundary dent)
    let area = 0;
    for (let t = 0; t < result.indices.length; t += 3) {
      const a = result.indices[t] * 3, b = result.indices[t + 1] * 3, c = result.indices[t + 2] * 3;
      const ux = vertices[b] - vertices[a], uy = vertices[b + 1] - vertices[a + 1];
      const vx = vertices[c] - vertices[a], vy = vertices[c + 1] - vertices[a + 1];
      area += 0.5 * Math.abs(ux * vy - uy * vx);
    }
    expect(area).toBeCloseTo(400, 6);
  });

  it("nearestSurfacePoint does not return NaN on degenerate a == b != c triangles", () => {
    const mesh = {
      vertices: new Float64Array([
        0, 0, 0,
        0, 0, 0,
        10, 0, 0,
      ]),
      indices: new Uint32Array([0, 1, 2]),
    };
    const hit = nearestSurfacePoint(mesh, [5, 2, 0]);
    expect(hit).not.toBeNull();
    expect(Number.isFinite(hit!.distance)).toBe(true);
    expect(hit!.point.every(Number.isFinite)).toBe(true);
  });

  it("woodFrame does not produce NaN knots when reach === 0", () => {
    const frame = woodFrame("log", 2, [0, 0], [0, 0, 0], [0, 0, 2], 5, 3, 42);
    expect(frame.knots.length).toBe(3);
    for (const knot of frame.knots) {
      expect(knot.at.every(Number.isFinite)).toBe(true);
      expect(knot.dir.every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(knot.radius)).toBe(true);
      expect(Number.isFinite(knot.reach)).toBe(true);
    }
  });
});
