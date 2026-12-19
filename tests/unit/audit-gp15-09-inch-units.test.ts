import { describe, expect, it } from "vitest";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import {
  displayToMillimeters,
  formatFractionalInches,
  formatMeasurementNumber,
  millimetersToDisplay,
  parseLengthInput,
} from "@/lib/measurementUnits";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const INCH_FRACTIONAL: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy" | "inchFormat"> = {
  units: "Imperial",
  scale: "1:1 (inches)",
  accuracy: 2,
  inchFormat: "fraction",
};

const INCH_DECIMAL: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy" | "inchFormat"> = {
  units: "Imperial",
  scale: "1:1 (inches)",
  accuracy: 3,
  inchFormat: "decimal",
};

const MM_WORKSPACE: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> = {
  units: "Metric (Default)",
  scale: "1:1 (millimeters)",
  accuracy: 2,
};

describe("Audit gp15-09: inch mode length properties and round-trip", () => {
  it("treats all entryStairs millimetre fields as length properties, not the riser count", () => {
    const lengthIds = [
      "stairsRise",
      "stairsWidth",
      "stairsTread",
      "stairsLanding",
      "stairsPlank",
      "stairsStringer",
      "stairsRailHeight",
      "stairsRailThickness",
    ];
    for (const id of lengthIds) {
      expect(propertyUsesLengthUnit(id), `${id} should use length units`).toBe(true);
    }
    expect(propertyUsesLengthUnit("stairsRisers")).toBe(false);
  });

  it("treats vase relief, lamp, wall-mount and docked-saucer magnet fields as length properties", () => {
    const lengthIds = [
      "vase.reliefDepth",
      "vaseLamp.lampBaseHeight",
      "vaseLamp.lampDisc",
      "vaseLamp.lampDiscHeight",
      "vaseLamp.lampHole",
      "vaseLamp.lampRing",
      "vaseLamp.lampSpokeWidth",
      "vaseLamp.lampWallScrew",
      "vaseLamp.lampBulbDiameter",
      "vaseLamp.lampBulbLength",
      "vaseLamp.puckDiameter",
      "vaseLamp.lampNotch",
      "vaseLamp.lampNotchHeight",
      "vaseFloor.lampBaseHeight",
      "vaseFloor.lampDisc",
      "vaseFloor.lampDiscHeight",
      "vaseFloor.lampRing",
      "vaseFloor.lampSpokeWidth",
      "vaseFloor.lampWallScrew",
      "vaseFloor.lampBulbDiameter",
      "vaseFloor.lampBulbLength",
      "vasePot.magnetDiameter",
      "vasePot.magnetHeight",
      "vasePot.lampWallScrew",
      "vaseParts.magnetDiameter",
      "vaseParts.magnetHeight",
      "vaseParts.lampWallScrew",
    ];
    for (const id of lengthIds) {
      expect(propertyUsesLengthUnit(id), `${id} should use length units`).toBe(true);
    }
    for (const nonLength of [
      "vase.leafSize",
      "vaseLamp.lampBaseWidth",
      "vaseLamp.lampBaseRibs",
      "vaseLamp.lampSpokes",
      "vaseFloor.lampBaseWidth",
      "vaseFloor.lampBaseRibs",
    ]) {
      expect(propertyUsesLengthUnit(nonLength), `${nonLength} must not convert as length`).toBe(false);
    }
  });

  it("treats surface texture siding and roof millimetre fields as length properties", () => {
    for (const id of ["surfaceSidingGap", "surfaceRoofWidth", "surfaceRoofGap"]) {
      expect(propertyUsesLengthUnit(id), `${id} should use length units`).toBe(true);
    }
    for (const nonLength of ["surfaceCrackLength", "surfaceSidingLap", "surfaceTimberRails"]) {
      expect(propertyUsesLengthUnit(nonLength), `${nonLength} must not convert as length`).toBe(false);
    }
  });

  it("keeps other recent length fields in LENGTH_UNIT_PROPERTIES", () => {
    for (const id of [
      "gridfinityDrawerWidth",
      "gridfinityDrawerDepth",
      "gridfinityPaddingBack",
      "gridfinityPaddingFront",
      "gridfinityPaddingLeft",
      "gridfinityPaddingRight",
      "skadisRailDepth",
      "hingePinDiameter",
      "pulleyDiameter",
      "pictureFrame.artWidth",
      "pattiesGap",
      "archPartWidth",
      "keyholeHead",
      "wingWidth",
      "headDiameter",
    ]) {
      expect(propertyUsesLengthUnit(id), `${id} should use length units`).toBe(true);
    }
  });

  it("round-trips inch values (including decimal comma) through mm and back without drift", () => {
    const typedCases: Array<[string, number, string, string]> = [
      ["1,5", 38.1, "1½", "1.500"],
      ["0,25", 6.35, "¼", "0.250"],
      ["1 5/8", 41.275, "1⅝", "1.625"],
      ["1-5/8", 41.275, "1⅝", "1.625"],
      ["25,4 mm", 25.4, "1", "1.000"],
      ["1,5 in + 2,54 mm", 40.64, "1 19/32", "1.600"],
    ];
    for (const [raw, expectedMm, expectedFrac, expectedDec] of typedCases) {
      const parsedIn = parseLengthInput(raw, INCH_DECIMAL);
      const storedMm = displayToMillimeters(parsedIn, INCH_DECIMAL);
      expect(storedMm).toBeCloseTo(expectedMm, 9);
      // Switch to mm workspace: same mm value
      expect(millimetersToDisplay(storedMm, MM_WORKSPACE)).toBeCloseTo(expectedMm, 9);
      // Switch back to inches: no drift beyond display rounding
      const backIn = millimetersToDisplay(storedMm, INCH_DECIMAL);
      expect(formatMeasurementNumber(backIn, INCH_DECIMAL.accuracy)).toBe(expectedDec);
      expect(formatFractionalInches(millimetersToDisplay(storedMm, INCH_FRACTIONAL))).toBe(expectedFrac);
    }
  });
});
