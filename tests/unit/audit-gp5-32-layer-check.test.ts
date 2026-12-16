import { beforeAll, describe, expect, it } from "vitest";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ManifoldToplevel } from "manifold-3d";
import { checkLayersOfSolid, type LayerCheckOwner } from "@/lib/layerCheck";

describe("Audit gp5-32: layerCheck all-floating multi-part", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    const mod = await import(pathToFileURL(join(process.cwd(), "node_modules/manifold-3d/manifold.js")).href);
    const wasm = await mod.default({ locateFile: () => join(process.cwd(), "node_modules/manifold-3d/manifold.wasm") });
    wasm.setup();
    runtime = wasm;
  });

  it("T4: reports floatsAbove for every floating part when nothing stands on the plate", () => {
    // Scene frame: x right, y up, z forward. Two 12x8x12 boxes floating at y = 5..13.
    const boxA = runtime.Manifold.cube([12, 8, 12], true).translate([-30, 9, 0]);
    const boxB = runtime.Manifold.cube([12, 8, 12], true).translate([30, 9, 0]);
    const solid = runtime.Manifold.union([boxA, boxB]);
    boxA.delete();
    boxB.delete();
    const owners: LayerCheckOwner[] = [
      { id: "float-a", name: "Box A", box: { min: [-36, 5, -6], max: [-24, 13, 6] } },
      { id: "float-b", name: "Box B", box: { min: [24, 5, -6], max: [36, 13, 6] } },
    ];
    try {
      const result = checkLayersOfSolid(runtime, solid, { layerHeight: 0.4 }, owners);
      const floatingFindings = result.findings.filter((f) => f.kind === "floatsAbove");
      const reportedIds = new Set(floatingFindings.flatMap((f) => f.partIds));
      expect(reportedIds.has("float-a")).toBe(true);
      expect(reportedIds.has("float-b")).toBe(true);
    } finally {
      solid.delete();
    }
  });
});
