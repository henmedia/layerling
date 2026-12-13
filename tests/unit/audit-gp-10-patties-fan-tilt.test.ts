import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { manifoldFromMeshData } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  const loaded = await manifoldModule();
  loaded.setup();
  rememberManifoldRuntime(loaded);
  kernel = loaded;
});

describe("Audit 10: patties stretched fan with tilted stencil openings", () => {
  it("keeps tilted holes inside the outline and produces a watertight manifold mesh", () => {
    const shape = {
      id: "patties-fan-tilt",
      name: "Patties",
      kind: "patties",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      size: 90,
      width: 90,
      depth: 30,
      height: 10,
      rotation: 0,
      patties: {
        outline: "fan",
        mode: "stencil",
        tilt: 60,
        fanSide: 90,
      },
    } as WorkplaneShape;

    const mesh = meshForShape(shape);
    const solid = manifoldFromMeshData(kernel, mesh);
    expect(String(solid.status())).toBe("NoError");
    expect(solid.volume()).toBeGreaterThan(0);
    solid.delete();
  });
});
