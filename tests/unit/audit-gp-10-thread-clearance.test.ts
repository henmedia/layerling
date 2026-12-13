import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { manifoldFromMeshData } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { threadBuildPlan, threadNaturalFootprint } from "@/lib/threadGeometry";
import type { WorkplaneShape } from "@/types/layerling";

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  const loaded = await manifoldModule();
  loaded.setup();
  rememberManifoldRuntime(loaded);
  kernel = loaded;
});

describe("Audit 10: thread boltClearance at minimum diameter", () => {
  it("keeps major > minor, positive natural width, and watertight mesh when boltClearance == diameter", () => {
    for (const role of ["rod", "screw"] as const) {
      const shape = {
        id: `thread-${role}`,
        name: role,
        kind: "thread",
        color: "#888888",
        x: 0,
        z: 0,
        elevation: 0,
        size: 1,
        width: 1,
        depth: 1,
        height: 8,
        rotation: 0,
        threadRole: role,
        threadDiameter: 1,
        threadPitch: 0.25,
        threadBoltClearance: 1,
      } as WorkplaneShape;

      const plan = threadBuildPlan(shape);
      expect(plan.major).toBeGreaterThan(plan.minor);
      expect(plan.scaleX).toBeLessThan(100);
      expect(plan.scaleZ).toBeLessThan(100);

      const footprint = threadNaturalFootprint(plan.settings);
      expect(footprint.width).toBeGreaterThan(0);
      expect(footprint.depth).toBeGreaterThan(0);

      const mesh = meshForShape(shape);
      const solid = manifoldFromMeshData(kernel, mesh);
      expect(String(solid.status())).toBe("NoError");
      expect(solid.volume()).toBeGreaterThan(0);
      solid.delete();
    }
  });
});
