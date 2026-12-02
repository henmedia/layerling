import { describe, expect, it } from "vitest";
import { Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { repairedTypefaceData } from "@/lib/customFonts";

/*
 * A font read by an earlier version is kept as outlines, in the browser and in designs; the file
 * itself is not. Two faults are in those outlines: the counter of a merged letter runs the same
 * way round as its body (filled), and a mark that only touches its letter was written as a hole
 * (gone). They are put right from the outlines when the font is loaded.
 */

const loop = (points: Array<[number, number]>) => "m " + points.map(([x, y], index) => (index ? "l " : "") + x + " " + y).join(" ");
const box = (x0: number, y0: number, x1: number, y1: number, clockwise: boolean) => {
  const corners: Array<[number, number]> = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return loop(clockwise ? corners.reverse() : corners);
};
const typeface = (glyphs: Record<string, string>) => ({
  glyphs: Object.fromEntries(Object.entries(glyphs).map(([character, o]) => [character, { ha: 600, x_min: 0, x_max: 500, o }])),
  familyName: "Test",
  ascender: 800,
  descender: -200,
  underlinePosition: -100,
  underlineThickness: 50,
  boundingBox: { xMin: 0, yMin: -200, xMax: 600, yMax: 800 },
  resolution: 1000,
  original_font_information: {},
}) as unknown as FontData;
const holes = (data: FontData, character: string) => new Font(data).generateShapes(character, 100).map((shape) => shape.holes.length);

describe("a font read by an earlier version", () => {
  // The earlier fault: body and counter both clockwise.
  const filled = box(0, 0, 500, 700, true) + " " + box(150, 200, 350, 500, true);
  const right = box(0, 0, 500, 700, true) + " " + box(150, 200, 350, 500, false);

  it("opens a counter that was written the same way round as its body", () => {
    const old = typeface({ O: filled });
    expect(holes(old, "O")).toEqual([0, 0]);
    expect(holes(repairedTypefaceData(old), "O")).toEqual([1]);
  });

  it("gives a mark that only touches its letter its body back", () => {
    const mark = "m 400 0 l 300 -150 l 450 -150";
    const old = typeface({ ą: box(0, 0, 500, 700, true) + " " + mark });
    const before = new Font(old).generateShapes("ą", 100);
    const after = new Font(repairedTypefaceData(old)).generateShapes("ą", 100);
    // Counter-clockwise it was no body of its own.
    expect(before.length).toBe(1);
    expect(after.map((shape) => shape.holes.length)).toEqual([0, 0]);
  });

  it("writes an island inside a counter after the counter of the body round it", () => {
    const old = typeface({ "◉": box(0, 0, 900, 900, true) + " " + box(400, 400, 500, 500, true) + " " + box(200, 200, 700, 700, true) });
    expect(holes(repairedTypefaceData(old), "◉").sort()).toEqual([0, 1]);
  });

  it("leaves a letter that is right as it is, and looks through a font once only", () => {
    const old = typeface({ O: right, I: box(0, 0, 100, 700, true) });
    const repaired = repairedTypefaceData(old);
    const glyphs = repaired.glyphs as unknown as Record<string, { o: string }>;
    expect(glyphs.O.o).toBe(right);
    expect(glyphs.I).toBe((old.glyphs as unknown as Record<string, unknown>).I);
    expect(repairedTypefaceData(repaired)).toBe(repaired);
  });

  it("passes over an outline it cannot read", () => {
    const old = typeface({ X: "m 0 0 l 10 z 5" });
    expect((repairedTypefaceData(old).glyphs as unknown as Record<string, { o: string }>).X.o).toBe("m 0 0 l 10 z 5");
  });
});
