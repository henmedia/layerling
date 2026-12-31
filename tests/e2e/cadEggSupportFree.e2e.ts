import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { createEggGeometry } from "@/lib/eggGeometry";
import { EGG_HINGE_REACH } from "@/lib/eggHinge";
import { eggPlan, type EggFields } from "@/lib/eggPlan";
import { eggHalvesSolid } from "@/lib/eggSolid";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

const cases: Array<[string, EggFields]> = [
  ["screwed", { eggParts: "screw", eggWidth: 45, eggHeight: 60 }],
  ["screwed, thick wall, wide gap", { eggParts: "screw", eggWidth: 60, eggHeight: 85, eggWall: 4, eggGap: 0.4, eggBase: 0.4 }],
  ["slipped", { eggParts: "slip", eggWidth: 45, eggHeight: 60, eggGap: 0.1 }],
  ["slipped, wide and flat", { eggParts: "slip", eggWidth: 70, eggHeight: 50, eggWall: 3 }],
  ["clicking, widest high, string hole", { eggParts: "click", eggWidth: 45, eggHeight: 62, eggWidest: 0.55, eggHole: 4, eggBead: 0.15 }],
  ["clicking, wide gap", { eggParts: "click", eggWidth: 70, eggHeight: 93, eggGap: 0.5, eggWall: 6 }],
  ["on a hinge", { eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggBead: 0.15 }],
  ["on a hinge, smallest", { eggParts: "hinge", eggWidth: 20, eggHeight: 30, eggBead: 0.15 }],
  ["broken", { eggParts: "broken", eggWidth: 45, eggHeight: 60 }],
  ["open wall, screwed, pointed ceiling", { eggParts: "screw", eggWidth: 45, eggHeight: 60, eggOpenWall: true, eggOpenWallCell: 12 }],
  ["open wall on a hinge, round inside", { eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggBead: 0.15, eggPointedCeiling: false, eggOpenWall: true, eggOpenWallCell: 12 }],
];

describe("eggs whose ceiling prints without supports, as exact bodies", () => {
  let cad: OcctKernel;
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  function meshVolume(fields: EggFields) {
    const geometry = createEggGeometry(fields);
    const position = geometry.getAttribute("position");
    const mesh = new runtime.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(position.array),
      triVerts: geometry.index ? new Uint32Array(geometry.index.array) : Uint32Array.from({ length: position.count }, (_, index) => index),
    });
    mesh.merge();
    const solid = runtime.Manifold.ofMesh(mesh);
    expect(solid.status()).toBe("NoError");
    const volume = solid.volume();
    solid.delete();
    geometry.dispose();
    return volume;
  }

  it.each(cases)("%s: two valid solids, as large as the mesh, that close without touching each other's inside", { timeout: 180_000 }, (_label, asked) => {
    const fields: EggFields = { ...asked, eggV2: true };
    const plan = eggPlan(fields);
    expect(plan.supportFree).toBe(true);
    const solids = cad.getSubShapes(eggHalvesSolid(cad, fields), "solid") as ShapeHandle[];
    expect(solids).toHaveLength(2);
    for (const solid of solids) expect(cad.isValid(solid)).toBe(true);
    const exact = solids.reduce((sum, solid) => sum + cad.getVolume(solid), 0);
    const mesh = meshVolume(fields);
    expect(Math.abs(exact - mesh) / mesh).toBeLessThan(0.005);

    const boxes = solids.map((solid) => cad.getBoundingBox(solid));
    const [lower, upper] = boxes[0].xmin < boxes[1].xmin ? solids : [solids[1], solids[0]];
    expect(Math.min(...boxes.map((box) => box.xmin))).toBeCloseTo(-plan.frame.width / 2, 2);
    // The hinge ends as far out on both; without one the box is filled to its other edge as well.
    if (!plan.hinge) expect(Math.max(...boxes.map((box) => box.xmax))).toBeCloseTo(plan.frame.width / 2, 2);
    else expect(plan.upperX + plan.radius + EGG_HINGE_REACH).toBeCloseTo(plan.frame.width / 2, 2);
    if (plan.crack) return;
    // Back in the closed egg's place, the lower half turned over.
    const closedLower = cad.transform(lower, [1, 0, 0, -plan.lowerX, 0, -1, 0, plan.lowerFoot, 0, 0, -1, 0]);
    const closedUpper = cad.transform(upper, [1, 0, 0, -plan.upperX, 0, 1, 0, plan.upperFoot, 0, 0, 1, 0]);
    expect(Math.abs(cad.getVolume(cad.common(closedLower, closedUpper)))).toBeLessThan(0.05);
  });
});
