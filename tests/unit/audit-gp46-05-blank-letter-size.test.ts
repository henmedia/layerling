import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { textLetterSize, textLetterSizePatch, textWordsPatch } from "@/lib/nameTag";
import type { WorkplaneShape } from "@/types/layerling";

const base = {
  id: "t1",
  name: "Text",
  kind: "text",
  color: "#ffffff",
  hole: false,
  x: 0,
  z: 0,
  elevation: 0,
  rotation: 0,
  width: 40,
  depth: 12,
  height: 4,
  size: 40,
  text: "Hello",
  font: "Sans",
} as WorkplaneShape;

function type(shape: WorkplaneShape, text: string) {
  return { ...shape, text, ...textWordsPatch(shape, text) } as WorkplaneShape;
}

describe("audit gp46-05: blank and invisible-format-mark-only text keeps sane letter size", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("preserves letter size when text is replaced with invisible bidi/format marks and typed again", () => {
    const start = { ...base, ...textLetterSizePatch(base, 10) } as WorkplaneShape;
    for (const invisible of ["\u200f", "\u200e", "\u200c", "\ufeff"]) {
      const cleared = type(start, invisible);
      expect(cleared.textSize).toBeCloseTo(10, 2);
      expect(textLetterSize(cleared)).toBeCloseTo(10, 2);
      const refilled = type(cleared, "Hi");
      expect(textLetterSize(refilled)).toBeCloseTo(10, 2);
      expect(refilled.textSize).toBeUndefined();
    }
  });

  it("does not return an inflated 238mm letter size for a blank text shape without saved textSize", () => {
    for (const blankText of ["", "   ", "\t", "\u200f"]) {
      const blank = { ...base, text: blankText } as WorkplaneShape;
      expect(textLetterSize(blank)).toBeCloseTo(12, 2);
    }
  });

  it("leaves non-blank text letter size completely unchanged", () => {
    const start = { ...base, ...textLetterSizePatch(base, 14) } as WorkplaneShape;
    expect(textLetterSize(start)).toBeCloseTo(14, 3);
  });
});
