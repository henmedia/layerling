import { describe, expect, it } from "vitest";
import {
  bentTubeNaturalDimensions,
  bentTubeParameterPatch,
  bentTubeSettings,
} from "@/lib/bentTubeGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { bentTubeBellPlanFromSettings } from "@/lib/tubeBell";
import type { WorkplaneShape } from "@/types/layerling";

const BENT_ASSET = toolbarShapeAssets.find((a) => a.kind === "bentTube")!;

describe("GP48-01: bentTubeParameterPatch clears bellEnd when turned off", () => {
  it("clears bellEnd, bellDepth, bellClearance and restores non-bell bounds and start anchor", () => {
    const plain = makeShapeFromAsset(BENT_ASSET, { x: 10, z: -5, elevation: 0 }, {});
    const withBellPatch = bentTubeParameterPatch(plain, {
      bellEnd: "start",
      bellDepth: 10,
      bellClearance: 0.2,
    });
    const withBell: WorkplaneShape = { ...plain, ...withBellPatch };
    expect(withBell.bellEnd).toBe("start");
    expect(bentTubeBellPlanFromSettings(bentTubeSettings(withBell)).active).toBe(true);

    // ShapeInspector turns bellEnd off by passing undefined fields:
    const offPatch = bentTubeParameterPatch(withBell, {
      bellEnd: undefined,
      bellDepth: undefined,
      bellClearance: undefined,
    });
    const afterOff: WorkplaneShape = { ...withBell, ...offPatch };

    expect(offPatch).toHaveProperty("bellEnd", undefined);
    expect(offPatch).toHaveProperty("bellDepth", undefined);
    expect(offPatch).toHaveProperty("bellClearance", undefined);
    expect(afterOff.bellEnd).toBeUndefined();
    expect(afterOff.bellDepth).toBeUndefined();
    expect(afterOff.bellClearance).toBeUndefined();
    expect(bentTubeBellPlanFromSettings(bentTubeSettings(afterOff)).active).toBe(false);

    const plainNatural = bentTubeNaturalDimensions(plain);
    expect(afterOff.width).toBeCloseTo(plainNatural.width, 3);
    expect(afterOff.depth).toBeCloseTo(plainNatural.depth, 3);
    expect(afterOff.height).toBeCloseTo(plainNatural.height, 3);
    expect(afterOff.x).toBeCloseTo(plain.x, 3);
    expect(afterOff.z).toBeCloseTo(plain.z, 3);
  });

  it("also clears bell fields when bellEnd is passed as 'none'", () => {
    const plain = makeShapeFromAsset(BENT_ASSET, { x: 0, z: 0, elevation: 0 }, {});
    const withBell: WorkplaneShape = {
      ...plain,
      ...bentTubeParameterPatch(plain, { bellEnd: "both", bellDepth: 8, bellClearance: 0.25 }),
    };
    const offPatch = bentTubeParameterPatch(withBell, { bellEnd: "none" });
    const afterOff: WorkplaneShape = { ...withBell, ...offPatch };

    expect(afterOff.bellEnd).toBeUndefined();
    expect(afterOff.bellDepth).toBeUndefined();
    expect(afterOff.bellClearance).toBeUndefined();
    expect(bentTubeBellPlanFromSettings(bentTubeSettings(afterOff)).active).toBe(false);
  });

  it("keeps stored bell fields paused when switching to an ineligible profile (square) and back", () => {
    const plain = makeShapeFromAsset(BENT_ASSET, { x: 0, z: 0, elevation: 0 }, {});
    const withBell: WorkplaneShape = {
      ...plain,
      ...bentTubeParameterPatch(plain, { bellEnd: "start", bellDepth: 10, bellClearance: 0.2 }),
    };
    const asSquare: WorkplaneShape = {
      ...withBell,
      ...bentTubeParameterPatch(withBell, { bentTubeProfile: "square" }),
    };
    expect(asSquare.bellEnd).toBe("start");
    expect(bentTubeBellPlanFromSettings(bentTubeSettings(asSquare)).active).toBe(false);

    const backToRound: WorkplaneShape = {
      ...asSquare,
      ...bentTubeParameterPatch(asSquare, { bentTubeProfile: "round" }),
    };
    expect(backToRound.bellEnd).toBe("start");
    expect(bentTubeBellPlanFromSettings(bentTubeSettings(backToRound)).active).toBe(true);
  });
});
