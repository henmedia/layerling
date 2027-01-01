import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayersOfSolid, type LayerCheckOptions } from "@/lib/layerCheck";

type Solid = InstanceType<ManifoldToplevel["Manifold"]>;
let kernel: ManifoldToplevel;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  kernel = await getManifoldRuntime() as unknown as ManifoldToplevel;
});

const tan = (degrees: number) => Math.tan((degrees * Math.PI) / 180);
/** Built z up; the check takes the scene's frame. Only the overhangs, with the level and the angle of each. */
const overhangs = (solid: Solid, options: Partial<LayerCheckOptions> = {}) => checkLayersOfSolid(kernel, solid.rotate([-90, 0, 0]) as never, options)
  .findings.filter(({ kind }) => kind === "overhang" || kind === "unsupported").map(({ level, value }) => ({ level, angle: value! }));
/** A block 10 mm deep whose one side leans out at `degrees` from the vertical, 6 mm high and `wide`. */
const leaning = (degrees: number, wide: number) => {
  const { CrossSection, Manifold } = kernel;
  return Manifold.extrude(CrossSection.ofPolygons([[[0, 0], [10, 0], [10 + 6 * tan(degrees), 6], [0, 6]]]), wide).rotate([90, 0, 0]).translate([0, wide, 0]);
};
/** A block with a chamfer all round its foot, `degrees` from the vertical. */
const chamfered = (degrees: number) => {
  const inset = 2 * tan(degrees);
  const { Manifold } = kernel;
  return Manifold.hull([Manifold.cube([20, 20, 8], true).translate([0, 0, 6]), Manifold.cube([20 - 2 * inset, 20 - 2 * inset, 10], true).translate([0, 0, 5])]);
};

describe("Audit gp55-21: the layer check right at its overhang limits", () => {
  it.each([[46, 10], [46, 5], [47, 3], [50, 1.5], [55, 1.5]])("finds a slope of %d degrees %d mm wide", (degrees, wide) => {
    for (const layerHeight of [0.1, 0.2, 0.3]) {
      const found = overhangs(leaning(degrees, wide), { layerHeight });
      expect(found, `layers of ${layerHeight}`).toHaveLength(1);
      expect(found[0].level).toBe("hint");
      expect(found[0].angle).toBeCloseTo(degrees, 1);
    }
  });

  it("calls a slope a problem from 60 degrees on, as the window says", () => {
    for (const [degrees, level] of [[59, "hint"], [60, "problem"], [61, "problem"]] as const) expect(overhangs(leaning(degrees, 10)).map((found) => found.level), `${degrees} degrees`).toEqual([level]);
  });

  it("makes no line of every second layer of a twisted bar, whose facets lean past the limit by turns", () => {
    const { CrossSection, Manifold } = kernel;
    const bar = Manifold.extrude(CrossSection.square([12, 12], true), 12, 60, 130);
    expect(overhangs(bar, { layerHeight: 0.1 }).length).toBeLessThan(10);
  });

  it("leaves slopes of 45 degrees alone, their corners too, beside a steeper one as well", () => {
    const { Manifold } = kernel;
    for (const layerHeight of [0.1, 0.2, 0.3]) {
      expect(overhangs(chamfered(45), { layerHeight })).toEqual([]);
      expect(overhangs(Manifold.cylinder(6, 4, 10, 64), { layerHeight })).toEqual([]);
      const beside = checkLayersOfSolid(kernel, Manifold.union([chamfered(45), leaning(46, 10).translate([15, 0, 0])]).rotate([-90, 0, 0]) as never, { layerHeight }).findings;
      expect(beside.map(({ kind, level }) => `${kind} ${level}`)).toEqual(["overhang hint"]);
      // The line lies on the slope, not on the chamfered block beside it.
      expect(beside[0].box.min[0]).toBeGreaterThan(20);
    }
  });

  it("finds the slope also in parts that lie in each other's boxes, each held against itself", () => {
    const { Manifold } = kernel;
    const frame = Manifold.cube([60, 60, 6]).subtract(Manifold.cube([50, 50, 20], false).translate([5, 5, -5])).translate([-20, -25, 0]);
    const found = overhangs(Manifold.union([frame, leaning(46, 10)]));
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("hint");
    expect(found[0].angle).toBeCloseTo(46, 1);
  });
});
