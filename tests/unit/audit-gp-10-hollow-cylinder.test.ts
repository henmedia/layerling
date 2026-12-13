import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { manifoldFromMeshData } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { createBooleanHollowCylinderGeometry } from "@/lib/roundBodyGeometry";
import type { WorkplaneShape } from "@/types/layerling";

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  const loaded = await manifoldModule();
  loaded.setup();
  rememberManifoldRuntime(loaded);
  kernel = loaded;
});

function tubeShape(kind: "ring" | "tube", width: number, depth: number, height: number, bevel = 4): WorkplaneShape {
  return {
    id: `test-${kind}`,
    name: kind,
    kind,
    color: "#888888",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    bevel,
    rotation: 0,
  } as WorkplaneShape;
}

describe("Audit 10: hollow cylinder (ring/tube) at small sizes", () => {
  it("stays watertight with positive volume down to 0.1 mm width/depth", () => {
    for (const kind of ["ring", "tube"] as const) {
      for (const [width, depth] of [[0.1, 0.1], [0.2, 0.2], [0.1, 10], [10, 0.1], [0.35, 0.35]]) {
        const mesh = meshForShape(tubeShape(kind, width, depth, 2, 4));
        const solid = manifoldFromMeshData(kernel, mesh);
        const status = String(solid.status());
        const volume = solid.volume();
        solid.delete();
        expect(status, `${kind} ${width}x${depth}`).toBe("NoError");
        expect(volume, `${kind} ${width}x${depth}`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps exact CAD profile inner loop strictly inside outer loop at 0.1 mm", () => {
    const profile = cadModifierProfileForShape(tubeShape("tube", 0.1, 0.1, 2, 4));
    expect(profile).not.toBeNull();
    expect(profile!.loops.length).toBe(2);
    const outerRadius = Math.hypot(profile!.loops[0].x, profile!.loops[0].z);
    const innerRadius = Math.hypot(profile!.loops[1].x, profile!.loops[1].z);
    expect(innerRadius).toBeLessThan(outerRadius);
  });

  it("preserves identical geometry for normal sizes (>= 0.4 mm)", () => {
    const geom = createBooleanHollowCylinderGeometry(20, 10, 20, 4, 24);
    geom.computeBoundingBox();
    expect(geom.boundingBox!.min.x).toBeCloseTo(-10, 5);
    expect(geom.boundingBox!.max.x).toBeCloseTo(10, 5);
    expect(geom.boundingBox!.max.y).toBeCloseTo(10, 5);
    geom.dispose();
  });
});
