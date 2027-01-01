import { describe, expect, it } from "vitest";
import { brickEntrySettings, brickSettings } from "@/lib/brick";
import { brickFitChanges, brickFitMessage, brickFitOf, keptBrickFit, saveBrickFitForNewDesigns, withBrickFit, withKeptBrickFit } from "@/lib/brickFit";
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
    const changes = brickFitChanges(shapes, { play: 0.15, under: null });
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
    expect(brickFitChanges(shapes, { play: 0.2, under: 0.1 })).toEqual([]);
  });

  it("takes the smallest and largest fit, zero and values between the steps", () => {
    const fitOf = (fit: number, from = 0.1) => brickFitChanges([brick("a", { brickPlay: from })], { play: fit })[0]?.patch.brickPlay;
    expect(fitOf(-0.3)).toBe(-0.3);
    expect(fitOf(0.5)).toBe(0.5);
    expect(fitOf(0)).toBe(0);
    expect(fitOf(2)).toBe(0.5);
    expect(fitOf(0.123)).toBe(0.12);
    expect(fitOf(0.1)).toBeUndefined();
  });

  it("starts every library brick with the fit kept, and nothing else of it", () => {
    const { brick: kept } = normalizeWorkspaceSettings({ shapeCustomizations: withBrickFit({}, { play: 0.1 }) }).shapeCustomizations;
    for (const asset of libraryShapeAssets.filter((candidate) => candidate.kind === "brick")) {
      expect(makeShapeFromAsset(asset, undefined, kept), asset.id).toMatchObject({ ...brickEntrySettings(asset.id), brickPlay: 0.1 });
    }
  });

  it("keeps the kind's other defaults, and stores nothing for the app's own fit", () => {
    const defaults = { brick: { color: "#112233", brickPlay: 0.1 }, box: { height: 12 } };
    expect(withBrickFit(defaults, { play: -0.05 })).toEqual({ brick: { color: "#112233", brickPlay: -0.05 }, box: { height: 12 } });
    expect(withBrickFit(defaults, { play: 0 })).toEqual({ brick: { color: "#112233" }, box: { height: 12 } });
    expect(withBrickFit({ brick: { brickPlay: 0.1 } }, { play: 0 })).toEqual({});
    expect(keptBrickFit({})).toBe(0);
    expect(keptBrickFit(defaults)).toBe(0.1);
  });

  it("goes into the default for new designs beside what is there", () => {
    const storage = memoryStorage();
    saveShapeDefaultsForNewDesigns("cone", { height: 40 }, storage);
    saveShapeDefaultsForNewDesigns("brick", { color: "#112233" }, storage);
    expect(saveBrickFitForNewDesigns({ play: 0.15 }, storage)).toBe(true);
    expect(readWorkspaceDefault(storage)?.workspace.shapeCustomizations).toMatchObject({ cone: { height: 40 }, brick: { color: "#112233", brickPlay: 0.15 } });
    saveBrickFitForNewDesigns({ play: 0 }, storage);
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

describe("a fit of its own for the underside (Discussion #1865)", () => {
  const fitOf = (fields: Parameters<typeof brickSettings>[0]) => brickFitOf(brickSettings(fields));

  it("hands on what the brick has: both fits, only the one on top, or only the one underneath, with the pins and walls it has", () => {
    expect(fitOf({ brickPlay: 0.1 })).toEqual({ play: 0.1, under: null, bore: null, wall: null });
    expect(fitOf({ brickPlay: 0, brickPlayUnder: 0.1 })).toEqual({ play: 0, under: 0.1, bore: null, wall: null });
    expect(fitOf({ brickWidth: 1, brickPlay: 0.1 })).toEqual({ play: 0.1, pins: null, wall: null });
    // No tubes or pins: a gear, loose studs, a solid baseplate.
    for (const fields of [{ brickType: "gear" }, { brickType: "looseStuds" }, { brickHollow: false }] as const) expect(fitOf({ ...fields, brickPlay: 0.1, brickPlayUnder: 0.2 })).toEqual({ play: 0.1 });
    // A brick of one stud has walls, too.
    expect(fitOf({ brickLength: 1, brickWidth: 1, brickPlay: 0.1, brickPlayUnder: 0.2 })).toEqual({ play: 0.1, wall: null });
    expect(fitOf({ brickType: "studHoles", brickPlay: 0.1 })).toEqual({ under: 0.1 });
    expect(fitOf({ brickType: "undersideHole", brickPlay: 0.1, brickPlayUnder: 0 })).toEqual({ under: 0, bore: null, wall: null });
  });

  it("gives every brick both, and lets the underside follow again", () => {
    const shapes = [brick("a"), brick("b", { brickPlayUnder: 0.1 }), brick("c", { brickPlay: 0.05, brickPlayUnder: 0.1 })];
    const both = brickFitChanges(shapes, { play: 0.05, under: 0.1 });
    expect(both.map(({ id, patch }) => [id, patch.brickPlay, patch.brickPlayUnder])).toEqual([["a", 0.05, 0.1], ["b", 0.05, 0.1]]);
    const follow = brickFitChanges(shapes, { play: 0, under: null });
    expect(follow.map(({ id }) => id)).toEqual(["b", "c"]);
    for (const { patch } of follow) expect(patch).toHaveProperty("brickPlayUnder", undefined);
  });

  it("leaves the part not handed on as each brick has it", () => {
    const shapes = [brick("a", { brickPlay: 0.05, brickPlayUnder: 0.1 })];
    expect(brickFitChanges(shapes, { play: 0.2 })[0].patch).toMatchObject({ brickPlay: 0.2, brickPlayUnder: 0.1 });
    expect(brickFitChanges(shapes, { under: 0 })[0].patch).toMatchObject({ brickPlay: 0.05, brickPlayUnder: 0 });
    // A gear has no underside to change.
    expect(brickFitChanges([brick("g", {}, "brick-gear")], { under: 0.1 })).toEqual([]);
  });

  it("starts new bricks with it, from the library and through MCP", () => {
    const defaults = normalizeWorkspaceSettings({ shapeCustomizations: withBrickFit({}, { play: 0, under: 0.1 }) }).shapeCustomizations;
    expect(defaults.brick).toEqual({ brickPlayUnder: 0.1 });
    const asset = libraryShapeAssets.find((candidate) => candidate.id === "brick-plate")!;
    expect(makeShapeFromAsset(asset, undefined, defaults.brick)).toMatchObject({ brickPlay: 0, brickPlayUnder: 0.1, brickPlates: 1 });
    expect(withBrickFit(defaults, { play: 0.1 }).brick).toEqual({ brickPlay: 0.1, brickPlayUnder: 0.1 });
    expect(withBrickFit(defaults, { play: 0, under: null })).toEqual({});
    expect(withKeptBrickFit("brick", { brickLength: 6 }, defaults)).toEqual({ brickLength: 6, brickPlayUnder: 0.1 });
    // A fit asked for holds underneath as well, one asked for there wins, and null follows.
    expect(withKeptBrickFit("brick", { brickPlay: 0.2 }, defaults)).toEqual({ brickPlay: 0.2 });
    expect(withKeptBrickFit("brick", { brickPlayUnder: 0 }, defaults)).toEqual({ brickPlayUnder: 0 });
    expect(withKeptBrickFit("brick", { brickLength: 6 }, defaults, { under: true })).toEqual({ brickLength: 6 });
  });

  it("says which fit all bricks have now", () => {
    expect(brickFitMessage({ play: 0.1, under: null })).toBe("Fit for all bricks: 0.1 mm");
    expect(brickFitMessage({ play: 0, under: 0.1 })).toBe("Fit for all bricks: 0 mm, underneath 0.1 mm");
    expect(brickFitMessage({ under: 0.1 })).toBe("Fit underneath for all bricks: 0.1 mm");
  });
});
