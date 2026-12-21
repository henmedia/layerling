import { describe, expect, it } from "vitest";
import { segmentMesh, weldMesh } from "@/lib/meshSurfaceSegments";

/*
 * Manifold boolean outputs (e.g. Hollow insert, Support rib) can contain collinear sliver triangles
 * along a seam between two planes. Their area is near zero and their normal is undefined, so growPlane
 * left them as standalone degenerate 2-edge plane regions that broke OCCT sewing (especially when mirrored).
 * Step 5 of segmentMesh must absorb such near-zero-area slivers into a touching plane that contains their corners.
 */

describe("segmentMesh absorbs zero-area collinear planar slivers (Audit gp8-02)", () => {
  it("absorbs a collinear sliver on a box edge instead of creating a 7th degenerate plane", () => {
    // Unit box [0,10]^3 with an extra vertex M=(5,0,0) on the bottom-front edge and a zero-area
    // collinear sliver [0, M, 1] spliced between the bottom face and the front face.
    const pts: [number, number, number][] = [
      [0, 0, 0],   // 0
      [10, 0, 0],  // 1
      [10, 10, 0], // 2
      [0, 10, 0],  // 3
      [0, 0, 10],  // 4
      [10, 0, 10], // 5
      [10, 10, 10],// 6
      [0, 10, 10], // 7
      [5, 0, 0],   // 8: midpoint on edge (0,1)
    ];
    const tris: [number, number, number][] = [
      // Bottom (y=0, normal -y), split along (0,8,1) via midpoint 8
      [0, 8, 5], [8, 1, 5], [0, 5, 4],
      // Collinear zero-area sliver along edge 0-8-1 (shared edges: (0,8) and (8,1) with bottom, (1,0) with front)
      [0, 1, 8],
      // Front (z=0, normal -z), using unsplit edge (0,1)
      [0, 3, 2], [0, 2, 1],
      // Back (z=10, normal +z)
      [4, 5, 6], [4, 6, 7],
      // Top (y=10, normal +y)
      [3, 7, 6], [3, 6, 2],
      // Left (x=0, normal -x)
      [0, 4, 7], [0, 7, 3],
      // Right (x=10, normal +x)
      [1, 2, 6], [1, 6, 5],
    ];
    const positions = new Float64Array(pts.flat());
    const indices = new Uint32Array(tris.flat());
    const welded = weldMesh(positions, indices);
    const seg = segmentMesh(welded);
    expect(seg).not.toBeNull();
    // Only the 6 true box planes should remain; the zero-area sliver must be absorbed.
    expect(seg!.regions).toHaveLength(6);
    expect(seg!.regions.every((r) => r.surface.kind === "plane")).toBe(true);
  });
});
