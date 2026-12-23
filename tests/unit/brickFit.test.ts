import { describe, expect, it } from "vitest";
import { brickEntrySettings } from "@/lib/brick";
import { brickFitChanges, keptBrickFit, saveBrickFitForNewDesigns, withBrickFit, withKeptBrickFit } from "@/lib/brickFit";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeWorkspaceSettings, readWorkspaceDefault, saveShapeDefaultsForNewDesigns } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/** One fit for all building bricks (Discussion #2995). */

const brick = (id: string, fields: Partial<WorkplaneShape> = {}, entry = "brick") => {
  const asset = libraryShapeAssets.find((candidate) => candidate.id === entry)!;
  return { ...makeShapeFromAsset(asset, { x: 5, z: -3, elevation: 2 }), id, ...fields } as WorkplaneShape;
};

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key); },
    setItem: (key, value) => { values.set(key, value); },
  };
}

describe("one fit for all building bricks (Discussion #2995)", () => {
  it("changes only the fit of the bricks that have another one, their size and place staying", () => {
    const shapes = [brick("a", { brickPlay: 0.15 }), brick("b"), brick("c", {}, "brick-slope"), brick("d", { rotation: 30, rotationX: 90 })];
    const changes = brickFitChanges(shapes, 0.15);
    expect(changes.map(({ id }) => id)).toEqual(["b", "c", "d"]);
    for (const { id, patch } of changes) {
      const before = shapes.find((shape) => shape.id === id)!;
      const after = { ...before, ...patch };
      expect(after.brickPlay).toBe(0.15);
      for (const key of ["brickType", "brickLength", "brickWidth", "brickPlates", "brickStuds"] as const) expect(after[key]).toBe(before[key]);
      for (const key of ["x", "z", "elevation", "width", "depth", "height"] as const) expect(after[key]).toBeCloseTo(before[key] as number, 6);
    }
  });

  it("leaves locked bricks, bricks in groups, fixed bodies and other shapes alone", () => {
    const box = { ...makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.kind === "box")!), id: "box" } as WorkplaneShape;
    const mesh = { positions: [0, 0, 0], baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount: 1, sourceFormat: "stl" as const };
    const shapes = [
      box,
      brick("locked", { locked: true }),
      brick("shapeLocked", { shapeLocked: true }),
      { ...box, id: "group", groupedShapes: [brick("inside")] } as WorkplaneShape,
      brick("mesh", { importedMesh: mesh }),
    ];
    expect(brickFitChanges(shapes, 0.2)).toEqual([]);
  });

  it("takes the smallest and largest fit, zero and values between the steps", () => {
    const fitOf = (fit: number, from = 0.1) => brickFitChanges([brick("a", { brickPlay: from })], fit)[0]?.patch.brickPlay;
    expect(fitOf(-0.3)).toBe(-0.3);
    expect(fitOf(0.5)).toBe(0.5);
    expect(fitOf(0)).toBe(0);
    expect(fitOf(2)).toBe(0.5);
    expect(fitOf(0.123)).toBe(0.12);
    expect(fitOf(0.1)).toBeUndefined();
  });

  it("starts every library brick with the fit kept, and nothing else of it", () => {
    const { brick: kept } = normalizeWorkspaceSettings({ shapeCustomizations: withBrickFit({}, 0.1) }).shapeCustomizations;
    for (const asset of libraryShapeAssets.filter((candidate) => candidate.kind === "brick")) {
      expect(makeShapeFromAsset(asset, undefined, kept), asset.id).toMatchObject({ ...brickEntrySettings(asset.id), brickPlay: 0.1 });
    }
  });

  it("keeps the kind's other defaults, and stores nothing for the app's own fit", () => {
    const defaults = { brick: { color: "#112233", brickPlay: 0.1 }, box: { height: 12 } };
    expect(withBrickFit(defaults, -0.05)).toEqual({ brick: { color: "#112233", brickPlay: -0.05 }, box: { height: 12 } });
    expect(withBrickFit(defaults, 0)).toEqual({ brick: { color: "#112233" }, box: { height: 12 } });
    expect(withBrickFit({ brick: { brickPlay: 0.1 } }, 0)).toEqual({});
    expect(keptBrickFit({})).toBe(0);
    expect(keptBrickFit(defaults)).toBe(0.1);
  });

  it("goes into the default for new designs beside what is there", () => {
    const storage = memoryStorage();
    saveShapeDefaultsForNewDesigns("cone", { height: 40 }, storage);
    saveShapeDefaultsForNewDesigns("brick", { color: "#112233" }, storage);
    expect(saveBrickFitForNewDesigns(0.15, storage)).toBe(true);
    expect(readWorkspaceDefault(storage)?.workspace.shapeCustomizations).toMatchObject({ cone: { height: 40 }, brick: { color: "#112233", brickPlay: 0.15 } });
    saveBrickFitForNewDesigns(0, storage);
    expect(readWorkspaceDefault(storage)?.workspace.shapeCustomizations.brick?.brickPlay).toBeUndefined();
  });

  it("gives a brick made through MCP the fit kept, unless it asks for one", () => {
    const defaults = { brick: { color: "#112233", brickPlay: 0.15 } };
    expect(withKeptBrickFit("brick", { brickLength: 6 }, defaults)).toEqual({ brickLength: 6, brickPlay: 0.15 });
    expect(withKeptBrickFit("brick", { brickPlay: 0 }, defaults)).toEqual({ brickPlay: 0 });
    expect(withKeptBrickFit("brick", { brickLength: 6 }, {})).toEqual({ brickLength: 6 });
    expect(withKeptBrickFit("box", { height: 3 }, defaults)).toEqual({ height: 3 });
  });
});
