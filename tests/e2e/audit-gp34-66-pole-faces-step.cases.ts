import { describe, it } from "vitest";
import type { EggParts } from "@/lib/eggPlan";
import { verifyEggPoleStepRoundtrip } from "./helpers/poleFacesStepHarness";

// A round face that runs into a pole came back from a STEP file broken: split across
// audit-gp34-66-pole-faces-step*.e2e.ts so CI runs them in parallel.

describe("round faces with poles in a STEP file: basic egg parts (audit gp34-66)", () => {
  it.each(["whole", "crack", "broken", "slip"] as EggParts[])(
    "egg, %s: comes back whole",
    { timeout: 240000 },
    async (eggParts) => {
      await verifyEggPoleStepRoundtrip(eggParts);
    },
  );
});
