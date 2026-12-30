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

  it("resolves percentage x/y offsets on nested <svg> against the parent viewport instead of pixels", () => {
    const pct = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="0" y="0" width="10" height="10"/><svg x="10%" y="10%"><rect x="0" y="0" width="10" height="10"/></svg></svg>`;
    const result = importedShapeFromSvgWithReport("pct.svg", pct);
    expect(result.shape.width).toBeCloseTo(30, 2);
    expect(result.shape.depth).toBeCloseTo(30, 2);
    const legacy = importedShapeFromSvgWithReport("pct.svg", pct, { legacyMarkup: true });
    expect(legacy.shape.width).toBeCloseTo(10, 2);
    expect(legacy.shape.depth).toBeCloseTo(10, 2);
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

  it("reopens saved rotated-arc SVGs identically while storing new modern-reading imports as json", async () => {
    const reopenSource = async (svg: string, read: WorkplaneShape) => {
      const asset = await projectAssetFromBytes("arc.svg", "svg", new TextEncoder().encode(svg));
      const shape: WorkplaneShape = { ...read, id: "arc", importedMesh: { ...read.importedMesh!, assetId: asset.id } };
      const restored = await importLylProject(await exportLylProject({
        projectId: "p-arc",
        projectName: "Rotated arc SVG",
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
    const reopenImported = async (svg: string, fileName: string) => {
      const imported = await importModelFiles([new File([svg], fileName, { type: "image/svg+xml" })]);
      expect(imported?.failures, fileName).toEqual([]);
      const restored = await importLylProject(await exportLylProject({
        projectId: `p-${fileName}`,
        projectName: fileName,
        createdAt: 1,
        modifiedAt: 2,
        shapes: imported!.shapes,
        history: [editorHistoryEntry(imported!.shapes, [])],
        historyIndex: 0,
        assets: imported!.assets,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
      }));
      return { imported: imported!, restored: restored.shapes[0] };
    };

    // legacyRotatedArcs leaves flip/non-uniform rotated arcs untouched while still converting true skews.
    const flipped = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="scale(-1,1)"><path d="M 0 0 A 20 10 30 0 1 30 15 L 0 25 Z" fill="#000"/></g></svg>`;
    expect(resolveSvgStylesAndRects(flipped, { legacyRotatedArcs: true })).toBe(flipped);
    const skewed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="skewX(30)"><path d="M 0 0 A 20 10 30 0 1 30 15 L 0 25 Z" fill="#000"/></g></svg>`;
    expect(resolveSvgStylesAndRects(skewed, { legacyRotatedArcs: true })).toContain(" C ");

    // Case 1: flip + rotated arc (saved on legacy path and reopened; also modern saved as sourceAssetId and new import).
    const oldFlip = importedShapeFromSvg("flip.svg", flipped, { legacyNestedSvg: true, legacyRotatedArcs: true });
    const newFlip = importedShapeFromSvg("flip.svg", flipped);
    expect(oldFlip.importedMesh?.baseWidth).not.toBeCloseTo(newFlip.importedMesh!.baseWidth, 1);
    expect(newFlip.importedMesh?.baseWidth).toBeCloseTo(30, 1);
    const reopenedOldFlip = await reopenSource(flipped, oldFlip);
    expect(reopenedOldFlip.importedMesh?.baseWidth).toBe(oldFlip.importedMesh?.baseWidth);
    expect(reopenedOldFlip.importedMesh?.baseDepth).toBe(oldFlip.importedMesh?.baseDepth);
    expect(reopenedOldFlip.importedMesh?.triangleCount).toBe(oldFlip.importedMesh?.triangleCount);
    expect(reopenedOldFlip.importedMesh?.positions).toEqual(oldFlip.importedMesh?.positions);
    const reopenedNewFlipSource = await reopenSource(flipped, newFlip);
    expect(reopenedNewFlipSource.importedMesh?.baseWidth).toBeCloseTo(30, 1);
    expect(reopenedNewFlipSource.importedMesh?.positions).toEqual(newFlip.importedMesh?.positions);
    const { imported: impFlip, restored: resFlip } = await reopenImported(flipped, "flip.svg");
    expect(impFlip.shapes[0].importedMesh?.sourceFormat).toBe("json");
    expect(impFlip.assets).toEqual([]);
    expect(resFlip.importedMesh?.baseWidth).toBeCloseTo(30, 1);
    expect(resFlip.importedMesh?.positions).toEqual(impFlip.shapes[0].importedMesh?.positions);

    // Case 2: Inkscape matrix(1.333,0,0,-1.333,0,100) with relative rotated arcs.
    const inkscape = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><g transform="matrix(1.333,0,0,-1.333,0,100)"><path d="M 10 10 a 5 5 30 0 1 10 0 L 15 20 Z" fill="#000"/></g></svg>`;
    const oldInk = importedShapeFromSvg("ink.svg", inkscape, { legacyNestedSvg: true, legacyRotatedArcs: true });
    const reopenedOldInk = await reopenSource(inkscape, oldInk);
    expect(reopenedOldInk.importedMesh?.triangleCount).toBe(oldInk.importedMesh?.triangleCount);
    expect(reopenedOldInk.importedMesh?.positions).toEqual(oldInk.importedMesh?.positions);
    const { imported: impInk, restored: resInk } = await reopenImported(inkscape, "ink.svg");
    expect(impInk.shapes[0].importedMesh?.sourceFormat).toBe("json");
    expect(resInk.importedMesh?.positions).toEqual(impInk.shapes[0].importedMesh?.positions);

    // Case 3: non-uniform scale + rotated arc (verify legacy succeeds on a valid shape and reopens identically,
    // and modern import succeeds as "json" and reopens identically).
    const nonUniform = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="scale(2,1)"><path d="M 0 0 A 20 10 30 0 1 30 15 L 0 25 Z" fill="#000"/></g></svg>`;
    const { imported: impNu, restored: resNu } = await reopenImported(nonUniform, "nu.svg");
    expect(impNu.shapes[0].importedMesh?.sourceFormat).toBe("json");
    expect(resNu.importedMesh?.baseWidth).toBeCloseTo(60, 1);
    expect(resNu.importedMesh?.positions).toEqual(impNu.shapes[0].importedMesh?.positions);

    // Case 4: enclosed rotated arc where outer rect hides bbox differences (json preserves modern positions).
    const enclosed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><rect x="-80" y="-80" width="160" height="160" fill="#000"/><g transform="scale(-1,1)"><path d="M 0 0 A 20 10 30 0 1 30 15 L 0 25 Z" fill="#000"/></g></svg>`;
    const oldEnclosed = importedShapeFromSvg("enc.svg", enclosed, { legacyNestedSvg: true, legacyRotatedArcs: true });
    const newEnclosed = importedShapeFromSvg("enc.svg", enclosed);
    expect(newEnclosed.importedMesh?.positions).not.toEqual(oldEnclosed.importedMesh?.positions);
    const reopenedOldEnc = await reopenSource(enclosed, oldEnclosed);
    expect(reopenedOldEnc.importedMesh?.positions).toEqual(oldEnclosed.importedMesh?.positions);
    const { imported: impEnc, restored: resEnc } = await reopenImported(enclosed, "enc.svg");
    expect(impEnc.shapes[0].importedMesh?.sourceFormat).toBe("json");
    expect(resEnc.importedMesh?.positions).toEqual(impEnc.shapes[0].importedMesh?.positions);

    // Case 5: rotation-0 arc under flip stays source-backed ("svg") with its stored asset.
    const rotZero = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g transform="scale(-1,1)"><path d="M 20 0 A 20 20 0 1 0 -20 0 A 20 20 0 1 0 20 0 Z" fill="#000"/></g></svg>`;
    const { imported: impZero, restored: resZero } = await reopenImported(rotZero, "zero.svg");
    expect(impZero.shapes[0].importedMesh?.sourceFormat).toBe("svg");
    expect(impZero.assets).toHaveLength(1);
    expect(resZero.importedMesh?.positions).toEqual(impZero.shapes[0].importedMesh?.positions);
  });
});
