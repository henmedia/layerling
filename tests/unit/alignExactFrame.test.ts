import { describe, expect, it } from "vitest";
import { alignedShapesForSelection } from "@/lib/alignMiddleOnSide";
import { alignBounds } from "@/lib/alignSize";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Issue #3147: a plate aligned to a hollowed frame of its own size stood 0.000002 mm off it, because the frame was measured on
 * its mesh, whose corners have some seven digits. The frame of the exact body is measured now.
 */

const WIDTH = 101.2;
const DEPTH = 61;

/** A hollowed body as the editor keeps it: the exact body, its frame, and a mesh with rounded corners. */
function hollowed(fields: Partial<WorkplaneShape> = {}, off = 0): WorkplaneShape {
  const [x, z] = [Math.fround(WIDTH / 2), DEPTH / 2];
  const corners = [[-x + 3e-6 + off, 0, -z], [x + off, 0, -z], [x + off, 0, z - 1e-6], [-x + 3e-6 + off, 0, z - 1e-6]];
  const positions = [...corners, ...corners.map(([a, , c]) => [a, 1, c])].flat();
  const indices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4];
  return {
    id: "hollow", name: "Hollow", kind: "mesh", color: "#d41721", x: 101.09998731613162, z: 92.50000197740441, elevation: 1, rotation: 0,
    size: WIDTH, width: WIDTH, depth: DEPTH, height: 1,
    importedMesh: { positions: indices.flatMap((index) => positions.slice(index * 3, index * 3 + 3)), baseWidth: WIDTH, baseDepth: DEPTH, baseHeight: 1, triangleCount: 12, sourceFormat: "json" },
    cadBrep: "brep", cadBrepFrame: { x: 120, z: 42, elevation: 0, width: WIDTH, depth: DEPTH, height: 1 },
    ...fields,
  } as unknown as WorkplaneShape;
}

const plate: WorkplaneShape = { id: "plate", name: "Plate", kind: "box", color: "#d41721", x: 146, z: 142, elevation: 0, rotation: 0, size: WIDTH, width: WIDTH, depth: DEPTH, height: 1 } as WorkplaneShape;

describe("aligning to an exact body", () => {
  it.each(["min", "center", "max"] as const)("lays a plate exactly under a hollowed frame (%s)", (target) => {
    const frame = hollowed();
    let shapes = [plate, frame];
    for (const axis of ["x", "z"] as const) shapes = alignedShapesForSelection(shapes, ["plate", "hollow"], shapes, "hollow", axis, target).nextShapes;
    expect(Math.abs(shapes[0].x - frame.x)).toBeLessThan(1e-12);
    expect(Math.abs(shapes[0].z - frame.z)).toBeLessThan(1e-12);
  });

  it("measures a quarter turn by its frame, and keeps the mesh where it is not the frame", () => {
    const turned = hollowed({ rotation: 90 });
    expect(alignBounds(turned).maxX).toBe(turned.x + DEPTH / 2);
    expect(alignBounds(turned).maxZ).toBe(turned.z + WIDTH / 2);
    const other = hollowed({}, 0.02);
    expect(alignBounds(other).maxX).toBeGreaterThan(other.x + WIDTH / 2 + 0.01);
    const plainMesh = hollowed({ cadBrep: undefined, cadBrepFrame: undefined });
    expect(alignBounds(plainMesh).minX).toBeGreaterThan(plainMesh.x - WIDTH / 2 + 1e-6);
  });
});
