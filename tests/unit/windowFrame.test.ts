import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { createWindowFrameGeometry } from "@/lib/windowFrameGeometry";
import { windowFrameLayout, windowFrameOutline, WINDOW_FRAME_MAX_CELLS } from "@/lib/windowFrameLayout";
import { cadModifierProfileForShape, CAD_PROFILE_SHAPE_KINDS, closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { validateCadProfile } from "@/lib/cadProfileSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, shapeAssetDefaultDimensions, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { MESSAGES_EN } from "@/lib/messages.en";

// The window frame of Discussion #2490: a flat frame with openings of one size for model buildings.

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "window-1", name: "Window frame", kind: "windowFrame", x: 0, z: 0, elevation: 0, size: 18, width: 18, depth: 8, height: 1.2, rotation: 0, color: "#e8e4da", ...extra } as WorkplaneShape;
}

/** Every edge of a closed mesh is used once in each direction. */
function expectClosed(mesh: { vertices: number[][]; faces: number[][] }) {
  const edges = new Map<string, number>();
  const key = (v: readonly number[]) => v.map((value) => value.toFixed(5)).join(",");
  mesh.faces.forEach(([a, b, c]) => [[a, b], [b, c], [c, a]].forEach(([from, to]) => {
    const name = `${key(mesh.vertices[from])}>${key(mesh.vertices[to])}`;
    edges.set(name, (edges.get(name) ?? 0) + 1);
  }));
  for (const [name, count] of edges) {
    const [from, to] = name.split(">");
    expect(count).toBe(1);
    expect(edges.get(`${to}>${from}`)).toBe(1);
  }
}

describe("the window frame's openings", () => {
  it("are 4.8 x 6 mm in the N-scale example: 18 x 8 mm, three side by side, 1 mm border, 0.8 mm dividers", () => {
    const layout = windowFrameLayout(18, 8, { windowFrameColumns: 3, windowFrameRows: 1, windowFrameBorder: 1, windowFrameDivider: 0.8 });
    expect(layout.fits).toBe(true);
    expect(layout.thin).toBe(false);
    expect(layout.openingWidth).toBeCloseTo(4.8, 9);
    expect(layout.openingHeight).toBeCloseTo(6, 9);
    expect(layout.openings).toHaveLength(3);
    // The first starts at the border, each next one a divider after the last, the last ends at the border.
    expect(layout.openings[0].x0).toBeCloseTo(-9 + 1, 9);
    expect(layout.openings[1].x0 - layout.openings[0].x1).toBeCloseTo(0.8, 9);
    expect(layout.openings[2].x1).toBeCloseTo(9 - 1, 9);
    expect(layout.openings[0].z0).toBeCloseTo(-4 + 1, 9);
    expect(layout.openings[0].z1).toBeCloseTo(4 - 1, 9);
  });

  it("stand one above the other in rows, and in a grid with both", () => {
    const stacked = windowFrameLayout(8, 18, { windowFrameColumns: 1, windowFrameRows: 3, windowFrameBorder: 1, windowFrameDivider: 0.8 });
    expect(stacked.openings).toHaveLength(3);
    expect(stacked.openingWidth).toBeCloseTo(6, 9);
    expect(stacked.openingHeight).toBeCloseTo(4.8, 9);
    const grid = windowFrameLayout(20, 26, { windowFrameColumns: 2, windowFrameRows: 3, windowFrameBorder: 2, windowFrameDivider: 1 });
    expect(grid.openings).toHaveLength(6);
    expect(grid.openingWidth).toBeCloseTo((20 - 4 - 1) / 2, 9);
    expect(grid.openingHeight).toBeCloseTo((26 - 4 - 2) / 3, 9);
  });

  it("say when there is no room, how many would fit, and leave a closed plate", () => {
    const layout = windowFrameLayout(18, 8, { windowFrameColumns: 12, windowFrameBorder: 1, windowFrameDivider: 1.5 });
    expect(layout.fits).toBe(false);
    expect(layout.openings).toHaveLength(0);
    // (18 - 2 + 1.5) / (0.2 + 1.5) = 10.3: ten openings of at least 0.2 mm fit.
    expect(layout.maxColumns).toBe(10);
    expect(windowFrameLayout(18, 8, { windowFrameColumns: layout.maxColumns, windowFrameBorder: 1, windowFrameDivider: 1.5 }).fits).toBe(true);
    const plate = createWindowFrameGeometry({ width: 18, depth: 8, height: 1.2, windowFrameColumns: 12, windowFrameDivider: 1.5 });
    plate.computeBoundingBox();
    expect(plate.getAttribute("position").count).toBe(36);
  });

  it("warn about a border or divider thinner than one nozzle line, a divider only where there is one", () => {
    expect(windowFrameLayout(18, 8, { windowFrameBorder: 0.3 }).thin).toBe(true);
    expect(windowFrameLayout(18, 8, { windowFrameDivider: 0.3 }).thin).toBe(true);
    expect(windowFrameLayout(18, 8, { windowFrameColumns: 1, windowFrameRows: 1, windowFrameDivider: 0.3 }).thin).toBe(false);
  });

  it("bring counts and widths within their limits", () => {
    const layout = windowFrameLayout(300, 300, { windowFrameColumns: 99.4, windowFrameRows: -3, windowFrameBorder: 0, windowFrameDivider: Number.NaN });
    expect(layout.columns).toBe(WINDOW_FRAME_MAX_CELLS);
    expect(layout.rows).toBe(1);
    expect(layout.border).toBe(0.1);
    expect(layout.divider).toBe(0.8);
  });
});

