import { beforeAll, describe, expect, it } from "vitest";
import { nameTagSource } from "@/lib/editorTextTags";
import { textLetterSize, textLetterSizePatch, textWordsPatch } from "@/lib/nameTag";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2397: deleting all the words of a text and typing new ones made the letters about twice as big.
function type(shape: WorkplaneShape, text: string) {
  return { ...shape, text, ...textWordsPatch(shape, text) } as WorkplaneShape;
}

const base = { id: "t", name: "Text", kind: "text", color: "#ff0000", x: 0, z: 0, elevation: 0, rotation: 0, width: 60, depth: 12, height: 3, size: 60, text: "LAYERLING", font: "Sans" } as WorkplaneShape;

describe("a text that is emptied and filled again (Discussion #2397)", () => {
  let start: WorkplaneShape;
  beforeAll(async () => {
    await loadTextFonts();
    start = { ...base, ...textLetterSizePatch(base, 10) } as WorkplaneShape;
  });

  it("keeps its letter size when every character is deleted and new words are typed", () => {
    let shape = start;
    for (const text of ["LAYERLIN", "L", "", "N", "NEW", "NEW TEXT"]) {
      shape = type(shape, text);
      if (text) expect(textLetterSize(shape)).toBeCloseTo(10, 2);
    }
  });

  it("keeps a size set by the slider before it was emptied", () => {
    const shape = { ...start, ...textLetterSizePatch(start, 17) } as WorkplaneShape;
    expect(textLetterSize(type(type(shape, ""), "A"))).toBeCloseTo(17, 2);
  });

  it("does the same on a duplicate and when it is emptied twice", () => {
    const copy = { ...start, id: "t2", x: 30 } as WorkplaneShape;
    expect(textLetterSize(type(type(type(copy, ""), ""), "Hi"))).toBeCloseTo(10, 2);
  });

  it("takes a size set on the empty text for the words typed next, and forgets it once they are there", () => {
    const empty = type(start, "");
    const resized = { ...empty, ...textLetterSizePatch(empty, 14) } as WorkplaneShape;
    expect(textLetterSize(resized)).toBeCloseTo(14, 2);
    const filled = type(resized, "AB");
    expect(textLetterSize(filled)).toBeCloseTo(14, 2);
    expect(filled.textSize).toBeUndefined();
  });

  it("keeps the letter size of a name tag emptied and typed again", () => {
    let shape = start;
    for (const text of ["", "N", "NEW"]) {
      shape = nameTagSource(shape, { text });
      if (text) expect(textLetterSize(shape)).toBeCloseTo(10, 2);
    }
    expect(shape.textSize).toBeUndefined();
  });
});
