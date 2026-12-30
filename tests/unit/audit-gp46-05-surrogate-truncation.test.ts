import { describe, expect, it } from "vitest";
import { limitedText, MAX_TEXT_LENGTH } from "@/lib/textLength";
import { textBlockLines } from "@/lib/textBlock";
import { MAX_BACK_LENGTH, normalizeTagBack, tagBackLines } from "@/lib/tagBack";
import {
  gridfinityLabelTextPatch,
  MAX_GRIDFINITY_LABEL_TEXT_LENGTH,
  normalizeGridfinityCompartmentLabels,
} from "@/lib/gridfinityGeometry";

function hasLoneSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

describe("audit gp46-05: truncating text never splits UTF-16 surrogate pairs", () => {
  it("keeps surrogate pairs intact in limitedText and textBlockLines at MAX_TEXT_LENGTH", () => {
    const boundary = "A".repeat(MAX_TEXT_LENGTH - 1) + "😀";
    const cut = limitedText(boundary);
    expect(cut.length).toBeLessThanOrEqual(MAX_TEXT_LENGTH);
    expect(hasLoneSurrogate(cut)).toBe(false);
    expect(cut).toBe("A".repeat(MAX_TEXT_LENGTH - 1));

    const lines = textBlockLines(boundary);
    expect(lines).toHaveLength(1);
    expect(hasLoneSurrogate(lines[0])).toBe(false);
    expect(lines[0]).toBe("A".repeat(MAX_TEXT_LENGTH - 1));
  });

  it("keeps surrogate pairs intact in tagBackLines and normalizeTagBack at MAX_BACK_LENGTH", () => {
    const boundary = "A".repeat(MAX_BACK_LENGTH - 1) + "😀";
    const lines = tagBackLines(boundary);
    expect(lines).toHaveLength(1);
    expect(hasLoneSurrogate(lines[0])).toBe(false);
    expect(lines[0]).toBe("A".repeat(MAX_BACK_LENGTH - 1));

    const normalized = normalizeTagBack({ text: boundary, size: 4, depth: 0.8 });
    expect(normalized).toBeDefined();
    expect(hasLoneSurrogate(normalized!.text)).toBe(false);
    expect(normalized!.text).toBe("A".repeat(MAX_BACK_LENGTH - 1));
  });

  it("keeps surrogate pairs intact in Gridfinity wall and compartment label truncation", () => {
    const boundary = "A".repeat(MAX_GRIDFINITY_LABEL_TEXT_LENGTH - 1) + "😀";
    const patch = gridfinityLabelTextPatch({ gridfinityLabelFrontText: boundary });
    expect(patch.gridfinityLabelFrontText).toBe("A".repeat(MAX_GRIDFINITY_LABEL_TEXT_LENGTH - 1));
    expect(hasLoneSurrogate(patch.gridfinityLabelFrontText!)).toBe(false);

    const comp = normalizeGridfinityCompartmentLabels([{ column: 0, row: 0, side: "front", text: boundary }]);
    expect(comp).toHaveLength(1);
    expect(comp[0].text).toBe("A".repeat(MAX_GRIDFINITY_LABEL_TEXT_LENGTH - 1));
    expect(hasLoneSurrogate(comp[0].text!)).toBe(false);
  });

  it("leaves BMP strings unchanged at and past the limit", () => {
    const bmp = "Ä".repeat(MAX_TEXT_LENGTH + 10);
    expect(limitedText(bmp)).toBe("Ä".repeat(MAX_TEXT_LENGTH));
    expect(textBlockLines(bmp)).toEqual(["Ä".repeat(MAX_TEXT_LENGTH)]);
  });
});
