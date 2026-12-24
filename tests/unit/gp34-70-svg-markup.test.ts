// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

// Importing lylProject pulls in editorMeshCore, which registers a browser Manifold loader that cannot fetch WASM in jsdom.
vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { importedShapeFromSvg, importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { withReadableSvgMarkup } from "@/lib/svgMarkup";
import { physicalSvgFactor, scaleSvgText } from "@/lib/svgScale";
import { sketchImportFromSvg } from "@/lib/svgSketch";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ProjectAsset, WorkplaneShape } from "@/types/layerling";

const svg = (body: string, attributes = 'viewBox="0 0 200 200"') => `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`;
const size = (source: string) => {
  const { width, depth } = importedShapeFromSvg("a.svg", source);
  return [Number(width.toFixed(4)), Number(depth.toFixed(4))];
};
const saveAndOpen = async (shapes: WorkplaneShape[], assets: ProjectAsset[]) => (await importLylProject(await exportLylProject({
  projectId: "p", projectName: "SVG", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets,
  workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
}))).shapes[0];
const imported = async (source: string, options = {}) => {
  const result = (await importModelFiles([new File([source], "a.svg", { type: "image/svg+xml" })], options))!;
  expect(result.failures).toEqual([]);
  return result;
};

describe("gp34-70: valid SVG markup that was refused, scrambled or left unread", () => {
  it.each([
    ["a comma and a blank", "0, 0, 20, 0, 20, 10, 0, 10"],
    ["a comma and a blank within a pair", "0, 0 20, 0 20, 10 0, 10"],
    ["a blank before the comma", "0 ,0 20 ,0 20 ,10 0 ,10"],
    ["two blanks", "0  0  20  0  20  10  0  10"],
    ["a large E", "0,0 2E1,0 2E1,1E1 0,1E1"],
    ["nothing before a sign", "0,0 20-0 20,10-0,10"],
    ["a dot without decimals", "0.,0. 20.,0. 20.,10. 0.,10."],
  ])("reads the points of a polygon written with %s", (_name, points) => {
    const source = svg(`<polygon points="${points}"/>`);
    expect(size(source)).toEqual([20, 10]);
    expect(cadSketchRegions(sketchImportFromSvg(source))).toHaveLength(1);
  });

  it.each([
    ["translate(10, 0), scale(3)", 30],
    ["translate(10,0) , scale(3)", 30],
    ["scale (3)", 30],
    ["translate (5 5)\n  rotate (90)", 10],
  ])("carries out the transform %s", (transform, width) => {
    expect(size(svg(`<rect width="10" height="10" transform="${transform}"/>`))[0]).toBeCloseTo(width, 3);
  });

  it.each(['<path d=" "/>', '<path d="Z"/>', '<g display="none"><path d="z"/></g>', '<path d="L 5 5"/>'])("reads the rest of a drawing with %s", (empty) => {
    expect(size(svg(`${empty}<rect width="10" height="8"/>`))).toEqual([10, 8]);
  });

  it("reads the same written with character references", () => {
    expect(size(svg('<polygon points="0, 0&#10;20, 0&#10;20, 10&#x0A;0, 10"/>'))).toEqual([20, 10]);
    expect(size(svg('<rect width="10" height="10" transform="translate(10,0)&#44;scale(3)"/>'))).toEqual([30, 30]);
    expect(size(svg('<rect width="100&#37;" height="100&#37;"/>', 'viewBox="0 0 20 10"'))).toEqual([20, 10]);
    const plain = svg('<rect id="a&#38;b" width="20" height="10"/>');
    expect(withReadableSvgMarkup(plain)).toEqual({ source: plain, changed: false });
  });

  it("gives markup the loader reads right back letter by letter", () => {
    const source = svg('<g transform="translate(10,0) scale(3)"><polygon points="0,0 20,0 20,10"/><polyline points="0 0 1e1 0 5 5"/><path d=""/><path d="m0 0h5v5z"/></g>', 'width="100%" height="100%" viewBox="0 0 200 200"');
    expect(withReadableSvgMarkup(source)).toEqual({ source, changed: false });
  });
});

