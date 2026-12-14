// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { scaleSvgText } from "@/lib/svgScale";
import { parseSvgForImport, svgProfilePaths } from "@/lib/svgImport";

describe("audit gp2-12: SVG length scaling and CSS Color 4 slash alpha", () => {
  it("scales leading-decimal, trailing-decimal, signed, and scientific-notation SVG lengths", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width=".5in" height="1e2mm" viewBox="0 0 10 100"><rect width="10" height="100"/></svg>`;
    const scaled = scaleSvgText(svg, 2);
    expect(scaled).toContain('width="1in"');
    expect(scaled).toContain('height="200mm"');

    const trailing = `<svg xmlns="http://www.w3.org/2000/svg" width="+10.mm" height="20.mm" viewBox="0 0 10 20"><rect width="10" height="20"/></svg>`;
    const scaledTrailing = scaleSvgText(trailing, 1.5);
    expect(scaledTrailing).toContain('width="15mm"');
    expect(scaledTrailing).toContain('height="30mm"');
  });

  it("treats CSS Color 4 zero-alpha rgb()/hsl() fills as invisible", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="20mm" height="20mm" viewBox="0 0 20 20">
      <rect x="0" y="0" width="10" height="10" fill="rgb(0 0 0 / 0)"/>
      <rect x="0" y="0" width="10" height="10" fill="hsl(120 100% 50% / 0%)"/>
      <rect x="10" y="0" width="10" height="10" fill="rgb(255 0 0 / 50%)"/>
    </svg>`;
    const parsed = parseSvgForImport(svg);
    const profiles = svgProfilePaths(parsed.paths);
    expect(profiles).toHaveLength(1);
  });
});
