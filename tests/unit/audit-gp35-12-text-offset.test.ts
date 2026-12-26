import { beforeAll, describe, expect, it } from "vitest";
import { MAX_SKETCH_STROKE_WIDTH } from "@/lib/sketchStroke";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

function text(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t1",
    name: "Text",
    kind: "text",
    color: "#333333",
    x: 0,
    z: 0,
    size: 40,
    width: 40,
    depth: 10,
    height: 8,
    rotation: 0,
    text: "Name",
    font: "Multilanguage",
    ...overrides,
  } as WorkplaneShape;
}

describe("Audit gp35-12: textOffsetAsFill cable channel and stroke width cap", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("refuses straight non-vertical text with a valid cable channel so offset goes through the 3D kernel", () => {
    const cable = { diameter: 4, grip: 1, play: 0.2 };
    expect(textOffsetAsFill(text({ textCable: cable }), 0.5, false, "round")).toBeNull();
    expect(textOffsetAsFill(text({ textCable: cable }), 0.5, true, "round")).toBeNull();
    // Curved or vertical text does not cut a cable channel (tagCable.ts), so textOffsetAsFill still applies.
    expect(textOffsetAsFill(text({ textCurved: true, textRadius: 40, textSize: 10, textCable: cable }), 0.5, false, "round")).not.toBeNull();
    expect(textOffsetAsFill(text({ textVertical: true, textCable: cable }), 0.5, false, "round")).not.toBeNull();
    // Broken/empty cable data is ignored by normalizeTagCable.
    expect(textOffsetAsFill(text({ textCable: { diameter: Number.NaN, grip: 1, play: 0 } }), 0.5, false, "round")).not.toBeNull();
  });

  it("returns null instead of clamping when the resulting stroke width would exceed MAX_SKETCH_STROKE_WIDTH", () => {
    expect(textOffsetAsFill(text(), MAX_SKETCH_STROKE_WIDTH + 1, false, "round")).toBeNull();
    expect(textOffsetAsFill(
      text({ textStroke: { width: MAX_SKETCH_STROKE_WIDTH - 1, align: "grow", join: "round", cap: "flat" } }),
      2,
      false,
      "round",
    )).toBeNull();
    expect(textOffsetAsFill(
      text({ textStroke: { width: MAX_SKETCH_STROKE_WIDTH - 1, align: "center", join: "round", cap: "flat" } }),
      1,
      false,
      "round",
    )).toBeNull();
    // Exact boundary still succeeds.
    const exact = textOffsetAsFill(
      text({ textStroke: { width: MAX_SKETCH_STROKE_WIDTH - 2, align: "grow", join: "round", cap: "flat" } }),
      2,
      false,
      "round",
    );
    expect(exact?.textStroke?.width).toBe(MAX_SKETCH_STROKE_WIDTH);
  });
});
