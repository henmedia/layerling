import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";

import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { eggLoop, eggPlan, eggWholeOutline, type EggFields } from "@/lib/eggPlan";
import { eggHalvesSolid } from "@/lib/eggSolid";

// An egg wider than twice the height of its lower part went into a STEP file and came back broken: its lower half open,
// with less than half of its volume.
/** The volume of the body's mesh: the kernel's own figure is a little off for ellipses read back, wide or not. */
function meshVolume(cad: OcctKernel, body: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(body, { linearDeflection: 0.02, angularDeflection: 0.1 });
  let six = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    six += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return six / 6;
}

describe("a wide egg in a STEP file (audit gp34-66)", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  it.each(["whole", "slip", "click", "screw"] as const)("%s: comes back whole", (eggParts) => {
    for (const [eggWidth, eggHeight] of [[45, 60], [50.6, 60], [57, 60], [90, 60]]) {
      const fields: EggFields = { eggParts, eggWidth, eggHeight, eggWidest: 0.42 };
      const plan = eggPlan(fields);
      const solid = plan.joint ? eggHalvesSolid(cad, fields) : profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(eggWholeOutline(plan))], height: 1 });
      const back = cad.importStep(cad.exportStep(solid));
      const what = `${eggWidth} x ${eggHeight}`;
      expect(cad.isValid(back), what).toBe(true);
      expect(Math.abs(meshVolume(cad, back) / meshVolume(cad, solid) - 1), what).toBeLessThan(0.001);
      expect(cad.getSubShapes(back, "solid").length, what).toBe(plan.joint ? 2 : 1);
    }
  });
});