describe("gp34-70: percentages and the page's size", () => {
  it("takes a percentage of the page, not as so many units", () => {
    expect(size(svg('<rect width="100%" height="100%"/>', 'viewBox="0 0 20 10"'))).toEqual([20, 10]);
    expect(size(svg('<rect width="100%" height="50%"/>', 'width="40" height="30"'))).toEqual([40, 15]);
    expect(size(svg('<rect width="20" height="10" rx="50%"/>', 'viewBox="0 0 20 10"'))).toEqual([20, 10]);
    expect(size(svg('<circle cx="50%" cy="50%" r="50%"/>', 'viewBox="0 0 20 20"'))[0]).toBeCloseTo(20, 3);
    // Of the nested page where the element lies in one.
    expect(size(svg('<svg width="40" height="40" viewBox="0 0 10 10"><rect width="100%" height="50%"/></svg>'))).toEqual([40, 20]);
  });

  it("leaves a percentage in a template alone: which page it is of shows only where the template is used", () => {
    const rect = '<rect id="r" width="100%" height="100%"/>';
    const nested = (inside: string) => `<svg width="100" height="100" viewBox="0 0 100 100">${inside}</svg>`;
    const small = 'viewBox="0 0 20 20"';
    expect(size(svg(`<defs>${rect}</defs>${nested('<use href="#r"/>')}`, small))).toEqual([100, 100]);
    expect(size(svg(`<symbol id="s" viewBox="0 0 100 100"><use href="#r"/></symbol><defs>${rect}</defs><use href="#s" width="100" height="100"/>`, small))).toEqual([100, 100]);
    expect(size(svg(`<symbol id="s" viewBox="0 0 100 100">${rect}</symbol><use href="#s" width="100" height="100"/>`, small))).toEqual([100, 100]);
    // A drawn element taken as a template on another page as well.
    expect(size(svg(`<g display="none">${rect}</g>${nested('<use href="#r"/>')}`, small))).toEqual([100, 100]);
    // A <use> of nothing takes nothing.
    expect(size(svg('<symbol id="s" viewBox="0 0 10 10"/><use href="#"/><rect width="100%" height="50%"/>', small))).toEqual([20, 10]);
    // A size typed for the import goes the same way.
    expect(size(scaleSvgText(svg(`<defs>${rect}</defs>${nested('<use href="#r"/>')}`, small), 1, true))).toEqual([100, 100]);
  });

  it.each(["clipPath", "mask", "pattern", "marker"])("does not count a percentage in a %s as another reading", (holder) => {
    for (const source of [
      svg(`<defs><${holder} id="c"><rect width="100%" height="100%"/></${holder}></defs><rect width="20" height="10"/>`),
      svg(`<${holder} id="c"><rect width="100%" height="100%"/></${holder}><rect width="20" height="10"/>`),
    ]) expect(withReadableSvgMarkup(source)).toEqual({ source, changed: false });
  });

  it("takes the size of a <use> in percent of its page", () => {
    const symbol = '<symbol id="s" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol>';
    expect(size(svg(`${symbol}<use href="#s" width="50%" height="50%"/>`, 'viewBox="0 0 40 40"'))).toEqual([20, 20]);
  });

  it("keeps the percentage's size when the drawing is scaled, by its page or by a typed width", async () => {
    const source = svg('<rect width="100%" height="100%"/>', 'width="40mm" height="20mm" viewBox="0 0 20 10"');
    expect((await imported(source)).shapes[0].width).toBeCloseTo(40, 4);
    expect((await imported(source, { svgWidth: 60 })).shapes[0].width).toBeCloseTo(60, 4);
    expect(size(scaleSvgText(source, 2, true))).toEqual([40, 20]);
    const xs = sketchImportFromSvg(source).points.map((point) => point.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(40, 4);
  });

  it("fits a page of other proportions as a viewer does, and reads picas", () => {
    const page = (attributes: string) => svg('<rect width="100" height="100"/>', attributes);
    expect(physicalSvgFactor(page('width="100mm" height="50mm" viewBox="0 0 100 100"'))).toBeCloseTo(0.5, 9);
    expect(physicalSvgFactor(page('width="50mm" height="100mm" viewBox="0 0 100 100"'))).toBeCloseTo(0.5, 9);
    expect(physicalSvgFactor(page('width="50mm" height="100mm" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"'))).toBeNull();
    expect(physicalSvgFactor(page('width="50mm" height="100mm" viewBox="0 0 100 100" preserveAspectRatio="none"'))).toBeCloseTo(0.5, 9);
    expect(physicalSvgFactor(page('width="6pc" viewBox="0 0 100 100"'))).toBeCloseTo(0.254, 9);
    // A size rounded to whole millimetres is no other proportion: the width counts, as before.
    expect(physicalSvgFactor(page('width="50mm" height="33mm" viewBox="0 0 100 66.3"'))).toBe(0.5);
  });

  it("moves a nested <svg> by its own transform on the page, not in its viewBox's units", () => {
    const nested = '<rect width="10" height="10"/><svg width="100" height="100" viewBox="0 0 10 10" transform="translate(50 0)"><rect width="10" height="10"/></svg>';
    expect(size(svg(nested))).toEqual([150, 100]);
  });
});

describe("gp34-70: designs saved before open as they were", () => {
  const legacy = { legacyNestedSvg: true, legacyRotatedArcs: true, legacyMarkup: true };
  it.each([
    ["a transform with a comma", svg('<rect width="10" height="10" transform="translate(10, 0), scale(3)"/>')],
    ["a dropped polygon", svg('<rect width="10" height="10"/><polygon points="0, 0, 40, 0, 40, 40"/>')],
    ["a percentage", svg('<rect width="100%" height="100%"/>', 'viewBox="0 0 20 10"')],
  ])("%s", async (_name, source) => {
    const old = importedShapeFromSvg("a.svg", source, legacy);
    const asset = await projectAssetFromBytes("a.svg", "svg", new TextEncoder().encode(source));
    const reopened = await saveAndOpen([{ ...old, id: "old", importedMesh: { ...old.importedMesh!, assetId: asset.id } }], [asset]);
    expect(reopened.importedMesh?.positions).toEqual(old.importedMesh?.positions);
    // A new import carries what it was read as.
    const fresh = await imported(source);
    expect(fresh.shapes[0].importedMesh?.positions).not.toEqual(old.importedMesh?.positions);
    expect((await saveAndOpen(fresh.shapes, fresh.assets)).importedMesh?.positions).toEqual(fresh.shapes[0].importedMesh?.positions);
  });

  it("a file refused before opens again after it was saved", async () => {
    const source = svg('<path d="Z"/><rect width="10" height="8"/>');
    expect(() => importedShapeFromSvg("a.svg", source, legacy)).toThrow();
    const fresh = await imported(source);
    expect((await saveAndOpen(fresh.shapes, fresh.assets)).width).toBeCloseTo(10, 4);
    expect(importedShapeFromSvgWithReport("a.svg", source).usedModernReading).toBe(true);
  });
});
