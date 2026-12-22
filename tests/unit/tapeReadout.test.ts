import { describe, expect, it } from "vitest";
import { tapeReadoutPlacement, tapeReadoutStack } from "@/lib/tapeReadout";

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

describe("tapeReadoutStack", () => {
  it("keeps the centre hint and the length on one side", () => {
    expect(tapeReadoutStack(200, true, 1)).toEqual({ centre: { top: 188, above: true }, readout: { top: 164, above: true } });
    // Room for the hint above but not for both: both go below, with no gap under the pointer.
    for (const [y, lines] of [[35, 1], [58, 1], [72, 2]]) {
      expect(tapeReadoutStack(y, true, lines)).toEqual({ centre: { top: y + 28, above: false }, readout: { top: y + 52, above: false } });
    }
    expect(tapeReadoutStack(40, true, 0)).toEqual({ centre: { top: 28, above: true }, readout: null });
  });
});
