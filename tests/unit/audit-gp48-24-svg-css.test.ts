// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importedColourShapesFromSvg, importedShapeFromSvgWithReport, resolveSvgStylesAndRects } from "@/lib/svgImport";

describe("SVG <style> compound simple CSS selectors", () => {
  it("applies tag.class and multi-class rules on fresh imports while keeping legacyMarkup unchanged", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <style>
        rect.bg { fill: none; stroke: none; }
        rect.part { fill: #ff0000; }
        .a.b { fill: none; stroke: none; }
      </style>
      <rect class="bg" x="0" y="0" width="90" height="90"/>
      <rect class="a b" x="0" y="0" width="80" height="80"/>
      <rect class="part" x="10" y="10" width="30" height="20"/>
    </svg>`;

    const modern = importedShapeFromSvgWithReport("compound.svg", svg);
    expect(modern.shape.width).toBeCloseTo(30, 3);
    expect(modern.shape.depth).toBeCloseTo(20, 3);
    expect(modern.usedModernReading).toBe(true);

    // Saved designs reopen with legacyMarkup: true and must keep their original reading.
    const legacy = importedShapeFromSvgWithReport("compound.svg", svg, { legacyMarkup: true });
    expect(legacy.shape.width).toBeCloseTo(90, 3);
    expect(legacy.shape.depth).toBeCloseTo(90, 3);
  });

  it("respects CSS specificity between tag, class, tag.class, multi-class, and id selectors", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40">
      <style>
        rect#hero { fill: #0000ff; }
        .a.b { fill: #00ff00; }
        rect.a { fill: #ff0000; }
        .a { fill: #ffff00; }
        rect { fill: #888888; }
      </style>
      <rect class="a" x="0" y="0" width="20" height="20"/>
      <rect class="a b" x="30" y="0" width="20" height="20"/>
      <rect id="hero" class="a b" x="60" y="0" width="20" height="20"/>
    </svg>`;

    const report = importedShapeFromSvgWithReport("spec.svg", svg);
    const colours = importedColourShapesFromSvg("spec.svg", svg, report);
    expect(colours).not.toBeNull();
    const got = colours!.parts.map((part) => part.shape.color).sort();
    expect(got).toEqual(["#0000ff", "#00ff00", "#ff0000"]);
  });

  it("does not mark plain single-selector SVGs as usedModernReading", () => {
    const plain = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <style>.hidden { fill: none; } .box { fill: #ff0000; }</style>
      <rect class="hidden" x="0" y="0" width="90" height="90"/>
      <rect class="box" x="10" y="10" width="30" height="20"/>
    </svg>`;
    const result = importedShapeFromSvgWithReport("plain.svg", plain);
    expect(result.shape.width).toBeCloseTo(30, 3);
    expect(result.usedModernReading).toBe(false);
    expect(resolveSvgStylesAndRects(plain)).toBe(resolveSvgStylesAndRects(plain, { legacyMarkup: true }));
  });
});
