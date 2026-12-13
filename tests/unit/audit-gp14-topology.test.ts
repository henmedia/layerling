import { describe, expect, it } from "vitest";
import type { MeshSegmentation } from "@/lib/meshSurfaceSegments";
import { buildTopology } from "@/lib/meshSurfaceTopology";
import { cross, norm, sub, unit, type V3 } from "@/lib/meshSurfaceFit";

/**
 * Closed triangular mesh (a 4-sided pyramid with one side triangle split into a separate region
 * meeting the base at only a single vertex `v0`), so the boundary between the base (piece 0)
 * and the main side (piece 1) is a non-closed chain that starts and ends at the same corner `v0`:
 * `[0, 1, 2, 3, 0]` on one side and `[0, 3, 2, 1, 0]` on the other.
 */
function singleCornerRimSegmentation(): MeshSegmentation {
  // Base square at y = 0: 0=(0,0,0), 1=(10,0,0), 2=(10,0,10), 3=(0,0,10)
  // Apex: 4=(5,10,5), plus a point 5=(0,5,5) splitting face (3,0,4) into two triangles so region 2 touches vertex 0 only.
  const points: V3[] = [
    [0, 0, 0],   // 0 (the single corner on the base rim)
    [10, 0, 0],  // 1
    [10, 0, 10], // 2
    [0, 0, 10],  // 3
    [5, 10, 5],  // 4 (apex)
    [0, 5, 5],   // 5 (midpoint on edge 3-4-0)
  ];
  // Outward-facing triangles (CCW from outside):
  // Base (facing -y): (0,3,2), (0,2,1)
  // Side 1 (0-1-4): (0,1,4)
  // Side 2 (1-2-4): (1,2,4)
  // Side 3 (2-3-4): (2,3,4)
  // Side 4 split using 5: (3,0,5), (0,4,5), (4,3,5)
  // Region 0 (base): t0, t1
  // Region 1 (main sides): t2, t3, t4, t5, t7 (touches base along 0-1, 1-2, 2-3, 3-0)
  // Region 2 (patch touching vertex 0, 4, 5 only): t6 = (0,4,5)
  const triangles: [number, number, number][] = [
    [0, 3, 2], // 0: base
    [0, 2, 1], // 1: base
    [0, 1, 4], // 2: side
    [1, 2, 4], // 3: side
    [2, 3, 4], // 4: side
    [3, 0, 5], // 5: side
    [0, 4, 5], // 6: separate region touching vertex 0 (makes 0 a 3-piece corner)
    [4, 3, 5], // 7: side
  ];

  // Build exact edge adjacency
  const edgeMap = new Map<string, number>();
  const neighbors = new Int32Array(triangles.length * 3).fill(-1);
  for (let t = 0; t < triangles.length; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      const a = triangles[t][k];
      const b = triangles[t][(k + 1) % 3];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      const prev = edgeMap.get(key);
      if (prev === undefined) {
        edgeMap.set(key, t * 3 + k);
      } else {
        neighbors[prev] = t;
        neighbors[t * 3 + k] = Math.floor(prev / 3);
      }
    }
  }

  const normals = triangles.map(([a, b, c]) => unit(cross(sub(points[b], points[a]), sub(points[c], points[a]))));
  const areas = triangles.map(([a, b, c]) => norm(cross(sub(points[b], points[a]), sub(points[c], points[a]))) / 2);

  const regionOfTriangle = new Int32Array([0, 0, 1, 1, 1, 1, 2, 1]);
  return {
    mesh: { points, triangles },
    neighbors,
    normals,
    areas,
    tolerance: 0.01,
    regionOfTriangle,
    regions: [
      { id: 0, surface: { kind: "plane", normal: [0, -1, 0], offset: 0 }, triangles: [0, 1], facet: true },
      { id: 1, surface: { kind: "plane", normal: [0, 1, 0], offset: 0 }, triangles: [2, 3, 4, 5, 7], facet: true },
      { id: 2, surface: { kind: "plane", normal: [-1, 0, 0], offset: 0 }, triangles: [6], facet: true },
    ],
  };
}

describe("buildTopology canonicalChain for single-corner seam loops", () => {
  it("shares one chain when a non-closed boundary starts and ends at the same corner", () => {
    const topo = buildTopology(singleCornerRimSegmentation());
    expect(topo).not.toBeNull();
    // Base (piece 0) and main side (piece 1) share the rim [0, 3, 2, 1, 0] / [0, 1, 2, 3, 0].
    const rimChains = topo!.chains.filter(
      (c) => (c.left === 0 && c.right === 1) || (c.left === 1 && c.right === 0),
    );
    expect(rimChains).toHaveLength(1);
    expect(rimChains[0].closed).toBe(false);
    expect(rimChains[0].vertices[0]).toBe(0);
    expect(rimChains[0].vertices[rimChains[0].vertices.length - 1]).toBe(0);

    // One loop uses the chain forward and the other uses the same chain reversed.
    const uses = topo!.loops.flatMap((loop) =>
      loop.parts.filter((part) => part.chain === rimChains[0].id).map((part) => ({ piece: loop.piece, reversed: part.reversed })),
    );
    expect(uses).toHaveLength(2);
    expect(uses.map((u) => u.reversed).sort()).toEqual([false, true]);
  });
});
