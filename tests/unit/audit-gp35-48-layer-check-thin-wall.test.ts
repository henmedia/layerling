import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayers, checkLayersOfSolid, type LayerCheckOptions } from "@/lib/layerCheck";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

async function checkZUp(build: (runtime: any, keep: <T extends { delete?: () => void }>(v: T) => T) => any, options: Partial<LayerCheckOptions> = {}) {
  const runtime = await getManifoldRuntime();
  const created: Array<{ delete?: () => void }> = [];
  const keep = <T extends { delete?: () => void }>(v: T): T => { created.push(v); return v; };
  try {
    const body = keep(build(runtime, keep).rotate([-90, 0, 0]));
    return checkLayersOfSolid(runtime, body, options, [{ id: "part", name: "Part", box: { min: [-1000, -1000, -1000], max: [1000, 1000, 1000] } }]);
  } finally {
    for (const item of created) item.delete?.();
  }
}

describe("Audit gp35-48: thin-wall decision uses old mean while reporting accurate thickness", () => {
  it("keeps thin-wall hints on short thin walls (2.9x and 3.1x length/thickness) and shows accurate 0.6 mm thickness", async () => {
    for (const length of [1.74, 1.86]) {
      const res = await checkZUp(
        (runtime, keep) => keep(runtime.Manifold.cube([length, 0.6, 5], false)),
        { layerHeight: 0.2, nozzle: 0.4 },
      );
      const thin = res.findings.find((f) => f.kind === "thinWall");
      expect(thin, `0.6 x ${length} block should still report a thin wall`).toBeDefined();
      expect(Math.abs(thin!.value! - 0.6)).toBeLessThan(0.01);
    }
  });

  it("keeps the thin-wall hint on the tips of the default 20 x 20 crescent", async () => {
    const crescent = canonicalizeShape({
      id: "crescent-1",
      name: "Crescent",
      kind: "crescent",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 20,
      depth: 20,
      size: 20,
      height: 10,
      locked: false,
      hidden: false,
    } as WorkplaneShape);
    const res = await checkLayers([crescent], { layerHeight: 0.2, nozzle: 0.4 });
    const thin = res.findings.find((f) => f.kind === "thinWall");
    expect(thin).toBeDefined();
    expect(thin!.value!).toBeGreaterThan(0.2);
    expect(thin!.value!).toBeLessThan(0.8);
  });
});
