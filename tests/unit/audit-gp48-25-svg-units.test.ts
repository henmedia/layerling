// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));

import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { importedShapeFromSvg, importedShapeFromSvgWithReport, parseSvgForImport } from "@/lib/svgImport";
import { physicalSvgFactor, scaleSvgText } from "@/lib/svgScale";
import { sketchImportFromSvg } from "@/lib/svgSketch";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ProjectAsset, WorkplaneShape } from "@/types/layerling";

async function bodySize(source: string) {
  const result = (await importModelFiles([new File([source], "unit.svg", { type: "image/svg+xml" })]))!;
  expect(result.failures).toEqual([]);
  const shape = result.shapes[0];
  return { width: shape.width, depth: shape.depth, result };
}

function sketchSize(source: string) {
  const { points } = sketchImportFromSvg(source);
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return {
    width: Math.max(...xs) - Math.min(...xs),
    depth: Math.max(...zs) - Math.min(...zs),
  };
}

async function saveAndOpen(shapes: WorkplaneShape[], assets: ProjectAsset[]) {
  const archive = await exportLylProject({
    projectId: "svg-units",
    projectName: "SVG Units",
    createdAt: 1,
    modifiedAt: 2,
    shapes,
    history: [editorHistoryEntry(shapes, [])],
    historyIndex: 0,
    assets,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
  return (await importLylProject(archive)).shapes[0];
}

describe("gp48-25: SVG physical units without and with viewBox (SVG spec 96 DPI)", () => {
  it.each([
    ["mm (root + element)", '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect width="50mm" height="30mm"/></svg>', 50, 30],
    ["cm (root + element)", '<svg xmlns="http://www.w3.org/2000/svg" width="5cm" height="3cm"><rect width="5cm" height="3cm"/></svg>', 50, 30],
    ["in (root + element)", '<svg xmlns="http://www.w3.org/2000/svg" width="2in" height="1in"><rect width="2in" height="1in"/></svg>', 50.8, 25.4],
    ["pt (72pt = 1in = 25.4mm)", '<svg xmlns="http://www.w3.org/2000/svg" width="72pt" height="36pt"><rect width="72pt" height="36pt"/></svg>', 25.4, 12.7],
    ["pc (6pc = 1in = 25.4mm)", '<svg xmlns="http://www.w3.org/2000/svg" width="6pc" height="3pc"><rect width="6pc" height="3pc"/></svg>', 25.4, 12.7],
    ["px under physical root (96px = 25.4mm)", '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect width="96px" height="48px"/></svg>', 25.4, 12.7],
    ["unitless path under physical root (96 DPI)", '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><path d="M0 0 H188.976378 V113.385827 H0 Z"/></svg>', 50, 30],
    ["units only on element (no root width/height, no viewBox)", '<svg xmlns="http://www.w3.org/2000/svg"><rect width="50mm" height="30mm"/></svg>', 50, 30],
    ["units only on some elements (mm + unitless CSS px)", '<svg xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="50mm" height="30mm"/><rect x="60mm" y="0" width="96" height="48"/></svg>', 85.4, 30],
    ["x/y offsets in mm", '<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="40mm"><rect x="0" y="0" width="10mm" height="10mm"/><rect x="40mm" y="20mm" width="10mm" height="10mm"/></svg>', 50, 30],
    ["circle cx/cy/r in mm and in", '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="25mm" cy="25mm" r="10mm"/></svg>', 20, 20],
    ["ellipse rx/ry in cm", '<svg xmlns="http://www.w3.org/2000/svg"><ellipse cx="2cm" cy="1.5cm" rx="1.5cm" ry="1cm"/></svg>', 30, 20],
    ["percentage rect inside physical-unit root without viewBox", '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect x="10%" y="10%" width="80%" height="80%"/></svg>', 40, 24],
    ["transform translate with mm units", '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10mm" height="10mm"/><g transform="translate(20mm, 10mm)"><rect width="30mm" height="20mm"/></g></svg>', 50, 30],
    ["transform translateX with in units", '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1in" height="1in"/><rect width="1in" height="1in" transform="translateX(1in)"/></svg>', 50.8, 25.4],
    ["transform scale(2) on mm element", '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><g transform="scale(2)"><rect width="25mm" height="15mm"/></g></svg>', 50, 30],
    ["transform unitless translate(96, 0) with 1in element", '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1in" height="1in"/><g transform="translate(96, 0)"><rect width="1in" height="1in"/></g></svg>', 50.8, 25.4],
  ])("imports at exact SVG spec size without viewBox: %s", async (_label, source, expectedWidth, expectedDepth) => {
    const body = await bodySize(source);
    expect(body.width).toBeCloseTo(expectedWidth, 2);
    expect(body.depth).toBeCloseTo(expectedDepth, 2);

    const sketch = sketchSize(source);
    expect(sketch.width).toBeCloseTo(expectedWidth, 2);
    expect(sketch.depth).toBeCloseTo(expectedDepth, 2);

    // Scaling by physicalSvgFactor is idempotent (re-importing scaled text changes nothing).
    const factor = physicalSvgFactor(source);
    expect(factor).not.toBeNull();
    const scaled = scaleSvgText(source, factor!, true);
    expect(physicalSvgFactor(scaled)).toBeNull();
  });

  it.each([
    [
      "96-DPI viewBox with mm element (50mm = 188.976378 user units, scaled by 50/188.976378 = 50mm)",
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 188.976378 113.385827"><rect width="50mm" height="30mm"/></svg>',
      50,
      30,
    ],
    [
      "custom viewBox 100x60 on 50x30mm page (1in = 96 user units * 0.5 = 48mm; 10mm = 37.7953 * 0.5 = 18.8976mm)",
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 100 60"><rect width="1in" height="10mm"/></svg>',
      48,
      (10 * 96 / 25.4) * 0.5,
    ],
    [
      "1:1 mm viewBox (width=50mm viewBox=0 0 50 30): element 10mm = 960/25.4 = 37.7953mm",
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 50 30"><rect width="10mm" height="10mm"/></svg>',
      10 * 96 / 25.4,
      10 * 96 / 25.4,
    ],
    [
      "viewBox with mixed element units and unitless (px = user unit)",
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 100 60"><rect x="0" y="0" width="50px" height="30px"/><rect x="1in" y="0" width="4" height="30"/></svg>',
      50,
      15,
    ],
    [
      "viewBox without physical root size: element 1in = 96 user units, 10mm = 37.7953 user units",
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="1in" height="10mm"/></svg>',
      96,
      10 * 96 / 25.4,
    ],
  ])("imports at exact SVG spec size with viewBox: %s", async (_label, source, expectedWidth, expectedDepth) => {
    const body = await bodySize(source);
    expect(body.width).toBeCloseTo(expectedWidth, 2);
    expect(body.depth).toBeCloseTo(expectedDepth, 2);

    const sketch = sketchSize(source);
    expect(sketch.width).toBeCloseTo(expectedWidth, 2);
    expect(sketch.depth).toBeCloseTo(expectedDepth, 2);
  });

  it("converts stroke-width in physical units at 96 DPI (attribute, inline style, and <style>)", () => {
    const attrSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect width="50mm" height="30mm" fill="none" stroke="#000" stroke-width="2mm"/></svg>';
    const scaledAttr = scaleSvgText(attrSvg, physicalSvgFactor(attrSvg)!, true);
    const parsedAttr = parseSvgForImport(scaledAttr);
    expect((parsedAttr.paths[0].userData as { style: { strokeWidth: number } }).style.strokeWidth).toBeCloseTo(2, 4);

    const styleSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect width="50mm" height="30mm" style="fill:none;stroke:#000;stroke-width:0.5in"/></svg>';
    const scaledStyle = scaleSvgText(styleSvg, physicalSvgFactor(styleSvg)!, true);
    const parsedStyle = parseSvgForImport(scaledStyle);
    expect((parsedStyle.paths[0].userData as { style: { strokeWidth: number } }).style.strokeWidth).toBeCloseTo(12.7, 4);

    const cssSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><style>.cut{fill:none;stroke:#f00;stroke-width:72pt;}</style><rect class="cut" width="50mm" height="30mm"/></svg>';
    const scaledCss = scaleSvgText(cssSvg, physicalSvgFactor(cssSvg)!, true);
    const parsedCss = parseSvgForImport(scaledCss);
    expect((parsedCss.paths[0].userData as { style: { strokeWidth: number } }).style.strokeWidth).toBeCloseTo(25.4, 4);
  });

  it("keeps saved designs bit-for-bit identical via legacyMarkup while freshly imported designs save at true size", async () => {
    const legacy = { legacyNestedSvg: true, legacyRotatedArcs: true, legacyMarkup: true };
    const noViewBox = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect width="50mm" height="30mm"/></svg>';
    const oneToOneViewBox = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 50 30"><rect width="10mm" height="10mm"/></svg>';

    for (const source of [noViewBox, oneToOneViewBox]) {
      const oldShape = importedShapeFromSvg("legacy.svg", source, legacy);
      const asset = await projectAssetFromBytes("legacy.svg", "svg", new TextEncoder().encode(source));
      const reopenedOld = await saveAndOpen(
        [{ ...oldShape, id: "old-svg", importedMesh: { ...oldShape.importedMesh!, assetId: asset.id } }],
        [asset],
      );
      expect(reopenedOld.importedMesh?.positions).toEqual(oldShape.importedMesh?.positions);

      const fresh = (await bodySize(source)).result;
      expect(fresh.shapes[0].width).not.toBeCloseTo(oldShape.width, 1);
      const reopenedFresh = await saveAndOpen(fresh.shapes, fresh.assets);
      expect(reopenedFresh.importedMesh?.positions).toEqual(fresh.shapes[0].importedMesh?.positions);
    }

    // 1:1 viewBox where physicalSvgFactor is null must set usedModernReading when element physical units are converted.
    expect(importedShapeFromSvgWithReport("one.svg", oneToOneViewBox).usedModernReading).toBe(true);
  });
});
