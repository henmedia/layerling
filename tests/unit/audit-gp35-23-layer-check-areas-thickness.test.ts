import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayersOfSolid, type LayerCheckOptions } from "@/lib/layerCheck";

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

describe("Audit gp35-23: layer check overhang area, cross-section area, and short thin wall thickness", () => {
  it("reports the full horizontal step area of a 50° sloping overhang within 5% of 400 mm²", async () => {
    // Wedge on a column: horizontal overhang projection is 20 x 20 = 400 mm² at 50° from vertical.
    const angle = 50;
    const lean = 20;
    const height = lean / Math.tan((angle * Math.PI) / 180);
    const res = await checkZUp((runtime, keep) => {
      const profile = keep(runtime.CrossSection.ofPolygons([[[0, 0], [10, 0], [10 + lean, height], [0, height]]]));
      return keep(keep(profile.extrude(20)).rotate([90, 0, 0]));
    }, { layerHeight: 0.2 });

    const overhang = res.findings.find((f) => f.kind === "overhang");
    expect(overhang).toBeDefined();
    expect(overhang!.areaMm2).toBeGreaterThan(400 * 0.95);
    expect(overhang!.areaMm2).toBeLessThan(400 * 1.05);

    // Two separate 50° sloped cones sharing one base (single solid, two islands per upper layer):
    // island matching must compare against placeArea, not overhangStepArea, so the two cones stay separate findings.
    const twoCones = await checkZUp((runtime, keep) => {
      const base = keep(runtime.Manifold.cube([50, 20, 1], false));
      const c1 = keep(keep(runtime.Manifold.cylinder(8, 2, 2 + 8 * Math.tan((50 * Math.PI) / 180), 32, false)).translate([10, 10, 1]));
      const c2 = keep(keep(runtime.Manifold.cylinder(8, 2, 2 + 8 * Math.tan((50 * Math.PI) / 180), 32, false)).translate([40, 10, 1]));
      return keep(runtime.Manifold.union([base, c1, c2]));
    }, { layerHeight: 0.2 });
    const coneOverhangs = twoCones.findings.filter((f) => f.kind === "overhang");
    expect(coneOverhangs).toHaveLength(2);
  });

  it("reports peak cross-section area for small islands and thin walls independent of layer height", async () => {
    for (const layerHeight of [0.1, 0.2, 0.3]) {
      const pin = await checkZUp((runtime, keep) => keep(runtime.Manifold.cube([1.2, 1.2, 10], false)), { layerHeight });
      const island = pin.findings.find((f) => f.kind === "smallIsland");
      expect(island).toBeDefined();
      expect(island!.areaMm2).toBeCloseTo(1.44, 3);

      const wall = await checkZUp((runtime, keep) => keep(runtime.Manifold.cube([20, 0.5, 10], false)), { layerHeight });
      const thin = wall.findings.find((f) => f.kind === "thinWall");
      expect(thin).toBeDefined();
      expect(thin!.areaMm2).toBeCloseTo(10, 3);
    }
  });

  it("reports accurate thickness for short thin walls and keeps closed rings accurate", async () => {
    for (const [length, thickness] of [[3, 0.7], [5, 0.75], [20, 0.5]] as const) {
      const res = await checkZUp((runtime, keep) => keep(runtime.Manifold.cube([length, thickness, 5], false)), { layerHeight: 0.2, nozzle: 0.4 });
      const thin = res.findings.find((f) => f.kind === "thinWall");
      expect(thin, `wall ${length} x ${thickness}`).toBeDefined();
      expect(Math.abs(thin!.value! - thickness)).toBeLessThan(0.01);
    }

    // Closed thin ring (2 polygons: outer + hole) uses 2 * area / perimeter.
    const ringRes = await checkZUp((runtime, keep) => {
      const outer = keep(runtime.Manifold.cylinder(5, 6.5, 6.5, 64, false));
      const inner = keep(keep(runtime.Manifold.cylinder(7, 6.0, 6.0, 64, false)).translate([0, 0, -1]));
      return keep(outer.subtract(inner));
    }, { layerHeight: 0.2, nozzle: 0.4 });
    const ringThin = ringRes.findings.find((f) => f.kind === "thinWall");
    expect(ringThin).toBeDefined();
    expect(Math.abs(ringThin!.value! - 0.5)).toBeLessThan(0.01);
  });
});