describe("the window frame's body", () => {
  it("is closed and has the volume of the plate less the openings", () => {
    for (const [width, depth, height, columns, rows] of [[18, 8, 1.2, 3, 1], [20, 26, 2, 2, 3], [10, 10, 1, 1, 1], [18, 8, 1.2, 30, 1]] as const) {
      const source = shape({ width, depth, height, windowFrameColumns: columns, windowFrameRows: rows });
      const mesh = meshForShape(source);
      expectClosed(mesh);
      const layout = windowFrameLayout(width, depth, source);
      const open = layout.openings.length * Math.max(0, layout.openingWidth) * Math.max(0, layout.openingHeight);
      expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeCloseTo((width * depth - open) * height, 4);
    }
  });

  it("stands on y = 0 and fills its box", () => {
    const geometry = createWindowFrameGeometry({ width: 18, depth: 8, height: 1.2 });
    const box = geometry.boundingBox!;
    expect(box.min.toArray().map((value) => Math.round(value * 1e6) / 1e6)).toEqual([-9, 0, -4]);
    expect(box.max.toArray().map((value) => Math.round(value * 1e6) / 1e6)).toEqual([9, 1.2, 4]);
  });

  it("keeps border and dividers when the box is drawn larger: the openings take the rest", () => {
    const wide = windowFrameLayout(36, 8, { windowFrameBorder: 1, windowFrameDivider: 0.8 });
    expect(wide.openingWidth).toBeCloseTo((36 - 2 - 1.6) / 3, 9);
    expect(wide.openings[1].x0 - wide.openings[0].x1).toBeCloseTo(0.8, 9);
  });

  it("is an exact CAD profile: the outside and one rectangle for each opening", () => {
    expect(CAD_PROFILE_SHAPE_KINDS.has("windowFrame")).toBe(true);
    const part = cadModifierProfileForShape(shape({ windowFrameColumns: 2, windowFrameRows: 2 }));
    expect(part).not.toBeNull();
    expect(() => validateCadProfile(part!)).not.toThrow();
    expect(part!.loops).toHaveLength(5);
    const outline = windowFrameOutline(18, 8, { windowFrameColumns: 2, windowFrameRows: 2 });
    // The outside runs counter-clockwise, each opening the other way round.
    const area = (points: { x: number; z: number }[]) => points.reduce((sum, p, i) => sum + p.x * points[(i + 1) % points.length].z - points[(i + 1) % points.length].x * p.z, 0) / 2;
    expect(area(outline.outer)).toBeGreaterThan(0);
    outline.holes.forEach((hole) => expect(area(hole)).toBeLessThan(0));
  });
});

describe("the window frame in the editor", () => {
  it("has a tile among the building parts and starts as the N-scale office window", () => {
    expect(toolbarShapeAssets.find((asset) => asset.id === "windowFrame")).toMatchObject({ kind: "windowFrame" });
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "architecture")!.shapes).toContain("windowFrame");
    expect(shapeAssetDefaultDimensions("windowFrame")).toEqual({ width: 18, depth: 8, height: 1.2 });
    const created = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "windowFrame")!);
    expect(created).toMatchObject({ kind: "windowFrame", windowFrameColumns: 3, windowFrameRows: 1, windowFrameBorder: 1, windowFrameDivider: 0.8 });
    expect(MESSAGES_EN["shape.windowFrame"]).toBe("Window frame");
  });

  it("is told apart, read by an AI, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(shape({ windowFrameColumns: 2 }), shape({ windowFrameColumns: 2 }))).toBe(true);
    expect(workplaneShapesEqual(shape(), shape({ windowFrameDivider: 1 }))).toBe(false);
    for (const key of ["windowFrameColumns", "windowFrameRows", "windowFrameBorder", "windowFrameDivider"]) expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "Window", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([shape({ windowFrameColumns: 4, windowFrameRows: 2, windowFrameBorder: 1.5, windowFrameDivider: 0.6 })]));
    expect(restored.shapes[0]).toMatchObject({ kind: "windowFrame", windowFrameColumns: 4, windowFrameRows: 2, windowFrameBorder: 1.5, windowFrameDivider: 0.6 });
    await expect(pack([shape({ windowFrameBorder: -1 })]).then(importLylProject)).rejects.toThrow(/windowFrameBorder/);
  });
});
