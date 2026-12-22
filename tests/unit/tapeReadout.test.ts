import { describe, expect, it } from "vitest";
import { tapeReadoutPlacement } from "@/lib/tapeReadout";

describe("tapeReadoutPlacement", () => {
  it("puts the readout above the point, clear of the mouse arrow", () => {
    expect(tapeReadoutPlacement(200, 1)).toEqual({ top: 188, above: true });
    expect(tapeReadoutPlacement(200, 2, 24)).toEqual({ top: 164, above: true });
  });

  it("goes below the arrow where the view has no room above", () => {
    expect(tapeReadoutPlacement(20, 1)).toEqual({ top: 48, above: false });
    expect(tapeReadoutPlacement(48, 2)).toEqual({ top: 76, above: false });
    expect(tapeReadoutPlacement(34, 1, 24)).toEqual({ top: 86, above: false });
  });
});
