// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));

import { importedShapeFromSvg, importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { withReadableSvgMarkup } from "@/lib/svgMarkup";
import { physicalSvgFactor, scaleSvgText } from "@/lib/svgScale";
import { sketchImportFromSvg } from "@/lib/svgSketch";

const sizeOf = (source: string) => {
  const report = importedShapeFromSvgWithReport("test.svg", source);
  return {
    width: Number(report.shape.width.toFixed(4)),
    depth: Number(report.shape.depth.toFixed(4)),
    modern: report.usedModernReading,
  };
};

describe("audit gp44-03: SVG percentage lengths in <defs>, <symbol>, <use> and nested <svg>", () => {
  it("resolves percentage lengths inside <defs> templates expanded by <use>", () => {
    const rectInDefs = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <defs><rect id="r" width="50%" height="50%"/></defs>
      <use href="#r"/>
    </svg>`;
    expect(sizeOf(rectInDefs)).toEqual({ width: 100, depth: 50, modern: true });

    const circleInDefs = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs><circle id="c" cx="50%" cy="50%" r="25%"/></defs>
      <use href="#c"/>
    </svg>`;
    expect(sizeOf(circleInDefs).width).toBeCloseTo(100, 2);
    expect(sizeOf(circleInDefs).depth).toBeCloseTo(100, 2);
    expect(sizeOf(circleInDefs).modern).toBe(true);
  });

  it("resolves percentage lengths inside <symbol viewBox> before unwrapping", () => {
    const symFull = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <symbol id="s" viewBox="0 0 20 20"><rect width="100%" height="100%"/></symbol>
      <use href="#s" width="100" height="100"/>
    </svg>`;
    expect(sizeOf(symFull)).toEqual({ width: 100, depth: 100, modern: true });

    const symHalf = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <symbol id="s" viewBox="0 0 20 10"><rect width="50%" height="50%"/></symbol>
      <use href="#s" width="80" height="40"/>
    </svg>`;
    expect(sizeOf(symHalf)).toEqual({ width: 40, depth: 20, modern: true });

    const useInSym = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs><rect id="dot" width="10" height="10"/></defs>
      <symbol id="s" viewBox="0 0 40 40"><use href="#dot" x="0" y="0"/><use href="#dot" x="50%" y="50%"/></symbol>
      <use href="#s" width="80" height="80"/>
    </svg>`;
    expect(sizeOf(useInSym)).toEqual({ width: 60, depth: 60, modern: true });
  });

  it("resolves percentage box attributes on nested <svg> and <symbol> referenced by <use>", () => {
    const nestedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <svg x="10%" y="10%" width="50%" height="50%" viewBox="0 0 10 10" preserveAspectRatio="none">
        <rect width="10" height="10"/>
      </svg>
    </svg>`;
    expect(sizeOf(nestedSvg)).toEqual({ width: 100, depth: 50, modern: true });

    const symPctSize = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <symbol id="s" width="50%" height="50%" viewBox="0 0 10 10" preserveAspectRatio="none">
        <rect width="10" height="10"/>
      </symbol>
      <use href="#s"/>
    </svg>`;
    expect(sizeOf(symPctSize)).toEqual({ width: 100, depth: 50, modern: true });
  });

  it("resolves <defs> percentages against the nested <svg> viewport where <use> places them", () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
      <defs><rect id="r" width="50%" height="50%"/></defs>
      <svg width="80" height="40" viewBox="0 0 80 40"><use href="#r"/></svg>
    </svg>`;
    expect(sizeOf(source)).toEqual({ width: 40, depth: 20, modern: true });
  });

  it("does not double-scale <defs> templates when scaling by physical units or typed width", () => {
    const rootUse = `<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="20mm" viewBox="0 0 200 100">
      <defs><rect id="r" width="50%" height="50%"/></defs>
      <use href="#r"/>
    </svg>`;
    const factor = physicalSvgFactor(rootUse)!;
    expect(factor).toBeCloseTo(0.2, 6);
    const scaled = scaleSvgText(rootUse, factor, true);
    expect(sizeOf(scaled).width).toBeCloseTo(20, 3);
    expect(sizeOf(scaled).depth).toBeCloseTo(10, 3);

    const sketch = sketchImportFromSvg(rootUse);
    const xs = sketch.points.map((p) => p.x);
    const zs = sketch.points.map((p) => p.z);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(20, 3);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(10, 3);

    const nestedUse = `<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="20mm" viewBox="0 0 200 100">
      <defs><rect id="r" width="50%" height="50%"/></defs>
      <svg width="80" height="40" viewBox="0 0 80 40"><use href="#r"/></svg>
    </svg>`;
    const scaledNested = scaleSvgText(nestedUse, physicalSvgFactor(nestedUse)!, true);
    expect(sizeOf(scaledNested).width).toBeCloseTo(8, 3);
    expect(sizeOf(scaledNested).depth).toBeCloseTo(4, 3);
  });

  it("keeps legacyMarkup reading unchanged for saved designs and leaves non-rendered holders untouched", () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <defs><rect id="r" width="50%" height="50%"/></defs>
      <use href="#r"/>
    </svg>`;
    const legacy = importedShapeFromSvg("old.svg", source, { legacyNestedSvg: true, legacyRotatedArcs: true, legacyMarkup: true });
    expect(legacy.width).toBeCloseTo(50, 3);
    expect(legacy.depth).toBeCloseTo(50, 3);

    const rootPctOnly = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 200 200"><rect width="10" height="10"/></svg>`;
    expect(withReadableSvgMarkup(rootPctOnly)).toEqual({ source: rootPctOnly, changed: false });
  });
});
