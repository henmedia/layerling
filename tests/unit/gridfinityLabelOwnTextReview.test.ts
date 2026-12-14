import { describe, expect, it } from "vitest";
import { clipboardFonts } from "@/lib/lylProject";
import { gridfinityLabelSlot, gridfinityLabelWithText } from "@/lib/gridfinitySwapLabelShapes";
import { registerCustomFont } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity review of #2708.
const glyph = { ha: 600, x_min: 0, x_max: 500, o: "m 0 0 l 500 0 l 500 700 l 0 700 z" };

function shape(extra: Record<string, unknown>): WorkplaneShape {
  return { id: "x", name: "x", kind: "box", color: "#808080", x: 0, z: 0, elevation: 0, size: 42, width: 42, depth: 42, height: 25, rotation: 0, locked: false, hidden: false, ...extra } as unknown as WorkplaneShape;
}

describe("the own text of a Gridfinity label (review of #2708)", () => {
  it("travels in the custom font's letters of a design or the clipboard", () => {
    registerCustomFont({ id: "custom:0000000000002708", name: "R2708", data: { glyphs: { "3": glyph, "×": glyph, "Ø": glyph, "Z": glyph }, familyName: "R2708", ascender: 800, descender: -200, underlinePosition: 0, underlineThickness: 0, boundingBox: { xMin: 0, xMax: 600, yMin: 0, yMax: 800 }, resolution: 1000, original_font_information: {} } } as never, true);
    const bin = shape({ id: "bin", kind: "gridfinity", gridfinityLabelSwap: true, gridfinityLabelFont: "custom:0000000000002708" });
    const label = shape({ id: "label", gridfinityLabelOf: "bin", gridfinityLabelShelf: "back", gridfinityLabelOwnText: "3×Ø" });
    const glyphs = Object.keys(clipboardFonts([bin, label])[0].typeface.glyphs);
    expect(glyphs).toEqual(expect.arrayContaining(["3", "×", "Ø"]));
    // The label inside a group, or as it was before a fillet, counts as well.
    const group = shape({ id: "group", kind: "group", groupedShapes: [label] });
    const filleted = shape({ id: "f", edgeTreatmentHistory: [{ before: label }] });
    expect(Object.keys(clipboardFonts([bin, group])[0].typeface.glyphs)).toEqual(expect.arrayContaining(["3", "×", "Ø"]));
    expect(Object.keys(clipboardFonts([bin, filleted])[0].typeface.glyphs)).toEqual(expect.arrayContaining(["3", "×", "Ø"]));
  });

  it("is not made or looked up for a bin that was baked to a mesh", () => {
    const baked = shape({ id: "bin", kind: "mesh", gridfinityLabelSwap: true });
    const label = shape({ id: "label", gridfinityLabelOf: "bin", gridfinityLabelShelf: "back" });
    expect(gridfinityLabelSlot(label, baked)).toBeUndefined();
    expect(gridfinityLabelWithText(label, baked, [], "A", () => "id")).toBeNull();
  });
});
