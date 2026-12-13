import { beforeAll, describe, expect, it, vi } from "vitest";
import { GRIDFINITY_LIP_HEIGHT } from "@/lib/gridfinityGeometry";
import { gridfinityLabelGlyphs, gridfinitySwapLabelLetterBox } from "@/lib/gridfinityLabelText";
import { loadTextFonts, textFont } from "@/lib/textFonts";

beforeAll(async () => {
  await loadTextFonts();
});

describe("gridfinityLabelText capital height cache", () => {
  it("computes the H capital height once per Font instance and keeps identical layout sizes", () => {
    const font = textFont("Bold");
    const spy = vi.spyOn(font, "generateShapes");
    try {
      const shape = {
        width: 83.5,
        depth: 41.5,
        height: 21 + GRIDFINITY_LIP_HEIGHT,
        gridfinityType: "bin" as const,
        gridfinityLip: true,
        gridfinityLabelFont: "Bold",
        gridfinityLabelText: "M3",
        gridfinityCompartmentsX: 2,
        gridfinityCompartmentLabels: [
          { column: 0, row: 0, side: "back" as const, text: "Bolts" },
          { column: 1, row: 0, side: "back" as const, text: "Nuts" },
        ],
      };
      const first = gridfinityLabelGlyphs(shape);
      const second = gridfinityLabelGlyphs(shape);
      const box1 = gridfinitySwapLabelLetterBox(shape, { text: "Washers", room: { length: 30, height: 10 } });
      const box2 = gridfinitySwapLabelLetterBox(shape, { text: "Washers", room: { length: 30, height: 10 } });

      const hCalls = spy.mock.calls.filter(([text, size]) => text === "H" && size === 100);
      expect(hCalls).toHaveLength(1);
      expect(second.map((entry) => entry.size)).toEqual(first.map((entry) => entry.size));
      expect(box2).toEqual(box1);
    } finally {
      spy.mockRestore();
    }
  });
});
