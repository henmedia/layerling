import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggOpenWallPlan } from "@/lib/eggOpenWall";
import {
  EGG_RELIEF,
  eggArcPoint,
  eggCeilingNote,
  eggPlan,
  eggUpperHollow,
  type EggFields,
} from "@/lib/eggPlan";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

describe("audit gp48-35: new egg upper hollow clamp and open-wall piercing check", () => {
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  function manifoldOf(fields: EggFields) {
    const geometry = createEggGeometry(fields);
    const pos = geometry.getAttribute("position");
    const mesh = new runtime.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(pos.array),
      triVerts: geometry.index
        ? new Uint32Array(geometry.index.array)
        : Uint32Array.from({ length: pos.count }, (_, index) => index),
    });
    mesh.merge();
    geometry.dispose();
    const solid = runtime.Manifold.ofMesh(mesh);
    expect(solid.status()).toBe("NoError");
    return solid;
  }

  it("never slopes the upper hollow downward below the socket ceiling when thick wall and string hole meet below it", () => {
    for (const eggParts of ["screw", "slip"] as const) {
      for (const eggPointedCeiling of [true, false]) {
        const fields: EggFields = {
          eggParts,
          eggWidth: 40,
          eggHeight: 40,
          eggWall: 10,
          eggWidest: 0.5,
          eggHole: 15,
          eggNeck: 20,
          eggPointedCeiling,
          eggV2: true,
        };
        const plan = eggPlan(fields);
        const radius = plan.joint!.kind === "screw" ? plan.joint!.outer + EGG_RELIEF : plan.joint!.outer;
        const hollow = eggUpperHollow(plan, radius);
        let at = hollow.start;
        for (const piece of hollow.pieces) {
          const to = piece.kind === "line" ? piece : eggArcPoint(piece, piece.end);
          expect(to.z).toBeGreaterThanOrEqual(at.z - 1e-6);
          at = to;
        }
        if (eggPointedCeiling) expect(eggCeilingNote(plan)).toBe("low");
        const solid = manifoldOf(fields);
        const parts = solid.decompose();
        expect(parts).toHaveLength(2);
        parts.forEach((part) => part.delete());
        solid.delete();
      }
    }
  });

  it("drops open-wall cells that pinch shut inside solid plastic on new eggs so every kept cell pierces through", { timeout: 60_000 }, () => {
    const cases: Array<[string, EggFields]> = [
      [
        "thick wall, small cells",
        { eggParts: "screw", eggWidth: 45, eggHeight: 60, eggWall: 8, eggOpenWall: true, eggOpenWallCell: 6, eggOpenWallWeb: 1.2, eggPointedCeiling: true, eggV2: true },
      ],
      [
        "wide flat egg with steep ceiling",
        { eggParts: "slip", eggWidth: 70, eggHeight: 50, eggWall: 2, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggPointedCeiling: true, eggV2: true },
      ],
      [
        "default open-wall egg keeps all cells",
        { eggParts: "screw", eggWidth: 45, eggHeight: 60, eggWall: 2, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggPointedCeiling: true, eggV2: true },
      ],
    ];
    for (const [label, fields] of cases) {
      const plan = eggPlan(fields);
      const openWall = eggOpenWallPlan(plan);
      expect(openWall.status, label).toBe("ok");
      const solid = manifoldOf(fields);
      const comps = solid.decompose();
      expect(comps, label).toHaveLength(2);
      const [lower, upper] = comps[0].boundingBox().min[0] < comps[1].boundingBox().min[0] ? [comps[0], comps[1]] : [comps[1], comps[0]];
      // Each through-cell increases the shell's genus by 1; blind pockets would leave genus < cell count.
      expect(lower.genus(), `${label} lower`).toBe(openWall.lower.length);
      expect(upper.genus(), `${label} upper`).toBe(openWall.upper.length);
      comps.forEach((c) => c.delete());
      solid.delete();
    }
    // Pre-eggV2 eggs keep their exact cell set untouched.
    const oldPlan = eggOpenWallPlan(eggPlan({ eggParts: "slip", eggWidth: 70, eggHeight: 50, eggWall: 2, eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggPointedCeiling: true }));
    expect(oldPlan.lower.length).toBe(42);
    expect(oldPlan.upper.length).toBe(34);
  });
});
