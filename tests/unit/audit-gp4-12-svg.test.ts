// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { parseSvgForImport, svgColourGroups, withSvgNamespace } from "@/lib/svgImport";
import { svgUnitInMm } from "@/lib/toolInsert";

describe("Audit gp4-12: the root <svg> tag behind a comment that names one", () => {
  it("withSvgNamespace gives the real root its namespace, not a tag inside a comment", () => {
    const svg = `<!-- drawn as <svg> by hand -->
<svg width="10" height="10" viewBox="0 0 10 10"><rect width="4" height="4" style="fill:#ff0000"/></svg>`;
    const fixed = withSvgNamespace(svg);
    expect(fixed).toContain('<!-- drawn as <svg> by hand -->');
    expect(fixed).toContain('<svg xmlns="http://www.w3.org/2000/svg" width="10"');
  });

  it("an SVG 2 <use href> behind such a comment still parses (xmlns:xlink lands on the real root)", () => {
    const svg = `<!-- copy of <svg> icon -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10">
  <defs><rect id="a" width="5" height="5" fill="#00ff00"/></defs>
  <use href="#a"/>
  <use href="#a" x="10"/>
</svg>`;
    const parsed = parseSvgForImport(svg);
    expect(svgColourGroups(parsed.paths).map((group) => group.colour)).toEqual(["#00ff00"]);
  });
});

describe("Audit gp4-12: tool insert SVG unit", () => {
  it("reads width, not stroke-width, on the root", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" stroke-width="2" width="100mm" height="50mm" viewBox="0 0 200 100"></svg>`;
    expect(svgUnitInMm(svg)).toBeCloseTo(0.5, 9);
  });

  it("skips an <svg> tag inside a comment", () => {
    const svg = `<!-- <svg width="1in" viewBox="0 0 1 1"> -->
<svg xmlns="http://www.w3.org/2000/svg" width="100mm" viewBox="0 0 200 100"></svg>`;
    expect(svgUnitInMm(svg)).toBeCloseTo(0.5, 9);
  });
});
