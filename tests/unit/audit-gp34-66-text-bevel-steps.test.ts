import { beforeAll, describe, expect, test } from "vitest";

import { createTextGeometry } from "@/lib/textGeometry";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

// The properties and the tools round the steps of a text's rounded edge; a design file made elsewhere can carry a
// fraction, and three.js then leaves the corners behind the last whole step without a place.
const text = (segments: number): WorkplaneShape => ({
  id: "text", name: "Text", kind: "text", text: "Ab", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 40, depth: 20, height: 5, size: 40, color: "#fff", bevel: 6.51, segments,
} as WorkplaneShape);

beforeAll(async () => { await loadTextFonts(); });

describe("a text's edge steps from a design file (audit gp34-66)", () => {
  test.each([5.12, 1.01])("%s steps leave no corner without a place", (segments) => {
    const places = createTextGeometry(text(segments)).getAttribute("position").array as Float32Array;
    expect(places.length).toBeGreaterThan(0);
    expect(Array.from(places).every(Number.isFinite)).toBe(true);
  });

  test("a fraction builds the letters of the nearest whole step", () => {
    const built = createTextGeometry(text(5.12)).getAttribute("position").array;
    expect(Array.from(built)).toEqual(Array.from(createTextGeometry(text(5)).getAttribute("position").array));
  });
});
