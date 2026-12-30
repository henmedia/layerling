// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));

import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { importedShapeFromSvg, importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { physicalSvgFactor, scaleSvgText } from "@/lib/svgScale";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ProjectAsset, WorkplaneShape } from "@/types/layerling";

async function saveAndOpen(shapes: WorkplaneShape[], assets: ProjectAsset[]) {
  const archive = await exportLylProject({
    projectId: "svg-scale-wrapper-reopen",
    projectName: "SVG Scale Wrapper Reopen",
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
  return importLylProject(archive);
}

describe("gp48-27: scaled SVG with g CSS rule reopens identically from .lyl", () => {
  it.each([
    [
      "viewBox-less physical-unit SVG with g { fill: none }",
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><style>g { fill: none; }</style><rect width="50mm" height="30mm"/></svg>',
      50,
      30,
    ],
    [
      "viewBox physical-unit SVG with g { fill: none }",
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 100 60"><style>g { fill: none; }</style><rect width="40" height="20"/></svg>',
      20,
      10,
    ],
    [
      "viewBox physical-unit SVG with g { display: none }",
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 100 60"><style>g { display: none; }</style><rect width="40" height="20"/></svg>',
      20,
      10,
    ],
  ])("round-trips through .lyl save and reopen: %s", async (_label, source, expectedWidth, expectedDepth) => {
    const imported = await importModelFiles([new File([source], "scaled.svg", { type: "image/svg+xml" })]);
    expect(imported).not.toBeNull();
    expect(imported!.failures).toEqual([]);
    expect(imported!.shapes).toHaveLength(1);
    const shape = imported!.shapes[0];
    expect(shape.width).toBeCloseTo(expectedWidth, 2);
    expect(shape.depth).toBeCloseTo(expectedDepth, 2);

    const reopened = await saveAndOpen(imported!.shapes, imported!.assets);
    expect(reopened.shapes).toHaveLength(1);
    expect(reopened.shapes[0].width).toBeCloseTo(expectedWidth, 2);
    expect(reopened.shapes[0].depth).toBeCloseTo(expectedDepth, 2);
    expect(reopened.shapes[0].importedMesh?.positions.length).toBeGreaterThan(0);
  });

  it("round-trips user-scaled plain SVG with g { fill: none } through .lyl", async () => {
    const source = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><style>g { fill: none; }</style><rect width="40" height="20"/></svg>';
    const imported = await importModelFiles([new File([source], "plain.svg", { type: "image/svg+xml" })], { svgWidth: 80 });
    expect(imported).not.toBeNull();
    expect(imported!.failures).toEqual([]);
    expect(imported!.shapes[0].width).toBeCloseTo(80, 2);
    expect(imported!.shapes[0].depth).toBeCloseTo(40, 2);

    const reopened = await saveAndOpen(imported!.shapes, imported!.assets);
    expect(reopened.shapes[0].width).toBeCloseTo(80, 2);
    expect(reopened.shapes[0].depth).toBeCloseTo(40, 2);
  });

  it("still applies g { fill: none } to a real <g> inside a scaled SVG in legacy mode", () => {
    const source = '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 100 60"><style>g { fill: none; }</style><rect x="0" y="0" width="40" height="20"/><g><rect x="50" y="0" width="40" height="20"/></g></svg>';
    const factor = physicalSvgFactor(source)!;
    const scaled = scaleSvgText(source, factor, true);

    const fresh = importedShapeFromSvgWithReport("mixed.svg", scaled);
    const legacy = importedShapeFromSvg("mixed.svg", scaled, {
      legacyNestedSvg: true,
      legacyRotatedArcs: true,
      legacyMarkup: true,
    });
    expect(fresh.shape.width).toBeCloseTo(20, 2);
    expect(legacy.width).toBeCloseTo(20, 2);
    expect(legacy.depth).toBeCloseTo(10, 2);
  });
});
