import { describe, expect, it } from "vitest";
import { specialFieldsForShape } from "@/components/workplane/WorkspaceSettingsModal";
import { PULLEY_BELTS, TOOTHED_PULLEY_GROOVES } from "@/lib/pulleyBelts";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { PulleyGroove } from "@/types/layerling";

// The settings window took the groove from the app's defaults, so the fields stayed GT2's whatever was chosen there.
const fields = (pulleyGroove?: PulleyGroove) => specialFieldsForShape("pulley", { width: 15.22, depth: 15.22, height: 15 }, { pulleyGroove });
const keys = (pulleyGroove?: PulleyGroove) => fields(pulleyGroove).map((field) => field.key);

describe("a pulley's starting values in the settings window", () => {
  it.each(TOOTHED_PULLEY_GROOVES)("%s: teeth from its own smallest number on", (groove) => {
    const teeth = fields(groove).find((field) => field.key === "teeth");
    expect(teeth).toMatchObject({ min: PULLEY_BELTS[groove].minTeeth, defaultValue: Math.max(20, PULLEY_BELTS[groove].minTeeth) });
  });

  it("shows a V-groove's and a rope groove's own measures", () => {
    expect(keys("v")).toEqual(expect.arrayContaining(["pulleyDiameter", "pulleyGrooveAngle", "pulleyGrooveDepth", "pulleyGrooveWidth"]));
    expect(keys("round")).toEqual(expect.arrayContaining(["pulleyDiameter", "pulleyRopeDiameter"]));
    for (const groove of ["v", "round"] as const) expect(keys(groove)).not.toContain("teeth");
    expect(keys()).toEqual(keys("gt2"));
  });

  it("names the app's own groove under the choice, not the chosen one", () => {
    for (const groove of [undefined, "htd8", "v"] as const) expect(fields(groove)[0]).toMatchObject({ key: "pulleyGroove", defaultValue: "gt2" });
  });

  it("starts every measure where a new pulley with that groove starts", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "pulley")!;
    for (const pulleyGroove of ["gt2", ...TOOTHED_PULLEY_GROOVES, "v", "round"] as PulleyGroove[]) {
      const made = makeShapeFromAsset(asset, undefined, { pulleyGroove }) as unknown as Record<string, number>;
      for (const field of fields(pulleyGroove)) {
        if (field.type === "number") expect(field.defaultValue, `${pulleyGroove} ${field.key}`).toBeCloseTo(made[field.key], 6);
      }
    }
  });
});
