import { describe, expect, it } from "vitest";
import { defaultTraceSettings, preparePicture, tracePicture, type PictureTraceSettings } from "@/lib/pictureTrace";

/*
 * Antigravity round 39, point 25: a contour's middle was the middle of its box, which for a C or an L lies outside
 * it. A hole shaped like a C and the area clicked in it were then not seen as the same patch, and both were kept on
 * the same line (no valid sketch); a cut whose box middle missed it was not taken for the cut's.
 */

const BLACK: [number, number, number, number] = [0, 0, 0, 255];
const WHITE: [number, number, number, number] = [255, 255, 255, 255];

function picture(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data.set(paint(x, y), (y * width + x) * 4);
  return { width, height, data };
}

// A black square with a white hole shaped like a C, its opening to the right filled black: the middle of its box
// (50, 50) lies in the black tongue, outside the hole.
const cHole = picture(100, 100, (x, y) => {
  const inSquare = x >= 10 && x < 90 && y >= 10 && y < 90;
  const inC = x >= 30 && x < 70 && y >= 30 && y < 70 && !(x >= 42 && y >= 40 && y < 60);
  return inSquare && !inC ? BLACK : WHITE;
});

function settingsFor(patch: Partial<PictureTraceSettings> = {}) {
  const prepared = preparePicture(cHole);
  return { prepared, settings: { ...defaultTraceSettings(prepared), ...patch } };
}

describe("a C-shaped hole", () => {
  it("is found as one hole", () => {
    const { prepared, settings } = settingsFor({ holes: true });
    expect(tracePicture(prepared, settings).rings.filter((ring) => ring.source === "hole")).toHaveLength(1);
  });

  it("gives way to an area clicked in it, so the two do not lie on the same line", () => {
    const { prepared, settings } = settingsFor({ holes: true });
    const trace = tracePicture(prepared, { ...settings, areas: [{ id: "c", x: 35, y: 50 }] });
    expect(trace.rings.filter((ring) => ring.source !== "outline").map((ring) => ring.key)).toEqual(["a:c"]);
  });

  it("takes a second click elsewhere in the C as the same patch", () => {
    const { prepared, settings } = settingsFor();
    const trace = tracePicture(prepared, { ...settings, areas: [{ id: "first", x: 35, y: 50 }, { id: "again", x: 60, y: 33 }] });
    expect(trace.rings.filter((ring) => ring.source === "area").map((ring) => ring.key)).toEqual(["a:first"]);
  });
});
