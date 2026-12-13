import { describe, expect, it } from "vitest";
import { closeTJunctions, normalsAndCreases } from "@/lib/surfaceTextureMesh";
import { nearestOnOutline, prismOutline } from "@/lib/surfaceTextureOutline";
import { unfoldSurface } from "@/lib/surfaceTextureUnfold";

describe("audit 13: surfaceTextureMesh, surfaceTextureUnfold, and surfaceTextureOutline", () => {
  it("closeTJunctions does not split a sliver triangle at its own opposite vertex", () => {
    // Open sliver triangle (0, 1, 2): edge 0-1 has length 10, apex 2 is 5e-4 mm off edge 0-1 (<= tol = 1e-3).
    const v = new Float64Array([
      0, 0, 0,
      10, 0, 0,
      5, 5e-4, 0,
    ]);
    const indices = new Uint32Array([0, 1, 2]);
    const res = closeTJunctions(v, indices);
    expect(res.closed).toBe(0);
    expect(Array.from(res.indices)).toEqual([0, 1, 2]);
  });

  it("unfoldSurface unfolds a 180-deg back-to-back fold instead of mapping the back face over the front face", () => {
    // Two triangles sharing edge (0, 1) along X from (0,0,0) to (10,0,0):
    // Face 0: (0,0,0), (10,0,0), (5,10,0) -> normal (0, 0, +1)
    // Face 1: (10,0,0), (0,0,0), (5,10,0) -> opposite normal (0, 0, -1), folded 180 deg across edge (0,1).
    // Use a separate vertex 3 at (5, 10, 0) for face 1 so the two faces have distinct vertices off the hinge edge.
    const vertices = new Float64Array([
      0, 0, 0,
      10, 0, 0,
      5, 10, 0,
      5, 10, 0,
    ]);
    const indices = new Uint32Array([
      0, 1, 2,
      1, 0, 3,
    ]);
    const unfolded = unfoldSurface({ vertices, indices }, [5, 5, 0], { face: 0, fold: true });
    expect(unfolded).not.toBeNull();
    // Vertex 2 (front face tip) and vertex 3 (back face tip) must unfold to OPPOSITE sides of the hinge edge (0, 1),
    // not to the exact same UV coordinate!
    const u2 = unfolded!.U[2], v2 = unfolded!.V[2];
    const u3 = unfolded!.U[3], v3 = unfolded!.V[3];
    const dist = Math.hypot(u2 - u3, v2 - v3);
    expect(dist).toBeGreaterThan(15);
  });

  it("normalsAndCreases with base and parents produces bit-identical results", () => {
    // Unit cube (base) with each face subdivided once (refined)
    const baseV = new Float64Array([
      0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0,
      0, 0, 10, 10, 0, 10, 10, 10, 10, 0, 10, 10,
    ]);
    const baseI = new Uint32Array([
      0, 2, 1, 0, 3, 2,
      4, 5, 6, 4, 6, 7,
      0, 1, 5, 0, 5, 4,
      2, 3, 7, 2, 7, 6,
      0, 4, 7, 0, 7, 3,
      1, 2, 6, 1, 6, 5,
    ]);
    const parents = new Uint32Array(baseI.length / 3);
    for (let i = 0; i < parents.length; i += 1) parents[i] = i;

    const got = normalsAndCreases(baseV, baseI, 30, { vertices: baseV, indices: baseI }, parents);
    const plain = normalsAndCreases(baseV, baseI, 30);
    expect(Array.from(got.normals)).toEqual(Array.from(plain.normals));
    expect(Array.from(got.crease)).toEqual(Array.from(plain.crease));
    expect(Array.from(got.down)).toEqual(Array.from(plain.down));
    expect(Array.from(got.up)).toEqual(Array.from(plain.up));
  });

  it("prismOutline and nearestOnOutline return exact distances across repeated queries", () => {
    // Axis-aligned box prism along Z (ax=2, i1=0, i2=1)
    const vertices = new Float64Array([
      0, 0, 0, 20, 0, 0, 20, 10, 0, 0, 10, 0,
      0, 0, 15, 20, 0, 15, 20, 10, 15, 0, 10, 15,
    ]);
    const indices = new Uint32Array([
      0, 2, 1, 0, 3, 2,
      4, 5, 6, 4, 6, 7,
      0, 1, 5, 0, 5, 4,
      2, 3, 7, 2, 7, 6,
      0, 4, 7, 0, 7, 3,
      1, 2, 6, 1, 6, 5,
    ]);
    const outline = prismOutline({ vertices, indices }, 2, 0, 1, 30);
    expect(outline).not.toBeNull();
    const q1 = nearestOnOutline(outline!, 10, 2);
    const q2 = nearestOnOutline(outline!, 10, 2);
    const q3 = nearestOnOutline(outline!, 19, 5);
    expect(q1.distance).toBeCloseTo(2, 6);
    expect(q2).toEqual(q1);
    expect(q3.distance).toBeCloseTo(1, 6);
  });
});
