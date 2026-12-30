import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggPlan, type EggFields, type EggParts } from "@/lib/eggPlan";
import { eggHalvesSolid } from "@/lib/eggSolid";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

function meshVolume(runtime: ManifoldToplevel, fields: EggFields) {
  const geom = createEggGeometry(fields);
  const pos = geom.getAttribute("position");
  const idx = geom.index;
  const vertProperties = new Float32Array(pos.array);
  const triVerts = idx ? new Uint32Array(idx.array) : Uint32Array.from({ length: pos.count }, (_, i) => i);
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
  mesh.merge();
  const solid = runtime.Manifold.ofMesh(mesh);
  const volume = solid.volume();
  solid.delete();
  geom.dispose();
  return volume;
}

describe("egg open Voronoi wall as an exact OCCT CAD body", () => {
  let cad: OcctKernel;
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  const cases: Array<[string, EggFields]> = [
    ["hinge default (round hollow)", { eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggPointedCeiling: false, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true }],
    ["hinge with base, hole and pointed ceiling", { eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggBase: 0.4, eggHole: 4, eggPointedCeiling: true, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true }],
    ["screw default", { eggParts: "screw", eggWidth: 45, eggHeight: 60, eggPointedCeiling: false, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true }],
    ["slip default", { eggParts: "slip", eggWidth: 45, eggHeight: 60, eggPointedCeiling: false, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true }],
    ["click default", { eggParts: "click", eggWidth: 45, eggHeight: 60, eggPointedCeiling: false, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true }],
    ["broken default", { eggParts: "broken", eggWidth: 45, eggHeight: 60, eggPointedCeiling: false, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true }],
  ];

  it.each(cases)("%s: builds two valid solids within 0.5%% of mesh volume", { timeout: 120_000 }, (_label, fields) => {
    const compound = eggHalvesSolid(cad, fields);
    const solids = cad.getSubShapes(compound, "solid");
    expect(solids).toHaveLength(2);
    for (const solid of solids) {
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeGreaterThan(0);
    }
    const cadVol = solids.reduce((sum, s) => sum + cad.getVolume(s), 0);
    const mVol = meshVolume(runtime, fields);
    expect(Math.abs(cadVol - mVol) / mVol).toBeLessThan(0.005);
    const closedVol = meshVolume(runtime, { ...fields, eggOpenWall: false });
    expect(cadVol).toBeLessThan(closedVol * 0.88);
    expect(eggPlan(fields).openWall).not.toBeNull();
  });

  it("refuses exact build above EGG_OPEN_WALL_EXACT_MAX_CELLS instead of writing a closed egg", () => {
    const dense: EggFields = { eggParts: "slip", eggWidth: 100, eggHeight: 150, eggPointedCeiling: false, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2 };
    expect(() => eggHalvesSolid(cad, dense)).toThrow(/too many cells/i);
  });
});
