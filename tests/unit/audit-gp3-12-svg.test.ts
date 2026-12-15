// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { physicalSvgFactor } from "@/lib/svgScale";
import { parseSvgForImport, svgColourGroups, svgPageOfDrawing } from "@/lib/svgImport";

describe("Audit gp3-12: SVG scale, page detection, and CSS Color 4 alpha colors", () => {
  it("accepts leading plus sign in physicalSvgFactor and skips commented <svg> tags", () => {
    const svg = `<!-- <svg width="5mm" viewBox="0 0 10 10"> -->
<svg xmlns="http://www.w3.org/2000/svg" width="+20mm" height="10mm" viewBox="0 0 200 100">
  <rect x="0" y="0" width="200" height="100"/>
</svg>`;
    expect(physicalSvgFactor(svg)).toBeCloseTo(0.1, 6);
  });

  it("ignores commented <svg> tags, rejects 5-value viewBox, and accepts full SVG pixel lengths in svgPageOfDrawing", () => {
    const withComment = `<!-- <svg viewBox="0 0 1 1"> -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="5 10 80 40"></svg>`;
    expect(svgPageOfDrawing(withComment)).toEqual({ x: 5, y: 10, width: 80, height: 40 });

    const extraViewBox = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40 99" width="1e2px" height="+50.5"></svg>`;
    expect(svgPageOfDrawing(extraViewBox)).toEqual({ x: 0, y: 0, width: 100, height: 50.5 });
  });

  it("preserves RGB colors for 4/8-digit hex and CSS Color 4 slash-alpha fills and strokes in svgColourGroups", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect x="0" y="0" width="20" height="20" fill="#ff000080"/>
  <rect x="25" y="0" width="20" height="20" fill="#0f0f"/>
  <rect x="50" y="0" width="20" height="20" fill="rgb(0 0 255 / 50%)"/>
  <rect x="75" y="0" width="20" height="20" fill="none" stroke="hsl(60 100% 50% / 0.5)" stroke-width="2"/>
</svg>`;
    const groups = svgColourGroups(parseSvgForImport(svg).paths);
    expect(groups.map((group) => group.colour)).toEqual(["#ff0000", "#00ff00", "#0000ff", "#ffff00"]);
  });
});
