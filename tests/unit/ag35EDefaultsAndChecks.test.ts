import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 35, point 37: a Rounded box's own corner radii kept by "Save as default" and by a new box made from
 * the defaults, and the project file checking them and the five links to one body it did not check yet.
 */

function roundedBox(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = shapeDefaultsAsset("roundedBox");
  if (!asset) throw new Error("no Rounded box");
  return { ...makeShapeFromAsset(asset), id: "rb", ...patch };
}

function save(shapes: WorkplaneShape[]) {
  return exportLylProject({
    projectId: "p", projectName: "Checks", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes,
    history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
}

describe("a Rounded box's own corner radii as defaults", () => {
  it("are saved and come back on a new box, fitted to its size", () => {
    const shape = roundedBox({ topBottomFillet: 0, cornerFillets: [1, 2, 3, 4] });
    const entry = shapeDefaultsFromShape(shape);
    expect(entry?.cornerFillets).toEqual([1, 2, 3, 4]);
    const asset = shapeDefaultsAsset("roundedBox")!;
    expect(makeShapeFromAsset(asset, undefined, { ...entry }).cornerFillets).toEqual([1, 2, 3, 4]);
    // Larger than the new box allows: each is held to half its narrower side.
    const big = makeShapeFromAsset(asset, undefined, { ...entry, width: 4, depth: 4, cornerFillets: [1, 9, 3, 4] });
    expect(big.cornerFillets).toEqual([1, 2, 2, 2]);
    // Without own radii there is nothing to store and nothing set.
    expect(shapeDefaultsFromShape(roundedBox({ topBottomFillet: 0 }))?.cornerFillets).toBeUndefined();
    expect(makeShapeFromAsset(asset).cornerFillets).toBeUndefined();
  });

  it("are kept when the settings are read back, and broken lists are dropped", () => {
    expect(normalizeShapeCustomizations({ roundedBox: { cornerFillets: [1, 2, 3, 4] } }).roundedBox?.cornerFillets).toEqual([1, 2, 3, 4]);
    expect(normalizeShapeCustomizations({ roundedBox: { cornerFillets: [1, 2, 3] } } as never).roundedBox?.cornerFillets).toBeUndefined();
    expect(normalizeShapeCustomizations({ roundedBox: { cornerFillets: [1, Number.NaN, 3, 4] } }).roundedBox?.cornerFillets).toBeUndefined();
    expect(normalizeShapeCustomizations({ roundedBox: { cornerFillets: [-1, 2, 3, 4] } }).roundedBox?.cornerFillets).toEqual([0, 2, 3, 4]);
    // Another kind has no corner radii of its own to keep.
    expect(normalizeShapeCustomizations({ box: { cornerFillets: [1, 2, 3, 4] } }).box?.cornerFillets).toBeUndefined();
  });
});

describe("the project file", () => {
  it("opens a box with its own corner radii and links to one body", async () => {
    const shape = roundedBox({ topBottomFillet: 0, cornerFillets: [1, 2, 3, 4], vasePartOf: "vase", gridfinityKeyOf: "plate" });
    const restored = await importLylProject(await save([shape]));
    const back = restored.shapes.find((candidate) => candidate.id === "rb");
    expect(back?.cornerFillets).toEqual([1, 2, 3, 4]);
    expect(back?.vasePartOf).toBe("vase");
  });

  it("refuses corner radii that are no four numbers and links that are no id", async () => {
    await expect(importLylProject(await save([roundedBox({ cornerFillets: [1, 2, 3] as never })]))).rejects.toThrow("cornerFillets must be four radii");
    await expect(importLylProject(await save([roundedBox({ cornerFillets: [1, 2, 3, -4] })]))).rejects.toThrow("cornerFillets must be four radii");
    for (const field of ["vasePartOf", "surfaceFillOf", "gridfinityKeyOf", "gridfinityClipOf", "gridfinityLabelOf"] as const) {
      await expect(importLylProject(await save([roundedBox({ [field]: 7 } as never)])), field).rejects.toThrow(`${field} must be an id`);
    }
  });
});
