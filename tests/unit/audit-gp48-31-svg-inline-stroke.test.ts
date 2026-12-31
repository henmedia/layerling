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
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ProjectAsset, WorkplaneShape } from "@/types/layerling";

async function saveAndOpen(shapes: WorkplaneShape[], assets: ProjectAsset[]) {
  const archive = await exportLylProject({
    projectId: "svg-inline-stroke",
    projectName: "SVG Inline Stroke",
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

describe("gp48-31: leading whitespace before stroke-width in inline style", () => {
  it("converts leading-space inline style stroke-width at 96 DPI on fresh imports and keeps 90 DPI under legacyMarkup", () => {
    const plainSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="20" y="20" width="40" height="40" fill="none" stroke="#000" style=" stroke-width: 2mm"/></svg>';
    const parsedModern = parseSvgForImport(plainSvg);
    expect((parsedModern.paths[0].userData as { style: { strokeWidth: number } }).style.strokeWidth).toBeCloseTo((2 * 96) / 25.4, 4);

    // Already-saved designs reopen with legacyMarkup: true and still read 90 DPI.
    const parsedLegacy = parseSvgForImport(plainSvg, { legacyMarkup: true });
    expect((parsedLegacy.paths[0].userData as { style: { strokeWidth: number } }).style.strokeWidth).toBeCloseTo((2 * 90) / 25.4, 4);

    // Consecutive stroke-width declarations after leading whitespace both convert at 96 DPI.
    const consecutiveSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="20" y="20" width="40" height="40" fill="none" stroke="#000" style=" stroke-width: 1mm; stroke-width: 2mm"/></svg>';
    const parsedConsecutive = parseSvgForImport(consecutiveSvg);
    expect((parsedConsecutive.paths[0].userData as { style: { strokeWidth: number } }).style.strokeWidth).toBeCloseTo((2 * 96) / 25.4, 4);

    // Physical-unit root with scaleSvgText converts leading-space inline style stroke-width to exact mm.
    const physicalSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect x="10mm" y="5mm" width="30mm" height="20mm" fill="none" stroke="#000" style=" stroke-width: 2mm"/></svg>';
    const scaled = scaleSvgText(physicalSvg, physicalSvgFactor(physicalSvg)!, true);
    const parsedScaled = parseSvgForImport(scaled);
    expect((parsedScaled.paths[0].userData as { style: { strokeWidth: number } }).style.strokeWidth).toBeCloseTo(2, 4);

    // Fresh import marks usedModernReading so modelImport keeps its mesh as json on .lyl save.
    expect(importedShapeFromSvgWithReport("leading.svg", plainSvg).usedModernReading).toBe(true);
    expect(importedShapeFromSvgWithReport("leading.svg", plainSvg, { legacyMarkup: true }).usedModernReading).toBe(false);
  });

  it("round-trips freshly imported and already-saved legacy designs through .lyl unchanged", async () => {
    const legacy = { legacyNestedSvg: true, legacyRotatedArcs: true, legacyMarkup: true };
    const plainSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="20" y="20" width="40" height="40" fill="none" stroke="#000" style=" stroke-width: 2mm"/></svg>';
    const physicalSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect x="10mm" y="5mm" width="30mm" height="20mm" fill="none" stroke="#000" style=" stroke-width: 2mm"/></svg>';

    // Already-saved legacy .lyl design keeps its exact mesh bit-for-bit on reopen.
    const oldShape = importedShapeFromSvg("legacy.svg", plainSvg, legacy);
    const oldAsset = await projectAssetFromBytes("legacy.svg", "svg", new TextEncoder().encode(plainSvg));
    const reopenedOld = await saveAndOpen(
      [{ ...oldShape, id: "old-svg", importedMesh: { ...oldShape.importedMesh!, assetId: oldAsset.id } }],
      [oldAsset],
    );
    expect(reopenedOld.importedMesh?.positions).toEqual(oldShape.importedMesh?.positions);

    // Fresh import of plainSvg stores sourceFormat "json" (because usedModernReading is true) and reopens identically.
    const freshPlain = (await importModelFiles([new File([plainSvg], "fresh.svg", { type: "image/svg+xml" })]))!;
    expect(freshPlain.failures).toEqual([]);
    expect(freshPlain.shapes[0].importedMesh?.sourceFormat).toBe("json");
    const reopenedFreshPlain = await saveAndOpen(freshPlain.shapes, freshPlain.assets);
    expect(reopenedFreshPlain.importedMesh?.positions).toEqual(freshPlain.shapes[0].importedMesh?.positions);
    expect(reopenedFreshPlain.width).toBeCloseTo(40, 2);
    expect(reopenedFreshPlain.depth).toBeCloseTo(40, 2);

    // Fresh import of physicalSvg scales and converts the leading-space inline style and reopens identically.
    const freshPhysical = (await importModelFiles([new File([physicalSvg], "phys.svg", { type: "image/svg+xml" })]))!;
    expect(freshPhysical.failures).toEqual([]);
    const reopenedFreshPhysical = await saveAndOpen(freshPhysical.shapes, freshPhysical.assets);
    expect(reopenedFreshPhysical.importedMesh?.positions).toEqual(freshPhysical.shapes[0].importedMesh?.positions);
    expect(reopenedFreshPhysical.width).toBeCloseTo(30, 2);
    expect(reopenedFreshPhysical.depth).toBeCloseTo(20, 2);
  });
});
