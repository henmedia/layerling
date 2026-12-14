import { describe, expect, it } from "vitest";
import { meshIsConvex } from "@/lib/meshConvexity";
import { trianglesWithoutFlaps } from "@/lib/meshSimplify";
import { removeLooseSplinters } from "@/lib/meshSplinters";
import { touchPlanesToCylinders } from "@/lib/meshSurfaceTouch";
import { dot, type CylinderSurface, type PlaneSurface, type V3 } from "@/lib/meshSurfaceFit";

function makeBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const vertices: [number, number, number][] = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces: [number, number, number][] = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
  ];
  return { vertices, faces };
}

describe("audit gp2-13: mesh tools edge cases", () => {
  it("meshConvexity rejects flat coplanar sheets with signed-zero normal jitter and 2-plane double-sided wedges", () => {
    // 4 coplanar triangles with tiny Z jitter producing +/-1e-9 in nx, ny
    const sheet = [
      0, 0, 0, 10, 0, 1e-10, 0, 10, 0,
      10, 0, 0, 10, 10, -1e-10, 0, 10, 0,
      0, 0, 0, -10, 0, -1e-10, 0, -10, 0,
      -10, 0, 0, -10, -10, 1e-10, 0, -10, 0,
    ];
    expect(meshIsConvex(sheet)).toBe(false);

    // Double-sided 2-plane V-wedge (4 triangles, only 2 geometric planes)
    const wedge = [
      // Plane 1 front & back
      0, 0, 0, 10, 0, 0, 0, 10, 0,
      0, 0, 0, 0, 10, 0, 10, 0, 0,
      // Plane 2 front & back
      0, 0, 0, 0, 0, 10, 10, 0, 0,
      0, 0, 0, 10, 0, 0, 0, 0, 10,
    ];
    expect(meshIsConvex(wedge)).toBe(false);
  });

  it("meshSurfaceTouch orthogonalizes tangent plane normal against cylinder axis", () => {
    const tilt = 8e-4;
    const ny = Math.sqrt(1 - tilt * tilt);
    const plane: PlaneSurface = { kind: "plane", normal: [0, ny, tilt], offset: 10 };
    const cyl: CylinderSurface = { kind: "cylinder", origin: [0, 0, 50], axis: [0, 0, 1], radius: 10 };
    const regions = [
      { id: 0, surface: plane, triangles: [0] },
      { id: 1, surface: cyl, triangles: [1] },
    ];
    const regionOfTriangle = [0, 1];
    const neighbors = [1, 1, 1, 0, 0, 0];
    const corners: V3[] = [[0, 10, 0], [1, 10, 0], [0, 10, 1]];
    touchPlanesToCylinders(regions, regionOfTriangle, neighbors, () => 0, () => corners, 0.2);
    const updated = regions[0].surface as PlaneSurface;
    expect(Math.abs(dot(updated.normal, cyl.axis))).toBeLessThan(1e-12);
    expect(updated.offset).toBeCloseTo(10, 9);
  });

  it("meshSimplify trianglesWithoutFlaps drops welded-degenerate triangles", () => {
    const kept = trianglesWithoutFlaps([
      0, 1, 2,
      3, 3, 4,
      5, 6, 5,
      7, 8, 8,
    ]);
    expect(kept).toEqual([0]);
  });

  it("meshSplinters does not treat all-degenerate welded pieces as closed bodies", () => {
    const box = makeBox(0, 0, 0, 20, 20, 20);
    const base = box.vertices.length;
    const vertices: [number, number, number][] = [
      ...box.vertices,
      [50, 0, 0], [50.0001, 0, 0], [50, 0.0001, 0],
    ];
    const faces: [number, number, number][] = [
      ...box.faces,
      [base, base + 1, base + 2],
    ];
    const cleaned = removeLooseSplinters({ name: "test", vertices, faces });
    expect(cleaned.mesh.faces.length).toBe(12);
    expect(cleaned.removed).toBe(1);
  });
});
