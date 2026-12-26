import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { GsubTable } from "opentype.js";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { checkedTypefaceData, outlineString, singleSubstitutions } from "@/lib/customFonts";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";
import { buildCurvedText, createTextGeometry, curvedTextCircleCentre, curvedTextFootprint, textGlyphShapes } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

const HUGE_FONT_ID = "custom:abcdef0123456789";

function hugeFontData(coord: number): FontData {
  const outline = outlineString([
    {
      start: { x: 0, y: 0 },
      segments: [
        { type: "L", x: 0, y: coord },
        { type: "L", x: coord, y: coord },
        { type: "L", x: coord, y: 0 },
      ],
    },
  ]);
  return checkedTypefaceData({
    resolution: 1000,
    boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 },
    underlineThickness: 50,
    glyphs: {
      A: { ha: 600, x_min: 0, x_max: 600, o: outline },
      H: { ha: 600, x_min: 0, x_max: 600, o: "m 0 0 l 0 700 l 500 700 l 500 0" },
      " ": { ha: 300, x_min: 0, x_max: 0, o: "" },
    },
  }, "huge");
}

function textShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t1",
    name: "Text",
    kind: "text",
    color: "#333333",
    x: 0,
    z: 0,
    size: 40,
    width: 40,
    depth: 10,
    height: 3,
    rotation: 0,
    text: "A",
    font: HUGE_FONT_ID,
    ...overrides,
  } as WorkplaneShape;
}

describe("Audit gp35-12: extreme custom-font coordinates and GSUB bounds/wrap", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  beforeEach(() => resetCustomFontsForTests());

  it("keeps createTextGeometry and textGlyphShapes free of NaN for Float32-overflowing glyph coordinates (1e160, 1e307)", () => {
    for (const coord of [1e160, 1e307]) {
      resetCustomFontsForTests();
      registerCustomFont({ id: HUGE_FONT_ID, name: "Huge", data: hugeFontData(coord) }, true);
      const shape = textShape();

      const geometry = createTextGeometry(shape);
      const positions = geometry.getAttribute("position");
      expect(positions.count).toBeGreaterThan(0);
      for (let i = 0; i < positions.array.length; i += 1) {
        expect(Number.isFinite(positions.array[i]), `coord=${coord} pos[${i}]`).toBe(true);
      }
      geometry.computeBoundingBox();
      expect(geometry.boundingBox?.isEmpty()).toBe(false);
      expect(Number.isFinite(geometry.boundingBox!.max.x)).toBe(true);
      geometry.dispose();

      const outlines = textGlyphShapes(shape);
      expect(outlines).not.toBeNull();
      for (const entry of outlines!.glyphs) {
        for (const pt of entry.glyph.getPoints(4)) {
          const mapped = entry.map(pt);
          expect(Number.isFinite(mapped.x) && Number.isFinite(mapped.z), `coord=${coord}`).toBe(true);
        }
      }
    }
  });

  it("keeps curved text free of NaN when checkedTypefaceData clamps extreme coordinates", () => {
    registerCustomFont({ id: HUGE_FONT_ID, name: "Huge", data: hugeFontData(1e160) }, true);
    const curvedOnly = textShape({ text: "A", textCurved: true, textArcTight: true, textRadius: 30, textSize: 10 });
    const onlyGeom = buildCurvedText(curvedOnly);
    expect(onlyGeom).not.toBeNull();
    const onlyArr = onlyGeom!.getAttribute("position").array;
    for (let i = 0; i < onlyArr.length; i += 1) expect(Number.isFinite(onlyArr[i])).toBe(true);
    onlyGeom!.dispose();
    const footprint = curvedTextFootprint(curvedOnly);
    expect(Number.isFinite(footprint.width) && Number.isFinite(footprint.depth)).toBe(true);
    const centre = curvedTextCircleCentre(curvedOnly);
    expect(Number.isFinite(centre.x) && Number.isFinite(centre.z)).toBe(true);

    const curvedMixed = textShape({ text: "HA", textCurved: true, textArcTight: true, textRadius: 30, textSize: 10 });
    const geom = buildCurvedText(curvedMixed);
    expect(geom).not.toBeNull();
    const arr = geom!.getAttribute("position").array;
    for (let i = 0; i < arr.length; i += 1) expect(Number.isFinite(arr[i])).toBe(true);
    geom!.dispose();

    // Ordinary fonts are returned unchanged (same reference, no clamping).
    const normalRaw = {
      resolution: 1000,
      boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 },
      underlineThickness: 50,
      glyphs: { H: { ha: 600, x_min: 0, x_max: 600, o: "m 0 0 l 0 700 l 500 700 l 500 0" } },
    };
    expect(checkedTypefaceData(normalRaw, "normal")).toBe(normalRaw);
  });

  it("wraps OpenType GSUB SingleSubst Format 1 deltaGlyphId modulo 65536 and caps corrupt Coverage Format 2 ranges", () => {
    const wrapGsub = {
      scripts: [{ tag: "arab", script: { defaultLangSys: { featureIndexes: [0] }, langSysRecords: [] } }],
      features: [{ tag: "fina", feature: { lookupListIndexes: [0] } }],
      lookups: [{
        lookupType: 1,
        subtables: [
          // Positive wrap: (50000 + 25536) mod 65536 = 10000
          { substFormat: 1, coverage: { format: 1, glyphs: [50000] }, deltaGlyphId: 25536 },
          // Negative wrap: (100 - 25636) mod 65536 = 40000
          { substFormat: 1, coverage: { format: 1, glyphs: [100] }, deltaGlyphId: -25636 },
          // Ordinary delta unchanged: (12 + 5) mod 65536 = 17
          { substFormat: 1, coverage: { format: 1, glyphs: [12] }, deltaGlyphId: 5 },
        ],
      }],
    } as unknown as GsubTable;
    const mapped = singleSubstitutions(wrapGsub, "fina", 65536);
    expect(mapped.get(50000)).toBe(10000);
    expect(mapped.get(100)).toBe(40000);
    expect(mapped.get(12)).toBe(17);

    // Corrupt Coverage Format 2 repeating [0..65535] 500 times must stay bounded by maxGlyphs.
    const corruptRanges = Array.from({ length: 500 }, () => ({ start: 0, end: 65535 }));
    const corruptGsub = {
      scripts: [{ tag: "arab", script: { defaultLangSys: { featureIndexes: [0] }, langSysRecords: [] } }],
      features: [{ tag: "fina", feature: { lookupListIndexes: [0] } }],
      lookups: [{
        lookupType: 1,
        subtables: [{ substFormat: 1, coverage: { format: 2, ranges: corruptRanges }, deltaGlyphId: 1 }],
      }],
    } as unknown as GsubTable;
    const bounded = singleSubstitutions(corruptGsub, "fina", 64);
    expect(bounded.size).toBe(64);
    expect(bounded.get(0)).toBe(1);
    expect(bounded.get(63)).toBe(64);
    expect(bounded.has(64)).toBe(false);
  });
});
