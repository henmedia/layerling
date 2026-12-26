// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sketchImportFromSvg, SvgSketchImportError } from "@/lib/svgSketch";

describe("Audit gp35-67: SVG sketch extreme coordinate centering", () => {
  it("centers large offset coordinates without overflowing (min + max) / 2 to Infinity", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M 1e308 1e308 L 1.2e308 1e308 L 1.2e308 1.2e308 L 1e308 1.2e308 Z" fill="#000"/></svg>`;
    const result = sketchImportFromSvg(svg);
    expect(result.points.length).toBeGreaterThanOrEqual(4);
    for (const point of result.points) {
      expect(Number.isFinite(point.x)).toBe(true);
      expect(Number.isFinite(point.z)).toBe(true);
    }
    const xs = result.points.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0);
  });

  it("rejects spans whose width or depth overflows double precision instead of emitting Infinity", () => {
    const overflowSpan = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M -1e308 0 L 1e308 0 L 1e308 1e307 L -1e308 1e307 Z" fill="#000"/></svg>`;
    let caught: unknown;
    try {
      sketchImportFromSvg(overflowSpan);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(SvgSketchImportError);
    expect((caught as SvgSketchImportError).code).toBe("invalid");
  });

  it("keeps ordinary SVG sketch centering unchanged", () => {
    const normal = `<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="20mm" viewBox="0 0 40 20"><rect x="10" y="5" width="20" height="10"/></svg>`;
    const result = sketchImportFromSvg(normal, { center: { x: 5, z: -3 } });
    const xs = result.points.map((p) => p.x);
    const zs = result.points.map((p) => p.z);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(5, 6);
    expect((Math.min(...zs) + Math.max(...zs)) / 2).toBeCloseTo(-3, 6);
  });
});
