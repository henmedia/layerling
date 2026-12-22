import { describe, expect, it } from "vitest";
import { closeSeams, meshIsClosed } from "@/lib/meshSeams";

/** Build an n x n grid of disconnected triangles lying strictly in the YZ plane (x = 0). */
function yzPlaneSoup(n: number) {
  const positions: number[] = [];
  const faces: number[] = [];
  let idx = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const y0 = i * 2;
      const z0 = j * 2;
      positions.push(0, y0, z0, 0, y0 + 1, z0, 0, y0, z0 + 1);
      faces.push(idx, idx + 1, idx + 2);
      idx += 3;
      positions.push(0, y0 + 1, z0 + 1, 0, y0, z0 + 1, 0, y0 + 1, z0);
      faces.push(idx, idx + 1, idx + 2);
      idx += 3;
    }
  }
  return { positions, faces };
}

describe("Audit gp30-01: closeSeams YZ-plane O(N^2) avoidance and non-finite coordinates", () => {
  it("handles a 12,800-triangle YZ-plane (x = 0) open soup in linear time without quadratic slowdown", () => {
    const { positions, faces } = yzPlaneSoup(80); // 12,800 triangles, 38,400 open edges all at x = 0
    const start = performance.now();
    const result = closeSeams(positions, faces, 1e-6);
    const elapsed = performance.now() - start;
    expect(result.faces.length / 3).toBe(12_800);
    expect(result.closed).toBe(false);
    // Unpatched O(N^2) x-only scan takes >3,000 ms; spatial grid finishes well under 400 ms.
    expect(elapsed).toBeLessThan(400);
  });

  it("closes a finite T-junction cleanly even when unrelated triangles contain NaN or Infinity coordinates", () => {
    // Two triangles sharing an edge on x = 0 where the second side is split at midpoint (0, 5, 0),
    // plus corrupt triangles with NaN/Infinity coordinates in X, Y, and Z placed away from x = 0.
    const positions = [
      // Corrupt triangles with Infinity / NaN
      Infinity, 0, 0, Infinity, 1, 0, Infinity, 0, 1,
      -Infinity, 0, 0, -Infinity, 1, 0, -Infinity, 0, 1,
      5, NaN, 0, 5, 1, 0, 5, 0, 1,
      // Valid finite triangle (0,0,0)-(0,10,0)-(0,0,10) whose edge (0,0,0)-(0,10,0) has a T-junction at (0,5,0)
      0, 0, 0, 0, 10, 0, 0, 0, 10,
      // Two adjacent half-triangles along that edge meeting at (0, 5, 0)
      0, 5, 0, 0, 0, 0, 0, 0, -10,
      0, 10, 0, 0, 5, 0, 0, 0, -10,
    ];
    const faces = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
    const result = closeSeams(positions, faces, 1e-6);
    // The valid triangle (source 3) must be split into 2 triangles at (0, 5, 0).
    const fromBig = result.source.filter((src) => src === 3);
    expect(fromBig).toHaveLength(2);
  });

  it("closes a small box (<= 10 triangles with a split face) identically", () => {
    // Tetrahedron (4 faces) with face 0 split on one edge: neighbour face 1 must be split to close the mesh.
    const a = [0, 0, 0], b = [10, 0, 0], c = [0, 10, 0], d = [0, 0, 10];
    const m = [5, 0, 0]; // midpoint of a-b
    const positions = [
      // Face 0 (a, c, b) split into (a, c, m) and (m, c, b)
      ...a, ...c, ...m,
      ...m, ...c, ...b,
      // Face 1 (a, b, d) — shares edge a-b, must be split at m
      ...a, ...b, ...d,
      // Face 2 (b, c, d)
      ...b, ...c, ...d,
      // Face 3 (c, a, d)
      ...c, ...a, ...d,
    ];
    const faces = Array.from({ length: positions.length / 3 }, (_, i) => i);
    const result = closeSeams(positions, faces, 1e-6);
    expect(result.closed).toBe(true);
    expect(result.faces.length / 3).toBe(6);
    expect(meshIsClosed(result.faces)).toBe(true);
  });
});
