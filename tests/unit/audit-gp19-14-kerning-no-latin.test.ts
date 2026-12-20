import { Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import { kerningOf } from "@/lib/textKerning";
import { loadTextFonts, textFont } from "@/lib/textFonts";

/** A minimal typeface carrying only digits (no Latin A-Za-z), with generous normal sidebearings. */
function digitsOnlyFont(): Font {
  const square = "m 150 0 l 550 0 l 550 700 l 150 700 l 150 0 ";
  const data = {
    resolution: 1000,
    boundingBox: { xMin: 0, xMax: 700, yMin: 0, yMax: 700 },
    glyphs: {
      "1": { ha: 700, x_min: 150, x_max: 550, o: square },
      "2": { ha: 700, x_min: 150, x_max: 550, o: square },
      " ": { ha: 300, o: "" },
    },
  } as unknown as FontData;
  return new Font(data);
}

describe("audit gp19-14: kerningOf skips fonts with no Latin reference letters", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("returns 0 instead of crushing pairs when a custom font has no Latin letters", () => {
    const font = digitsOnlyFont();
    expect(kerningOf(font, "1", "2")).toBe(0);
  });

  it("still kerns open pairs on built-in fonts that have Latin letters", () => {
    const sans = textFont("Sans");
    expect(kerningOf(sans, "L", "T")).toBeLessThan(0);
    expect(kerningOf(sans, "T", "o")).toBeLessThan(0);
  });
});
