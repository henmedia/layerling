import { describe, expect, it } from "vitest";
import { cad, stepSourceForShape, exact, stepBody, metricsMatch, verifyCut, checkEdges } from "./exactBodyChecks";
import type { WorkplaneShape } from "@/types/layerling";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { shellSolid } from "@/lib/cadShell";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { SKADIS_HOOK_STYLES, SKADIS_PARTS, skadisArmReach, skadisDepthForPlate, type SkadisHookStyle } from "@/lib/skadisGeometry";

function hook(style: SkadisHookStyle = "standard", overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.id === "skadis")!;
  const base = makeShapeFromAsset(asset);
  const reach = skadisArmReach({ skadisHookStyle: style, skadisArm: overrides.skadisArm });
  return { ...base, skadisHookStyle: style, depth: skadisDepthForPlate(4, 0.2, reach), hole: false, ...overrides };
}

describe("Wall hook as a CAD body", () => {
  it.each(SKADIS_HOOK_STYLES)("matches the %s holder", (style) => {
    const mark = cad.checkpoint();
    try {
      exact(hook(style));
    } finally {
      cad.releaseSince(mark);
    }
  });
  it("places wide and mirrored multi-column hooks", () => {
    exact(hook("standard", { width: 92, height: 83, rotation: 30, mirrorX: true, elevation: 3 }));
    exact(hook("j", { skadisTip: 0, skadisFillet: 0 }));
    exact(hook("fork", { skadisArm: 30, skadisForkGap: 11 }));
  });
  it("does not export an accessory as an ordinary hook", () => {
    // The box and the cup have an exact body in STEP files alone (skadisHolderExact.e2e.ts): null here, as the edge tools ask.
    // The slot back, the slot peg and the snap peg have exact bodies of their own (skadisRailExact.e2e.ts, skadisRailPegExact.e2e.ts, skadisSnapCad2955.e2e.ts).
    for (const skadisPart of SKADIS_PARTS.filter((id) => id !== "hook" && id !== "rail" && id !== "railPeg" && id !== "snapPeg"))
      expect(cadModifierEnclosureForShape(hook("standard", { skadisPart }))).toBeNull();
    expect(cadModifierEnclosureForShape(hook("standard", { skadisRound: 0.5 }))).toBeNull();
  });
  it("takes the hook through STEP", async () => {
    const shape = hook();
    expect(stepSourceForShape(shape)).toBe("enclosure");
    metricsMatch(await stepBody([shape]), shape, true);
  });
  it("removes the hook as a STEP hole", () => verifyCut(hook()));
  it("can fillet, chamfer and grow an outward edge", () => checkEdges(exact(hook())));
  it("hollows the standard hook", () => {
    const solid = exact(hook());
    const hollow = shellSolid(cad, solid, 0.4, "top");
    expect(cadHasSolidBody(cad, hollow)).toBe(true);
    expect(cad.getVolume(hollow)).toBeLessThan(cad.getVolume(solid));
  });
});
