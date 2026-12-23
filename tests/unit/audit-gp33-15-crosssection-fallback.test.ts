import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { normalizeGlyphContours, outlineString, checkedTypefaceData } from "@/lib/customFonts";

describe("Audit gp33-15: normalizeGlyphContours fallback when CrossSection throws on extreme coordinates", () => {
  it("falls back to orientedByNesting instead of throwing a raw WASM exception on extreme coordinates, leaving Manifold usable", async () => {
    const runtime = await manifoldModule();
    runtime.setup();

    const extreme = [{
      start: { x: 0, y: 0 },
      segments: [
        { type: "L" as const, x: 1e16, y: 0 },
        { type: "L" as const, x: 1e16, y: 100 },
        { type: "L" as const, x: 0, y: 100 },
      ],
    }];

    const normalized = normalizeGlyphContours(extreme, runtime);
    expect(normalized).toHaveLength(1);
    const o = outlineString(normalized);
    expect(() => checkedTypefaceData({
      resolution: 1000,
      boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 },
      underlineThickness: 50,
      glyphs: { A: { ha: 600, x_min: 0, x_max: 600, o } },
    }, "extreme")).not.toThrow();

    // Normal overlapping contours still merge cleanly right afterwards (Manifold runtime remains healthy).
    const normalOverlap = [
      { start: { x: 0, y: 0 }, segments: [{ type: "L" as const, x: 100, y: 0 }, { type: "L" as const, x: 100, y: 100 }, { type: "L" as const, x: 0, y: 100 }] },
      { start: { x: 50, y: 0 }, segments: [{ type: "L" as const, x: 150, y: 0 }, { type: "L" as const, x: 150, y: 100 }, { type: "L" as const, x: 50, y: 100 }] },
    ];
    const merged = normalizeGlyphContours(normalOverlap, runtime);
    expect(merged).toHaveLength(1);
  });
});
