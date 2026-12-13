import { describe, expect, it } from "vitest";
import { meshIsConvex } from "@/lib/meshConvexity";
import { closeSmallMeshHoles } from "@/lib/meshHoleFill";
import { meshOffsetPositions } from "@/lib/meshOffset";
import { simplifyTrianglePositions } from "@/lib/meshSimplify";
import type { MeshData } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit 13: mesh guards (holeFill, convexity, simplify, offset)", () => {
  it("meshHoleCaps leaves non-finite rims open and does not let NaN poison maxRim", () => {
    // A closed box with one large non-flat opening (exceeding maxRimShare = 0.05) plus a NaN rim.
    const mesh: MeshData = {
      name: "nan-open",
      vertices: [
        // Non-flat open quad (rim length ~40, diagonal ~17.3, maxRim at 0.05 is ~0.87)
        [0, 0, 0], [10, 0, 0], [10, 10, 5], [0, 10, 0],
        // Extruded base so the 4 edges above form an open non-flat rim
        [0, 0, -10], [10, 0, -10], [10, 10, -10], [0, 10, -10],
        // Isolated triangle with a NaN corner forming a second open rim
        [Number.NaN, 0, 0], [1, 0, 0], [0, 1, 0],
      ],
      faces: [
        [4, 6, 5], [4, 7, 6],
        [4, 5, 1], [4, 1, 0],
        [5, 6, 2], [5, 2, 1],
        [6, 7, 3], [6, 3, 2],
        [7, 4, 0], [7, 0, 3],
        [8, 9, 10],
      ],
    };
    const result = closeSmallMeshHoles(mesh, 0.05);
    expect(result.closed).toBe(0);
    expect(result.open).toBe(2);
    expect(result.mesh.faces).toHaveLength(mesh.faces.length);
  });

  it("meshIsConvex returns false for all-degenerate, coplanar 2D, and NaN meshes", () => {
    // 4 degenerate triangles
    const degenerate = [
      0, 0, 0, 0, 0, 0, 1, 0, 0,
      0, 0, 0, 1, 0, 0, 1, 0, 0,
      0, 0, 0, 2, 0, 0, 2, 0, 0,
      0, 0, 0, 3, 0, 0, 3, 0, 0,
    ];
    expect(meshIsConvex(degenerate)).toBe(false);

    // 4 coplanar triangles in z = 0
    const coplanar = [
      0, 0, 0, 10, 0, 0, 5, 5, 0,
      10, 0, 0, 10, 10, 0, 5, 5, 0,
      10, 10, 0, 0, 10, 0, 5, 5, 0,
      0, 10, 0, 0, 0, 0, 5, 5, 0,
    ];
    expect(meshIsConvex(coplanar)).toBe(false);

    // Regular tetrahedron with one NaN coordinate
    const nanTet = [
      0, 0, 0, 10, 0, 0, 0, 10, 0,
      0, 0, 0, 0, 10, 0, 0, 0, 10,
      0, 0, 0, 0, 0, 10, 10, 0, 0,
      10, 0, 0, 0, 0, 10, Number.NaN, 10, 0,
    ];
    expect(meshIsConvex(nanTet)).toBe(false);

    // Valid tetrahedron stays convex
    const validTet = [
      0, 0, 0, 10, 0, 0, 0, 10, 0,
      0, 0, 0, 0, 10, 0, 0, 0, 10,
      0, 0, 0, 0, 0, 10, 10, 0, 0,
      10, 0, 0, 0, 0, 10, 0, 10, 0,
    ];
    expect(meshIsConvex(validTet)).toBe(true);
  });

  it("simplifyTrianglePositions returns input unchanged when targetTriangles is NaN or Infinity", async () => {
    // 12-triangle unit cube
    const box = [
      0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0,
      0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1,
      0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1,
      0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1,
      0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0,
      1, 0, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1,
    ];
    const resNaN = await simplifyTrianglePositions(box, Number.NaN);
    expect(resNaN.triangleCount).toBe(12);
    expect(resNaN.positions).toEqual(box);
    const resInf = await simplifyTrianglePositions(box, Number.POSITIVE_INFINITY);
    expect(resInf.triangleCount).toBe(12);
  });

  it("meshOffsetPositions rejects Infinity distance without calling the kernel", async () => {
    const shape = {
      id: "tet",
      name: "Tet",
      kind: "mesh",
      color: "#4d96ff",
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      size: [10, 10, 10],
      importedMesh: {
        sourceSize: [10, 10, 10],
        positions: [
          0, 0, 0, 10, 0, 0, 0, 10, 0,
          0, 0, 0, 0, 10, 0, 0, 0, 10,
          0, 0, 0, 0, 0, 10, 10, 0, 0,
          10, 0, 0, 0, 0, 10, 0, 10, 0,
        ],
      },
    } as unknown as WorkplaneShape;
    const result = await meshOffsetPositions(shape, Number.POSITIVE_INFINITY, false);
    expect(result).toEqual({ failed: true });
  });
});
