import { describe, expect, it } from "vitest";
import { mcpProfileBarTypeChange } from "@/lib/mcpShapeSettings";
import { profileBarClearancePatch, profileBarInsertPatch, type ProfileBarSection } from "@/lib/profileBar";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const asset = toolbarShapeAssets.find((entry) => entry.id === "profileBar")!;

function makeInsert(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, undefined, { ...profileBarInsertPatch(20, 0.2), profileBarClearance: 0.2 }),
    id: "insert-1",
    ...fields,
  } as WorkplaneShape);
}

describe("Audit gp38-01: slot insert clearance patch idempotency and simultaneous MCP web/size updates", () => {
  it("keeps height, width, web and flange unchanged when profileBarClearancePatch receives the same clearance", () => {
    const lowHeight: ProfileBarSection = {
      profileBarType: "insert",
      width: 10.6,
      height: 1.4,
      profileBarWeb: 5.8,
      profileBarFlange: 1.2,
      profileBarClearance: 0.2,
    };
    const same = profileBarClearancePatch(lowHeight, 0.2);
    expect(same).toEqual({ profileBarClearance: 0.2 });
    expect({ ...lowHeight, ...same }.height).toBe(1.4);

    const oversizedWeb: ProfileBarSection = {
      profileBarType: "insert",
      width: 10.6,
      height: 3.2,
      profileBarWeb: 50,
      profileBarFlange: 1.2,
      profileBarClearance: 0.2,
    };
    expect(profileBarClearancePatch(oversizedWeb, 0.2)).toEqual({ profileBarClearance: 0.2 });

    // A real change still resizes the solid insert as before.
    expect(profileBarClearancePatch(makeInsert(), 0.3)).toMatchObject({
      profileBarClearance: 0.3,
      width: 10.4,
      height: 3.3,
      profileBarWeb: 5.6,
    });
  });

  it("does not clamp a new clearance against the old narrow neck when MCP updates profileBarWeb or size together", () => {
    const narrow = makeInsert({ profileBarWeb: 0.5, profileBarClearance: 0.2 });
    const growPatch: Partial<WorkplaneShape> = {
      width: 19,
      height: 7.7,
      profileBarWeb: 9,
      profileBarFlange: 3.2,
      profileBarClearance: 0.5,
    };
    const grown = { ...narrow, ...growPatch, ...mcpProfileBarTypeChange(narrow, growPatch) };
    expect(grown).toMatchObject(growPatch);

    // Explicit narrow neck width + larger clearance keeps both as requested.
    const narrowExplicit: Partial<WorkplaneShape> = { profileBarWeb: 0.5, profileBarClearance: 0.5 };
    const updated = { ...makeInsert(), ...narrowExplicit, ...mcpProfileBarTypeChange(makeInsert(), narrowExplicit) };
    expect(updated.profileBarWeb).toBe(0.5);
    expect(updated.profileBarClearance).toBe(0.5);

    // Without an explicit profileBarWeb, clearance still clamps to protect MIN_PROFILE_BAR_WALL.
    const clamped = mcpProfileBarTypeChange(makeInsert({ profileBarWeb: 1 }), { profileBarClearance: 2 });
    expect(clamped).toMatchObject({ profileBarClearance: 0.5, profileBarWeb: 0.4 });

    // Switching to hole with a new clearance leaves solid box dimensions untouched.
    const asHole = mcpProfileBarTypeChange(narrow, { hole: true, profileBarClearance: 0.7 });
    expect(asHole).toMatchObject({ hole: true, profileBarClearance: 0.7 });
    expect(asHole.width).toBeUndefined();
    expect(asHole.height).toBeUndefined();
  });
});
