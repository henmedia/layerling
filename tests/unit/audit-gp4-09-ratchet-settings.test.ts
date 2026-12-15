import { describe, expect, it } from "vitest";
import { specialFieldsForShape } from "@/components/workplane/WorkspaceSettingsModal";
import { gearCenterHoleLimits } from "@/lib/gearGeometry";

describe("audit gp4-09: WorkspaceSettingsModal ratchet default fields", () => {
  const dimensions = { width: 40, depth: 40, height: 10 };

  it("passes ratchetToothDepth to gearCenterHoleLimits for the centre-hole maximum", () => {
    const deep = specialFieldsForShape("gear", dimensions, { gearType: "ratchet", teeth: 12, ratchetToothDepth: 0.95 });
    const shallow = specialFieldsForShape("gear", dimensions, { gearType: "ratchet", teeth: 12, ratchetToothDepth: 0.15 });
    const deepHole = deep.find((field) => field.key === "centerHoleSize");
    const shallowHole = shallow.find((field) => field.key === "centerHoleSize");
    expect(deepHole?.type).toBe("number");
    expect(shallowHole?.type).toBe("number");
    if (deepHole?.type !== "number" || shallowHole?.type !== "number") return;

    const expectedDeep = gearCenterHoleLimits(40, 40, 2.5, { teeth: 12, gearProfile: "involute", gearType: "ratchet", ratchetToothDepth: 0.95 });
    const expectedShallow = gearCenterHoleLimits(40, 40, 2.5, { teeth: 12, gearProfile: "involute", gearType: "ratchet", ratchetToothDepth: 0.15 });
    expect(deepHole.max).toBeCloseTo(expectedDeep.max, 6);
    expect(shallowHole.max).toBeCloseTo(expectedShallow.max, 6);
    expect(deepHole.max).toBeLessThan(shallowHole.max);
  });

  it("hides profile and tooth-size fields that do nothing on a ratchet wheel", () => {
    for (const gearProfile of ["involute", "round", "simple"] as const) {
      const fields = specialFieldsForShape("gear", dimensions, { gearType: "ratchet", gearProfile });
      const keys = fields.map((field) => field.key);
      expect(keys).toEqual(["gearType", "teeth", "centerHoleSize", "ratchetToothDepth", "ratchetDirection"]);
    }
  });

  it("keeps profile and tooth fields for non-ratchet gears", () => {
    const involuteSpur = specialFieldsForShape("gear", dimensions, { gearType: "spur", gearProfile: "involute" }).map((field) => field.key);
    expect(involuteSpur).toEqual(["gearType", "gearProfile", "teeth", "gearPressureAngle", "gearBacklash", "centerHoleSize"]);

    const simpleSpur = specialFieldsForShape("gear", dimensions, { gearType: "spur", gearProfile: "simple" }).map((field) => field.key);
    expect(simpleSpur).toEqual(["gearType", "gearProfile", "teeth", "toothSize", "toothWidth", "centerHoleSize"]);
  });
});
