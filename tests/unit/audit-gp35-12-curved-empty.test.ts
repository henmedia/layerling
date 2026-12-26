import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";
import {
  buildCurvedText,
  createTextGeometry,
  curvedRadiusPatch,
  curvedTextCircleCentre,
  curvedTextFootprint,
  curvedTextMovedOver,
} from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function curvedShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t-curved",
    name: "Curved",
    kind: "text",
    color: "#ff0000",
    x: 10,
    z: -5,
    rotation: 0,
    width: 40,
    depth: 15,
    height: 4,
    size: 40,
    text: "\u200b",
    font: "Multilanguage",
    textCurved: true,
    textArcTight: true,
    textRadius: 30,
    textSize: 10,
    ...overrides,
  };
}

describe("audit gp35-12: curved text with empty-outline glyphs never produces NaN positions", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  afterEach(() => {
    resetCustomFontsForTests();
  });

  it("handles zero-width space (present with empty outline in all built-in fonts) without NaN", () => {
    const shape = curvedShape({ text: "\u200b" });
    expect(buildCurvedText(shape)).toBeNull();
    const centre = curvedTextCircleCentre(shape);
    expect(Number.isFinite(centre.x)).toBe(true);
    expect(Number.isFinite(centre.z)).toBe(true);
    const radiusPatch = curvedRadiusPatch(shape, 40);
    expect(Number.isFinite(radiusPatch.x)).toBe(true);
    expect(Number.isFinite(radiusPatch.z)).toBe(true);
    const footprint = curvedTextFootprint(shape);
    expect(footprint.width).toBeGreaterThan(0);
    expect(footprint.depth).toBeGreaterThan(0);
    const geom = createTextGeometry(shape);
    expect(geom.getAttribute("position").count).toBeGreaterThan(0);
    geom.dispose();
  });

  it("handles custom font glyphs with empty outlines and keeps legacy curvedTextMovedOver finite", () => {
    const fontId = "custom:00000000000000b2";
    registerCustomFont(
      {
        id: fontId,
        name: "Stub",
        data: {
          resolution: 1000,
          boundingBox: { xMin: 0, yMin: -200, xMax: 1000, yMax: 800 },
          underlineThickness: 50,
          glyphs: {
            A: { ha: 600, x_min: 0, x_max: 500, o: "m 0 0 l 0 700 l 500 700 l 500 0 l 0 0" },
            X: { ha: 600, x_min: 0, x_max: 0, o: "" },
          },
        } as never,
      },
      true,
    );
    const emptyOnly = curvedShape({ text: "X", font: fontId });
    expect(buildCurvedText(emptyOnly)).toBeNull();
    expect(Number.isFinite(curvedTextCircleCentre(emptyOnly).x)).toBe(true);
    expect(Number.isFinite(curvedRadiusPatch(emptyOnly, 45).z)).toBe(true);
    const moved = curvedTextMovedOver({ ...emptyOnly, textArcTight: undefined });
    expect(Number.isFinite(moved.x)).toBe(true);
    expect(Number.isFinite(moved.z)).toBe(true);

    // Mixed normal + empty glyph still renders the normal letters cleanly.
    const mixed = curvedShape({ text: "AXA", font: fontId });
    const geom = buildCurvedText(mixed);
    expect(geom).not.toBeNull();
    expect(geom!.getAttribute("position").count).toBeGreaterThan(0);
    geom!.dispose();
  });
});
