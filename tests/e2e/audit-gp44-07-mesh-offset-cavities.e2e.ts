import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshOffsetPositions } from "@/lib/meshOffset";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp44-07: meshOffset preserves internal cavities when dropping Minkowski crumbs", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const base = {
    id: "src", name: "Mesh", kind: "box", color: "#888888",
    x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0,
  } as WorkplaneShape;

  function toMeshShape(solid: InstanceType<typeof runtime.Manifold>): WorkplaneShape {
    return splitShapeFromWorldPositions(base, manifoldMeshToPositions(solid.getMesh()), "mesh", "Mesh")!;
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

  it("keeps the inner cavity of a thin hollow sphere shell (outer 10, inner 8.85, grow d=0.5) instead of filling it solid", async () => {
    const outer = runtime.Manifold.sphere(10, 32);
    const inner = runtime.Manifold.sphere(8.85, 32);
    const shell = outer.subtract(inner);
    const shape = toMeshShape(shell);
    [outer, inner, shell].forEach((solid) => solid.delete());

    const grown = await meshOffsetPositions(shape, 0.5, false, runtime);
    expect("positions" in grown).toBe(true);
    if (!("positions" in grown)) return;

    const body = manifoldFromMeshData(runtime, meshForShape(shape));
    const result = weld(grown.positions);
    const shells = result.decompose();
    try {
      expect(result.status()).toBe("NoError");
      // Expected grown hollow sphere: outer R≈10.5 (~4,840 mm3), inner cavity R≈8.35 (~-2,430 mm3), net ~2,410 mm3.
      // Before fix, withoutTinyCrumbs called Manifold.compose(kept) and filled the entire cavity solid (~4,837 mm3, 1 shell).
      expect(shells).toHaveLength(2);
      expect(shells.some((s) => s.volume() < -2_000)).toBe(true);
      expect(result.volume()).toBeGreaterThan(2_000);
      expect(result.volume()).toBeLessThan(2_800);

      // Clearance to exterior AND interior cavity must still reach 0.5 - 0.01 mm.
      const { min, max } = result.boundingBox();
      const pad = 2;
      const rawBox = runtime.Manifold.cube([max[0] - min[0] + pad * 2, max[1] - min[1] + pad * 2, max[2] - min[2] + pad * 2], false);
      const box = rawBox.translate([min[0] - pad, min[1] - pad, min[2] - pad]);
      const outside = box.subtract(result);
      const gap = body.minGap(outside, 1);
      [rawBox, box, outside].forEach((s) => s.delete());
      expect(gap).toBeGreaterThanOrEqual(0.5 - 0.01);
    } finally {
      [body, result, ...shells].forEach((s) => s.delete());
    }
  }, 60_000);
});
