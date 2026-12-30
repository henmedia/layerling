import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { eggLoop, eggPlan, eggWholeOutline, type EggFields } from "@/lib/eggPlan";
import { eggBodySolid } from "@/lib/eggSolid";
import { initEggCrackKernel, meshFacts, selectEggCrackCases } from "./helpers/cadEggCrackHarness";

/*
 * The egg with a jagged crack in the real kernel, as a groove round it: each body against its display mesh.
 * The broken two-shell cases live in cadEggCrackBroken.e2e.ts so CI runs them in parallel.
 */

describe("the cracked egg as an exact body", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await initEggCrackKernel();
  });

  it.each(selectEggCrackCases(["as it comes", "three high teeth", "high beside a string hole, thick wall", "low over the widest base", "wide groove, thin wall", "tiny", "wide"]))("cracked: %s", { timeout: 120000 }, (_label, extra) => {
    const fields: EggFields = { eggWidth: 45, eggHeight: 60, ...extra, eggParts: "crack" };
    const plan = eggPlan(fields);
    const solid = eggBodySolid(cad, fields);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getSubShapes(solid, "solid")).toHaveLength(1);
    const mesh = meshFacts(fields);
    expect(mesh.open).toBe(0);
    expect(mesh.volume / cad.getVolume(solid)).toBeGreaterThan(0.985);
    expect(mesh.volume / cad.getVolume(solid)).toBeLessThan(1.002);
    // The groove takes a little away, and only from the outside: the box is the whole egg's.
    const whole = profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(eggWholeOutline(plan))], height: plan.eggHeight });
    const groove = cad.getVolume(whole) - cad.getVolume(solid);
    expect(groove).toBeGreaterThan(0);
    expect(groove).toBeLessThan(0.25 * cad.getVolume(whole));
    expect(mesh.box.min.y).toBeCloseTo(0, 4);
    expect(mesh.box.max.y).toBeCloseTo(plan.eggHeight, 3);
    // Two faces for every tooth on each side of the groove, all of them flat.
    const flat = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "plane").length;
    const level = (plan.baseRadius > plan.holeRadius + 1e-9 ? 1 : 0);
    expect(flat).toBe(4 * plan.crack!.teeth + level);
  });
});
