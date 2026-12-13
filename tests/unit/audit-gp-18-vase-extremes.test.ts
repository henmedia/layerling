import { describe, expect, it } from "vitest";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";

/** Signed volume of a closed triangle mesh (positive = outward normals). */
function meshVolume(vertices: ArrayLike<number>, indices: ArrayLike<number>): number {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3, i1 = indices[i + 1] * 3, i2 = indices[i + 2] * 3;
    const ax = vertices[i0], ay = vertices[i0 + 1], az = vertices[i0 + 2];
    const bx = vertices[i1], by = vertices[i1 + 1], bz = vertices[i1 + 2];
    const cx = vertices[i2], cy = vertices[i2 + 1], cz = vertices[i2 + 2];
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return vol;
}

/** Counts boundary (count === 1) and non-manifold (count > 2) edges on an indexed mesh. */
function edgeCounts(indices: ArrayLike<number>, vertexCount: number) {
  const keys = new Float64Array(indices.length);
  let k = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    keys[k++] = (a < b ? a : b) * vertexCount + (a < b ? b : a);
    keys[k++] = (b < c ? b : c) * vertexCount + (b < c ? c : b);
    keys[k++] = (c < a ? c : a) * vertexCount + (c < a ? a : c);
  }
  keys.sort();
  let boundary = 0;
  let nonManifold = 0;
  let i = 0;
  while (i < keys.length) {
    let j = i + 1;
    while (j < keys.length && keys[j] === keys[i]) j += 1;
    const n = j - i;
    if (n === 1) boundary += 1;
    else if (n > 2) nonManifold += 1;
    i = j;
  }
  return { boundary, nonManifold };
}

function expectValidMesh(mesh: { vertices: ArrayLike<number>; indices: ArrayLike<number>; triangleCount?: number }, label: string) {
  const { vertices, indices } = mesh;
  expect(indices.length, `${label}: non-empty`).toBeGreaterThan(0);
  let nonFinite = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    if (!Number.isFinite(vertices[i])) nonFinite += 1;
  }
  expect(nonFinite, `${label}: finite vertices`).toBe(0);
  const vol = meshVolume(vertices, indices);
  expect(vol, `${label}: positive volume`).toBeGreaterThan(0);
  const edges = edgeCounts(indices, vertices.length / 3);
  expect(edges, `${label}: watertight`).toEqual({ boundary: 0, nonManifold: 0 });
}

describe("Audit gp-18: vase extremes", () => {
  it("caps Voronoi grid points to the per-quality budget on large fine vases", () => {
    // At entwurf (budget 200,000), 300 x 400 mm with voronoiGap 0.3 would otherwise allocate 2400 x 1200 = 2.88M quads.
    const mesh = buildVase({
      effect: "voronoi",
      quality: "entwurf",
      voronoiGap: 0.3,
      diameter: 300,
      height: 400,
    });
    expectValidMesh(mesh, "large-voronoi-entwurf");
    // Unbudgeted 2.88M quads produces ~10M triangles; budgeted entwurf stays well below 1.5M triangles.
    expect(mesh.triangleCount).toBeLessThan(1_500_000);
  });
});
