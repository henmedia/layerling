// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { buildSvgExtrusionFromPaths, parseSvgForImport } from "@/lib/svgImport";

describe("Audit gp13-02: closed-stroke compound SVG paths keep inner holes", () => {
  it("cuts a same-winding inner hole in a fill=none stroked compound path as before r187", () => {
    const strokedWasher = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path fill="none" stroke="#000" stroke-width="2"
            d="M 0 0 L 100 0 L 100 100 L 0 100 Z M 20 20 L 80 20 L 80 80 L 20 80 Z"/>
    </svg>`;
    const { analysis } = buildSvgExtrusionFromPaths(parseSvgForImport(strokedWasher).paths);
    // Outer 100x100 minus inner 60x60 = 6400 area * 4 mm depth = 25600 (not 40000 solid).
    expect(analysis.volume).toBeCloseTo(25600, 1);
    expect(analysis.boundaryEdges).toBe(0);
  });

  it("still respects explicit fill-rule=nonzero on a filled compound path", () => {
    const filledNonzero = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path fill="#000" fill-rule="nonzero"
            d="M 0 0 L 100 0 L 100 100 L 0 100 Z M 20 20 L 80 20 L 80 80 L 20 80 Z"/>
    </svg>`;
    const { analysis } = buildSvgExtrusionFromPaths(parseSvgForImport(filledNonzero).paths);
    expect(analysis.volume).toBeCloseTo(40000, 1);
  });
});
