// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

// Importing lylProject pulls in editorMeshCore, which registers a browser Manifold loader that cannot fetch WASM in jsdom.
vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));
import { importedShapeFromSvg, importedShapeFromSvgWithReport, resolveSvgStylesAndRects } from "@/lib/svgImport";
import { importModelFiles } from "@/lib/modelImport";
import { sketchImportFromSvg } from "@/lib/svgSketch";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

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

    const rotatedCircle = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="scale(-1, 1)"><path d="M 0 0 A 10 10 30 0 1 20 0 L 10 15 Z" fill="#000"/></g></svg>`;
    const circleResult = importedShapeFromSvgWithReport("rot-arc.svg", rotatedCircle);
    expect(circleResult.skippedShapes).toBe(0);
    expect(circleResult.shape.width).toBeGreaterThan(15);
    expect(circleResult.shape.depth).toBeGreaterThan(15);
  });

  it("leaves rotation-0 arcs unchanged under flips and uniform mirror scales, and converts only rotated arcs in mixed paths", () => {
    const roundedRect = "M 4 0 H 20 A 4 4 0 0 1 24 4 V 20 A 4 4 0 0 1 20 24 H 4 A 4 4 0 0 1 0 20 V 4 A 4 4 0 0 1 4 0 Z";
    const ring = "M 20 0 A 20 20 0 1 0 -20 0 A 20 20 0 1 0 20 0 Z M 12 0 A 12 12 0 1 1 -12 0 A 12 12 0 1 1 12 0 Z";
    for (const [tf, d] of [
      ["matrix(-1 0 0 1 24 0)", roundedRect],
      ["scale(-1, 1)", ring],
      ["matrix(1 0 0 -1 0 100)", roundedRect],
      ["matrix(1.333,0,0,-1.333,0,100)", roundedRect],
    ] as const) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="${tf}"><path d="${d}" fill="#000"/></g></svg>`;
      expect(resolveSvgStylesAndRects(svg), tf).toBe(svg);
    }

    const mixed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="scale(-1, 1)"><path d="M 0 0 A 10 10 0 0 1 20 0 A 10 10 30 0 1 0 0 Z" fill="#000"/></g></svg>`;
    const rewritten = resolveSvgStylesAndRects(mixed);
    expect(rewritten).not.toBe(mixed);
    expect(rewritten).toContain("A 10 10 0 0 1 20 0");
    expect(rewritten).toContain(" C ");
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

  it("preserves id on nested <svg> and <symbol> groups so CSS #id rules still apply", () => {
    const nestedHidden = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>#hid{display:none}</style><rect x="0" y="0" width="10" height="10"/><svg id="hid" x="50" y="50" width="40" height="40"><rect width="40" height="40"/></svg></svg>`;
    const nestedResult = importedShapeFromSvgWithReport("hid-nested.svg", nestedHidden);
    expect(nestedResult.shape.width).toBeCloseTo(10, 2);
    expect(nestedResult.shape.depth).toBeCloseTo(10, 2);

    const symbolHidden = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>#s{display:none}</style><defs><symbol id="s" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol></defs><rect x="0" y="0" width="10" height="10"/><use href="#s" x="50" y="50" width="40" height="40"/></svg>`;
    const symbolResult = importedShapeFromSvgWithReport("hid-symbol.svg", symbolHidden);
    expect(symbolResult.shape.width).toBeCloseTo(10, 2);
    expect(symbolResult.shape.depth).toBeCloseTo(10, 2);
  });

  it("does not read percentage x/y offsets on nested <svg> as pixels", () => {
    const pct = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="0" y="0" width="10" height="10"/><svg x="10%" y="10%"><rect x="0" y="0" width="10" height="10"/></svg></svg>`;
    const result = importedShapeFromSvgWithReport("pct.svg", pct);
    expect(result.shape.width).toBeCloseTo(10, 2);
    expect(result.shape.depth).toBeCloseTo(10, 2);
  });

  it("reopens saved nested <svg> designs with the legacy reading while keeping viewport reading for new imports", async () => {
    const reopen = async (svg: string, read: WorkplaneShape) => {
      const asset = await projectAssetFromBytes("nested.svg", "svg", new TextEncoder().encode(svg));
      const shape: WorkplaneShape = { ...read, id: "nested", importedMesh: { ...read.importedMesh!, assetId: asset.id } };
      const restored = await importLylProject(await exportLylProject({
        projectId: "p",
        projectName: "Nested SVG",
        createdAt: 1,
        modifiedAt: 2,
        shapes: [shape],
        history: [editorHistoryEntry([shape], [])],
        historyIndex: 0,
        assets: [asset],
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
      }));
      return restored.shapes[0];
    };

    // Case 1: outer viewBox, inner <svg x="40" y="40"> without viewBox (legacy: 20x20, modern: 60x60).
    const innerOffset = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="0" y="0" width="20" height="20"/><svg x="40" y="40"><rect x="0" y="0" width="20" height="20"/></svg></svg>`;
    const oldShape1 = importedShapeFromSvg("nested.svg", innerOffset, { legacyNestedSvg: true });
    expect(oldShape1.width).toBeCloseTo(20, 2);
    expect(oldShape1.depth).toBeCloseTo(20, 2);
    const reopenedOld1 = await reopen(innerOffset, oldShape1);
    expect(reopenedOld1.importedMesh?.baseWidth).toBeCloseTo(20, 2);
    expect(reopenedOld1.importedMesh?.positions).toEqual(oldShape1.importedMesh?.positions);

    const newShape1 = importedShapeFromSvg("nested.svg", innerOffset);
    expect(newShape1.width).toBeCloseTo(60, 2);
    expect(newShape1.depth).toBeCloseTo(60, 2);
    const reopenedNew1 = await reopen(innerOffset, newShape1);
    expect(reopenedNew1.importedMesh?.baseWidth).toBeCloseTo(60, 2);
    expect(reopenedNew1.importedMesh?.positions).toEqual(newShape1.importedMesh?.positions);

    const imported1 = await importModelFiles([new File([innerOffset], "nested.svg", { type: "image/svg+xml" })]);
    expect(imported1?.failures).toEqual([]);
    expect(imported1?.shapes[0].width).toBeCloseTo(60, 2);
    const savedNew1 = await importLylProject(await exportLylProject({
      projectId: "p2",
      projectName: "New nested SVG",
      createdAt: 1,
      modifiedAt: 2,
      shapes: imported1!.shapes,
      history: [editorHistoryEntry(imported1!.shapes, [])],
      historyIndex: 0,
      assets: imported1!.assets,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    }));
    expect(savedNew1.shapes[0].importedMesh?.baseWidth).toBeCloseTo(60, 2);
    expect(savedNew1.shapes[0].importedMesh?.positions).toEqual(imported1!.shapes[0].importedMesh?.positions);

    // Case 2: <svg> inside a <symbol> (legacy: 100x100, modern: 90x90 or scaled viewport).
    const svgInSymbol = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><symbol id="sym"><svg x="0" y="0" width="90" height="90" viewBox="0 0 100 100"><rect x="0" y="0" width="100" height="100"/></svg></symbol></defs><use href="#sym"/></svg>`;
    const oldShape2 = importedShapeFromSvg("sym.svg", svgInSymbol, { legacyNestedSvg: true });
    expect(oldShape2.width).toBeCloseTo(100, 2);
    const reopenedOld2 = await reopen(svgInSymbol, oldShape2);
    expect(reopenedOld2.importedMesh?.baseWidth).toBeCloseTo(100, 2);
    expect(reopenedOld2.importedMesh?.positions).toEqual(oldShape2.importedMesh?.positions);

    const newShape2 = importedShapeFromSvg("sym.svg", svgInSymbol);
    expect(newShape2.width).toBeCloseTo(90, 2);
    const reopenedNew2 = await reopen(svgInSymbol, newShape2);
    expect(reopenedNew2.importedMesh?.baseWidth).toBeCloseTo(90, 2);
    expect(reopenedNew2.importedMesh?.positions).toEqual(newShape2.importedMesh?.positions);

    // Case 3: inner viewBox with preserveAspectRatio="none" inside enclosing outer rect (same bbox, different positions).
    const parNone = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="0" y="0" width="100" height="100"/><svg x="10" y="10" width="20" height="40" viewBox="0 0 10 10" preserveAspectRatio="none"><rect x="0" y="0" width="10" height="10"/></svg></svg>`;
    const oldShape3 = importedShapeFromSvg("par.svg", parNone, { legacyNestedSvg: true });
    const newShape3 = importedShapeFromSvg("par.svg", parNone);
    expect(newShape3.importedMesh?.positions).not.toEqual(oldShape3.importedMesh?.positions);
    const reopenedOld3 = await reopen(parNone, oldShape3);
    expect(reopenedOld3.importedMesh?.positions).toEqual(oldShape3.importedMesh?.positions);
  });
});
