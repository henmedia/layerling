import { describe, expect, it } from "vitest";
import { cad, meshVolume, share, verifyEggPoleStepRoundtrip } from "./helpers/poleFacesStepHarness";
import { eggHalvesSolid } from "@/lib/eggSolid";
import type { EggParts } from "@/lib/eggPlan";
import { repairedPoleFacesBrep } from "@/lib/stepPoleFaces";

// Split from audit-gp34-66-pole-faces-step.e2e.ts so CI runs egg closures and slipped halves in parallel.

describe("round faces with poles in a STEP file: joining egg parts (audit gp34-66)", () => {
  it.each(["click", "screw", "hinge"] as EggParts[])(
    "egg, %s: comes back whole",
    { timeout: 240000 },
    async (eggParts) => {
      await verifyEggPoleStepRoundtrip(eggParts);
    },
  );

  it.each([60, 90, 120])("slipped egg halves %s x 60 as the edge tool keeps them come back whole", { timeout: 240000 }, (eggWidth) => {
    const halves = eggHalvesSolid(cad, { eggParts: "slip", eggWidth, eggHeight: 60, eggWidest: 0.42 });
    const back = cad.importStep(cad.exportStep(cad.fromBREP(repairedPoleFacesBrep(cad, halves)!)));
    expect(cad.isValid(back)).toBe(true);
    expect(cad.getSubShapes(back, "solid").length).toBe(2);
    expect(share(back, meshVolume(halves))).toBeLessThan(0.002);
  });
});
