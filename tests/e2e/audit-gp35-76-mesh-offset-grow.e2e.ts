import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshOffsetPositions } from "@/lib/meshOffset";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-76: meshOffsetPositions grow reaches requested clearance within 0.01 mm", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const base = {
    id: "src",
    name: "Mesh",
    kind: "box",
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
  } as WorkplaneShape;

  function toMeshShape(solid: InstanceType<typeof runtime.Manifold>): WorkplaneShape {
    const shape = splitShapeFromWorldPositions(base, manifoldMeshToPositions(solid.getMesh()), "mesh", "Mesh");
    if (!shape) throw new Error("failed to build mesh shape");
    return shape;
  }

  function weld(positions: number[]) {
    const mesh = new runtime.Mesh({
      numProp: 3,
      vertProperties: Float32Array.from(positions),
      triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, index) => index),
    });
    mesh.merge();
    return runtime.Manifold.ofMesh(mesh);
  }

  function measureClearance(shape: WorkplaneShape, positions: number[], distance: number) {
    const body = manifoldFromMeshData(runtime, meshForShape(shape));
    const grown = weld(positions);
    const { min, max } = grown.boundingBox();
    const pad = Math.max(distance * 2, 2);
    const rawBox = runtime.Manifold.cube(
      [max[0] - min[0] + pad * 2, max[1] - min[1] + pad * 2, max[2] - min[2] + pad * 2],
      false,
    );
    const box = rawBox.translate([min[0] - pad, min[1] - pad, min[2] - pad]);
    const outside = box.subtract(grown);
    const gap = body.minGap(outside, distance * 2);
    [body, grown, rawBox, box, outside].forEach((solid) => solid.delete());
    return gap;
  }

  it("reaches full clearance when growing a thin hollow sphere shell (outer 10, inner 8.85, d=0.5)", async () => {
    const outer = runtime.Manifold.sphere(10, 32);
    const inner = runtime.Manifold.sphere(8.85, 32);
    const shell = outer.subtract(inner);
    const shape = toMeshShape(shell);
    [outer, inner, shell].forEach((solid) => solid.delete());

    const grown = await meshOffsetPositions(shape, 0.5, false, runtime);
    expect("positions" in grown).toBe(true);
    if (!("positions" in grown)) return;
    // Before: minkowskiSum left microscopic interior crumbs, dropping clearance to 0.3658 mm.
    expect(measureClearance(shape, grown.positions, 0.5)).toBeGreaterThanOrEqual(0.5 - 0.01);
  }, 60_000);

  it("reaches full clearance when growing a refined tilted cylinder and a dense sphere where minkowskiSum dents", async () => {
    const cyl = runtime.Manifold.cylinder(15.18, 11.07, 11.07, 13, true).refine(2).rotate([115.6, 51.3, 146.9]);
    const cylShape = toMeshShape(cyl);
    cyl.delete();
    const grownCyl = await meshOffsetPositions(cylShape, 0.505, false, runtime);
    expect("positions" in grownCyl).toBe(true);
    if ("positions" in grownCyl) {
      expect(measureClearance(cylShape, grownCyl.positions, 0.505)).toBeGreaterThanOrEqual(0.505 - 0.01);
    }

    const dense = runtime.Manifold.sphere(10, 74);
    const denseShape = toMeshShape(dense);
    dense.delete();
    const grownDense = await meshOffsetPositions(denseShape, 0.3, false, runtime);
    expect("positions" in grownDense).toBe(true);
    if ("positions" in grownDense) {
      // Before: minkowskiSum dented to 0.2801 mm instead of 0.30 mm.
      expect(measureClearance(denseShape, grownDense.positions, 0.3)).toBeGreaterThanOrEqual(0.3 - 0.01);
    }
  }, 60_000);
});
