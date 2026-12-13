// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { scaleSvgText } from "@/lib/svgScale";
import { joinedLooseEnds, toSvgProjection } from "@/lib/svgExport";
import { parseSvgForImport, svgPathArcsAsCurves } from "@/lib/svgImport";
import { sketchImportFromSvg, sketchProfileFromSvg, SvgSketchImportError } from "@/lib/svgSketch";

describe("audit gp-12: SVG scale, export, sketch, and arc parsing fixes", () => {
  it("preserves inline styles when scaling a namespace-less SVG", () => {
    const source = '<svg width="100" height="100"><rect x="0" y="0" width="50" height="50" style="display:none"/><rect x="10" y="10" width="20" height="20" fill="#ff0000"/></svg>';
    const scaled = scaleSvgText(source, 2);
    expect(scaled).not.toContain('xmlns=""');
    const parsed = parseSvgForImport(scaled);
    const profile = sketchProfileFromSvg(scaled);
    expect(profile).not.toBeNull();
    // Only the visible 20x20 rect (scaled to 40x40) should remain; the display:none rect must stay hidden.
    expect(parsed.paths.length).toBeGreaterThanOrEqual(1);
    const xs = profile!.points.map((p) => p.x);
    const width = Math.max(...xs) - Math.min(...xs);
    expect(width).toBeCloseTo(40, 2);
  });

  it("rejects attribute breakout and control chars in rgb()/hsl() colors in toSvgProjection", () => {
    const svg = toSvgProjection([
      {
        name: "Layer",
        color: 'rgb(255,0,0)" data-injected="1',
        polygons: [[[0, 0], [10, 0], [10, 10], [0, 10]]],
      },
    ]);
    expect(svg).not.toContain("data-injected");
    expect(svg).toContain('fill="#0098c7"');
    const valid = toSvgProjection([
      {
        name: "Layer",
        color: "rgba(255, 128, 0, 0.5)",
        polygons: [[[0, 0], [10, 0], [10, 10], [0, 10]]],
      },
    ]);
    expect(valid).toContain('fill="rgba(255, 128, 0, 0.5)"');
  });

  it("does not bridge an isolated short segment onto itself in joinedLooseEnds", () => {
    const a: [number, number] = [0, 0];
    const b: [number, number] = [0.015, 0];
    const result = joinedLooseEnds([[a, b]], 0.02);
    expect(result).toHaveLength(1);
  });

  it("rejects non-finite SVG coordinates in sketchProfileFromSvg and sketchImportFromSvg", () => {
    const overflowSvg = '<svg xmlns="http://www.w3.org/2000/svg"><g transform="scale(1e308)"><rect x="10" y="10" width="10" height="10"/></g></svg>';
    expect(sketchProfileFromSvg(overflowSvg)).toBeNull();
    expect(() => sketchImportFromSvg(overflowSvg)).toThrow(SvgSketchImportError);
  });

  it("parses large SVG arc paths identically with sticky regex", () => {
    const d = "M 0 0 L 10 0 A 5 5 0 0 1 15 5 L 15 15 Z";
    const converted = svgPathArcsAsCurves(d);
    expect(converted).not.toBeNull();
    expect(converted).toContain("C ");
    expect(converted).toContain("M 0 0");
    expect(converted).toContain("Z");
  });
});
