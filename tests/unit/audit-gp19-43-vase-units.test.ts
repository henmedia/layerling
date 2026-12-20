import { describe, expect, it } from "vitest";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import {
  displayToMillimeters,
  formatMeasurementNumber,
  millimetersToDisplay,
  parseLengthInput,
} from "@/lib/measurementUnits";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const INCH_DECIMAL: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy" | "inchFormat"> = {
  units: "Imperial",
  scale: "1:1 (inches)",
  accuracy: 3,
  inchFormat: "decimal",
};

describe("Audit gp19-43: vase pattern length properties use workspace units", () => {
  it("converts all vasePattern.* and vasePatternMore.zoneFade mm fields", () => {
    const lengthIds = [
      "vasePattern.reliefDepth",
      "vasePattern.ribDepth",
      "vasePattern.waveAmplitude",
      "vasePattern.stripeDepth",
      "vasePattern.voronoiDepth",
      "vasePattern.voronoiCell",
      "vasePattern.voronoiGap",
      "vasePatternMore.zoneFade",
    ];
    for (const id of lengthIds) {
      expect(propertyUsesLengthUnit(id), `${id} should use length units`).toBe(true);
    }
    // Non-length pattern fields must stay unitless.
    for (const nonLength of [
      "vasePattern.patternCount",
      "vasePattern.patternTwist",
      "vasePattern.ribCount",
      "vasePattern.stripeCount",
      "vasePattern.stripeTurn",
      "vasePattern.leafSize",
      "vasePattern.leafOverlap",
      "vasePattern.zoneFrom",
      "vasePattern.zoneTo",
      "vasePatternMore.patternAspect",
      "vasePatternMore.grooveWidth",
      "vasePatternMore.voronoiSeed",
      "vasePatternMore.lowpolySeed",
    ]) {
      expect(propertyUsesLengthUnit(nonLength), `${nonLength} must not use length units`).toBe(false);
    }
  });

  it("round-trips typical mm values through decimal inches", () => {
    for (const mm of [1.6, 6, 12, 25.4]) {
      const shown = formatMeasurementNumber(millimetersToDisplay(mm, INCH_DECIMAL), INCH_DECIMAL.accuracy);
      const parsed = parseLengthInput(shown, INCH_DECIMAL);
      expect(parsed).not.toBeNull();
      expect(Math.abs(displayToMillimeters(parsed!, INCH_DECIMAL) - mm)).toBeLessThan(0.015);
    }
  });
});
