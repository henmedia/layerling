import { describe, expect, it } from "vitest";
import { findDrawingHoles } from "@/lib/drawingExport";
import { isClosedOrientedMesh, projectDrawingMeshes, type DrawingMesh } from "@/lib/drawingProjection";

/**
 * Open pyramid bowl facing the viewer (+z) with no back lid.
 * Every face normal has nz > 0, and signed volume relative to vertex 0 is strictly negative (-2000 / 6),
 * so an unguarded negative-volume flip would invert every triangle and hide all edges in triangle view.
 */
function openFrontFacingDish(): DrawingMesh {
  return {
    vertices: [
      [10, 0, 0],
      [0, 10, 0],
      [-10, 0, 0],
      [0, -10, 0],
      [0, 0, -5],
    ],
    faces: [
      [0, 1, 4],
      [1, 2, 4],
      [2, 3, 4],
      [3, 0, 4],
    ],
  };
}

/**
 * Open cylindrical bore sleeve (no top or bottom caps) with inward-facing wall normals.
 * Relative to vertex 0 on the rim, every wall triangle contributes negative signed volume,
 * so an unguarded negative-volume flip would negate the wall normals and turn the bore into an external post.
 */
function openInwardBoreSleeve(radius = 5, height = 10, segments = 32): DrawingMesh {
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i * 2 * Math.PI) / segments;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    vertices.push([x, y, 0], [x, y, height]);
  }
  for (let i = 0; i < segments; i += 1) {
    const next = (i + 1) % segments;
    const b0 = i * 2;
    const t0 = i * 2 + 1;
    const b1 = next * 2;
    const t1 = next * 2 + 1;
    faces.push([b0, t0, t1], [b0, t1, b1]);
  }
  return { vertices, faces };
}

describe("Audit gp35-48: reversed-winding flip leaves open meshes untouched (d6755e70ae)", () => {
  it("keeps front-facing triangles visible for an open dish with negative signed volume in projectDrawingMeshes", () => {
    const dish = openFrontFacingDish();
    const ids = Int32Array.from(dish.vertices.keys());
    expect(isClosedOrientedMesh(dish.faces, ids)).toBe(false);

    const projected = projectDrawingMeshes([dish], [0, 0, 0], false, true);
    expect(projected.lines.length).toBe(8);
    expect(projected.lines.filter((l) => !l.hidden).length).toBe(8);
  });

  it("keeps inward bore normals on an open cylindrical sleeve with negative signed volume in findDrawingHoles", () => {
    const sleeve = openInwardBoreSleeve(5, 10, 32);
    const ids = Int32Array.from(sleeve.vertices.keys());
    expect(isClosedOrientedMesh(sleeve.faces, ids)).toBe(false);

    const holes = findDrawingHoles([sleeve], [0, 0, 0], [0, 0, 0]);
    expect(holes).toHaveLength(1);
    expect(holes[0].diameter).toBeCloseTo(10, 3);
  });
});
