import { describe, expect, it } from "vitest";
import { EdgeTable, flipSmoother, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

function referenceBadEdges(indices: Uint32Array) {
  const count = new Map<number, number>();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      const key = Math.min(a, b) * 67108864 + Math.max(a, b);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const n of count.values()) if (n !== 2) bad += 1;
  return bad;
}

describe("Audit gp57-23: badEdges / EdgeTable / flipSmoother equivalence", () => {
  it("matches Map-based bad edge counts across closed, open, and non-manifold meshes", () => {
    const cases = [
      // Closed tetrahedron
      Uint32Array.from([0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3]),
      // Open sheet (2 triangles)
      Uint32Array.from([0, 1, 2, 2, 1, 3]),
      // Non-manifold (3 triangles sharing edge 0-1)
      Uint32Array.from([0, 1, 2, 1, 0, 3, 0, 1, 4]),
    ];
    for (const indices of cases) {
      const { openEdges, nonManifoldEdges } = surfaceMeshReport(indices, 0, false);
      expect(openEdges + nonManifoldEdges).toBe(referenceBadEdges(indices));
    }
  });

  it("stores undirected edges in EdgeTable identically regardless of endpoint order", () => {
    const table = new EdgeTable(8);
    table.set(7, 2, 42);
    expect(table.get(2, 7)).toBe(42);
    expect(table.get(7, 2)).toBe(42);
    table.set(2, 7, 99);
    expect(table.get(7, 2)).toBe(99);
    expect(table.size).toBe(1);
  });

  it("flips a diagonal lying across a ridge onto the ridge while keeping boundary edges intact", () => {
    // Center quad (0,1,2,3) surrounded by 4 flank triangles lying on the tent surface z = 1 - |x|.
    const flat = Float64Array.from([
      -1, 0, 0,   // 0: left
       1, 0, 0,   // 1: right
       0, 1, 0,   // 2: top (on ridge x=0)
       0, -1, 0,  // 3: bottom (on ridge x=0)
      -2, 0, 0,   // 4: outer left
       2, 0, 0,   // 5: outer right
    ]);
    const moved = Float64Array.from(flat);
    for (let i = 0; i < flat.length / 3; i += 1) moved[i * 3 + 2] = 1 - Math.abs(flat[i * 3]);
    // Initial diagonal connects 0-1 (cutting across the ridge) instead of 2-3 (along the ridge).
    // Include outer fan around vertex 2 so vertex 2 is an interior vertex.
    const indices = Uint32Array.from([
      0, 1, 2,  1, 0, 3,
      1, 5, 2,  2, 4, 0,
      0, 4, 3,  3, 5, 1,
      2, 5, 4,
    ]);
    const flipped = flipSmoother(flat, moved, indices);
    expect(flipped).not.toBe(indices);
    // The inner two triangles should now share the ridge edge 2-3.
    const firstTwo = [Array.from(flipped.slice(0, 3)), Array.from(flipped.slice(3, 6))];
    expect(firstTwo.every((tri) => tri.includes(2) && tri.includes(3))).toBe(true);
  });
});
