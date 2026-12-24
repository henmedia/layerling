import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { JSDOM } from "jsdom";
(globalThis as unknown as { DOMParser: unknown }).DOMParser = new JSDOM("").window.DOMParser;
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { importedColourShapesFromSvg, importedShapeFromSvgWithReport, type SvgReadOptions } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10" width="40mm" height="10mm">${body}</svg>`;
let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;
beforeAll(async () => { runtime = await getManifoldRuntime(); });

const areaOf = (shape: WorkplaneShape) => {
  const solid = shapeToManifoldSolid(runtime, shape, [])!;
  expect(solid.status()).toBe("NoError");
  const area = solid.volume() / shape.height;
  solid.delete();
  return area;
};
const read = (body: string, options: SvgReadOptions = {}) => {
  const report = importedShapeFromSvgWithReport("a.svg", svg(body), options);
  return { area: areaOf(report.shape), modern: report.usedModernReading, skipped: report.skippedShapes };
};

/*
 * The mesh of an SVG took a hole that shares a corner with its outline for a solid of its own, and the hole was filled:
 * 400 instead of 374 mm2. New files are read with the hole; a saved design reads its file as before.
 */
describe("an SVG hole that shares a corner with its outline (gp33-83)", () => {
  it.each([
    ["even-odd", `<path fill-rule="evenodd" d="M0 0H40V10H0Z M0 0L12 2L10 6Z"/>`],
    ["drawn the other way round", `<path d="M0 0H40V10H0Z M0 0L10 6L12 2Z"/>`],
    ["begun in another corner", `<path d="M40 0V10H0V0Z M10 6L12 2L0 0Z"/>`],
  ])("%s: is cut out", (_name, body) => {
    const now = read(body);
    expect(now.area).toBeCloseTo(374, 0);
    expect(now).toMatchObject({ modern: true, skipped: 0 });
    // The body a saved design had, and keeps.
    const saved = read(body, { legacyNestedSvg: true, legacyRotatedArcs: true, legacyMarkup: true });
    expect(saved.area).toBeCloseTo(400, 0);
  });

  it("what the fill rule does not cut out stays whole", () => {
    expect(read(`<path d="M0 0H40V10H0Z M0 0L12 2L10 6Z"/>`).area).toBeCloseTo(400, 0);
  });

  it("a filled path of its own inside another is read as the same path free in it", () => {
    // Every outline inside another is a hole of it, whatever path it is in; the corner makes no difference any more.
    expect(read(`<path d="M0 0H40V10H0Z"/><path d="M1 1L13 3L11 7Z"/>`).area).toBeCloseTo(374, 0);
    expect(read(`<path d="M0 0H40V10H0Z"/><path d="M0 0L12 2L10 6Z"/>`).area).toBeCloseTo(374, 0);
    expect(read(`<path d="M0 0H40V10H0Z"/><path d="M0 0L12 2L10 6Z"/>`, { legacyMarkup: true }).area).toBeCloseTo(400, 0);
  });

  it("outlines beside each other, along a side and in two corners are read as before", () => {
    for (const [body, area] of [
      [`<path d="M0 0H20V5H0Z M20 5H40V10H20Z"/>`, 200],
      [`<path fill-rule="evenodd" d="M0 0H40V10H0Z M0 2H10V8H0Z"/>`, null],
      [`<path fill-rule="evenodd" d="M0 0H40V10H0Z M0 0L20 4L40 0L20 8Z"/>`, null],
    ] as const) {
      const now = read(body);
      const before = read(body, { legacyMarkup: true });
      expect(now).toEqual(before);
      if (area !== null) expect(now.area).toBeCloseTo(area, 0);
    }
  });

  it("in a drawing of several colours too", () => {
    const source = svg(`<path fill="#ff0000" fill-rule="evenodd" d="M0 0H20V10H0Z M0 0L12 2L10 6Z"/><path fill="#0000ff" d="M25 0H40V10H25Z"/>`);
    const parts = importedColourShapesFromSvg("a.svg", source, importedShapeFromSvgWithReport("a.svg", source))!.parts;
    expect(parts.map((part) => Math.round(areaOf(part.shape)))).toEqual([174, 150]);
  });
});
