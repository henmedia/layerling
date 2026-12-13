import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL, normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, paintBaseMesh, paintedBodyMesh, paintLassoStroke, paintMeshWithStrokes, paintSideLasso, paintStrokeAt } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 40, point 22: paintMeshWithStrokes keeps the box, face normals and neighbours of the mesh from stroke to
 * stroke until a cut makes a new mesh. Laying several strokes in one go must give what laying them one at a time gives (each
 * call measures afresh), cuts in between included. Compared against the code before the change on 6eb074677: identical
 * colours, faces and corners for box, cylinder, sphere and torus, with and without the kernel.
 */

let kernel: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;
function body(kind: string): WorkplaneShape {
  const made = makeShapeFromAsset({ ...asset(kind), name: kind }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return { ...made, id: `ag40-${kind}`, width: 20, depth: 20, height: 20, size: 20, color: "#4dabf7" } as WorkplaneShape;
}
const fill = (patch: Partial<PaintStroke>) => normalizePaintStroke({ mode: "fill", color: "#e03131", size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], ...patch })!;

function strokesFor(shape: WorkplaneShape): PaintStroke[] {
  const lasso = paintSideLasso("front", [[-4, 4], [4, 4], [4, 12], [-4, 12]]);
  return [
    fill({ color: "#e03131" }),
    fill({ color: "#1971c2", point: [0, 0, 0], normal: [0, -1, 0] }),
    paintStrokeAt(shape, { x: 0, y: 20, z: 3 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "circle", diameter: 6, color: "#2f9e44" })!,
    fill({ color: "#9c36b5", point: [10, 10, 0], normal: [1, 0, 0] }),
    paintLassoStroke(shape, lasso.view, lasso.outline, { ...DEFAULT_PAINT_TOOL, color: "#f08c00" })!,
    fill({ color: "#e03131", point: [0, 0, 0], normal: [0, -1, 0] }),
  ];
}

describe("paint keeps the mesh's measures between strokes (round 40, point 22)", () => {
  for (const kind of ["box", "cylinder"]) {
    for (const withKernel of [true, false]) {
      it(`${kind}: all strokes at once equal one at a time (kernel ${withKernel})`, () => {
        const shape = body(kind);
        const strokes = strokesFor(shape);
        expect(strokes.every(Boolean)).toBe(true);
        const runtime = withKernel ? kernel : null;
        const together = paintMeshWithStrokes(runtime, paintBaseMesh(shape), strokes, [20, 20, 20]);
        let step = paintMeshWithStrokes(runtime, paintBaseMesh(shape), strokes.slice(0, 1), [20, 20, 20]);
        for (const stroke of strokes.slice(1)) {
          step = paintMeshWithStrokes(runtime, { name: kind, vertices: step.vertices, faces: step.faces }, [stroke], [20, 20, 20], step.colors);
        }
        expect(new Set(together.colors.filter(Boolean)).size).toBeGreaterThanOrEqual(3);
        expect(together.colors).toEqual(step.colors);
        expect(together.faces).toEqual(step.faces);
        expect(together.vertices).toEqual(step.vertices);
      });
    }
  }

  it("lays a painted body again the same after its kept meshes are forgotten (the editor closing)", () => {
    const shape = body("box");
    const painted = { ...shape, paint: strokesFor(shape) };
    const first = paintedBodyMesh(painted)!;
    clearPaintedMeshCache();
    const again = paintedBodyMesh(painted)!;
    expect(again).not.toBe(first);
    expect(again.colors).toEqual(first.colors);
    expect(again.faces).toEqual(first.faces);
  });
});
