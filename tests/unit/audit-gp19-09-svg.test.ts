// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { importModelFiles } from "@/lib/modelImport";
import { sketchImportFromSvg } from "@/lib/svgSketch";

describe("audit gp19-09: foreign SVG files", () => {
  it("keeps rotated elliptical arcs sound under non-uniform scale and mirror transforms", () => {
    const arcPath = '<path d="M 0 0 A 20 10 45 0 1 30 15 L 0 25 Z" fill="#000"/>';
    for (const [tf, expectedW, expectedD] of [
      ["scale(2, 1)", 60, 29.287],
      ["scale(1, -1)", 30, 29.287],
      ["scale(-1, 1)", 30, 29.287],
    ] as const) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="${tf}">${arcPath}</g></svg>`;
      const result = importedShapeFromSvgWithReport("arc.svg", svg);
      expect(result.skippedShapes, tf).toBe(0);
      expect(result.shape.width, tf).toBeCloseTo(expectedW, 1);
      expect(result.shape.depth, tf).toBeCloseTo(expectedD, 1);
    }
  });

  it("applies physical units when <use xlink:href> omits xmlns:xlink", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1in" height="1in" viewBox="0 0 96 96"><defs><rect id="r" width="96" height="96"/></defs><use xlink:href="#r"/></svg>`;
    const imported = await importModelFiles([new File([svg], "inch-use.svg", { type: "image/svg+xml" })]);
    expect(imported?.failures).toEqual([]);
    expect(imported?.shapes[0].width).toBeCloseTo(25.4, 2);
    expect(imported?.shapes[0].depth).toBeCloseTo(25.4, 2);

    const sketch = sketchImportFromSvg(svg);
    const xs = sketch.points.map((p) => p.x);
    const zs = sketch.points.map((p) => p.z);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(25.4, 2);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(25.4, 2);
  });

  it("applies x, y, width, height, and viewBox of nested <svg> elements inline and via <use>", () => {
    const inline = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="0" y="0" width="20" height="20"/><svg x="50" y="50" width="40" height="40" viewBox="0 0 10 10"><rect x="0" y="0" width="10" height="10"/></svg></svg>`;
    const inlineResult = importedShapeFromSvgWithReport("nested.svg", inline);
    expect(inlineResult.shape.width).toBeCloseTo(90, 2);
    expect(inlineResult.shape.depth).toBeCloseTo(90, 2);

    const viaUse = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><svg id="sub" width="40" height="40" viewBox="0 0 10 10"><rect x="0" y="0" width="10" height="10"/></svg></defs><use href="#sub" x="50" y="50"/></svg>`;
    const useResult = importedShapeFromSvgWithReport("nested-use.svg", viaUse);
    expect(useResult.shape.width).toBeCloseTo(40, 2);
    expect(useResult.shape.depth).toBeCloseTo(40, 2);
  });
});
