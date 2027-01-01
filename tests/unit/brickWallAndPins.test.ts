import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { BRICK_LIBRARY_ENTRIES, BRICK_TYPES, BRICK_WALL_TOUCH, brickEntrySettings, brickHasHollowWalls, brickMeasures, brickNaturalSize, brickSettings, brickWarnings, type BrickFields } from "@/lib/brick";
import { brickCreatePatch, brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { brickFitChanges, brickFitMessage, brickFitOf, withBrickFit, withKeptBrickFit } from "@/lib/brickFit";
import { brickManifold } from "@/lib/brickGeometry";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/** The pins' own fit (brickPlayPins) and the wall thickness (brickWall), both from the first test prints (Discussion #1865). */

const brick = (fields: Partial<WorkplaneShape> = {}) => ({ ...makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "brick")!, { x: 0, z: 0 }), ...fields }) as WorkplaneShape;
const changed = (fields: BrickFields) => {
  const plain = brickMeasures(brickSettings({}));
  const own = brickMeasures(brickSettings(fields));
  return Object.keys(plain).filter((key) => plain[key as keyof typeof plain] !== own[key as keyof typeof own]);
};

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

describe("the pins' own fit and the wall thickness", () => {
  it("change the pins and the walls round the hollow, and nothing else", () => {
    expect(changed({ brickPlayPins: -0.05 })).toEqual(["pin"]);
    expect(changed({ brickWall: 1.5 })).toEqual(["hollowWall"]);
    // The pins follow the underside, and that follows the fit.
    expect(brickMeasures(brickSettings({ brickPlay: 0.2, brickPlayUnder: 0.1 })).pin).toBeCloseTo(2.9, 6);
    expect(brickMeasures(brickSettings({ brickPlay: 0.2, brickPlayUnder: 0.1, brickPlayPins: 0 })).pin).toBe(3);
  });

  it("keep within their limits, and are left out where none is set or the part has no use for them", () => {
    expect(brickSettings({ brickWall: 9, brickPlayPins: 9 })).toMatchObject({ brickWall: 1.8, brickPlayPins: 0.5 });
    expect(brickSettings({ brickWall: 0, brickPlayPins: -9 })).toMatchObject({ brickWall: 0.8, brickPlayPins: -0.3 });
    for (const settings of [brickSettings({}), brickSettings({ brickWall: Number.NaN, brickPlayPins: Number.NaN }), ...(["gear", "wheel", "figure", "movingFigure", "studHoles", "looseStuds"] as const).map((brickType) => brickSettings({ brickType, brickWall: 1.5, brickPlayPins: 0.1 }))]) {
      expect(settings).not.toHaveProperty("brickWall");
      expect(settings).not.toHaveProperty("brickPlayPins");
    }
  });

  it("lets the walls touch the studs of the brick below at 1.5 mm, at every scale", () => {
    for (const fields of [{ brickScale: "normal" }, { brickScale: "large" }, { brickScale: "mini" }, { brickScale: "free", brickPitch: 20 }] as const) {
      const m = brickMeasures(brickSettings({ ...fields, brickWall: BRICK_WALL_TOUCH }));
      // From the wall's inner face to the stud's nearest side.
      expect(m.pitch / 2 - m.gap - m.hollowWall - m.stud / 2).toBeCloseTo(0, 6);
    }
    // A brick's hollow and a stud beside the wall overlap only once the wall is thicker than that.
    const overlap = (brickWall: number) => {
      const body = brickManifold(runtime, brickSettings({ brickLength: 2, brickWidth: 2, brickStuds: "none", brickWall }));
      const stud = runtime.Manifold.cylinder(1.8, 2.4, 2.4, 96).translate([4, 4, 0]);
      const volume = body.intersect(stud).volume();
      return volume;
    };
    expect(overlap(1.2)).toBeLessThan(0.05);
    expect(overlap(1.8)).toBeGreaterThan(overlap(1.5) + 0.3);
  });

  it("offers the wall thickness on exactly the parts it changes, their outside staying as it is", () => {
    const sizes = [[1, 1, 3], [2, 1, 1], [1, 2, 3], [2, 2, 3], [3, 1, 6], [3, 2, 6]];
    const parts = [
      ...BRICK_LIBRARY_ENTRIES.map(({ id }) => brickEntrySettings(id)),
      ...BRICK_TYPES.flatMap((brickType) => sizes.map(([brickLength, brickWidth, brickPlates]) => brickSettings({ brickType, brickLength, brickWidth, brickPlates }))),
    ];
    for (const settings of parts) {
      const thick = brickSettings({ ...settings, brickWall: 1.8 });
      const before = brickManifold(runtime, settings);
      const after = brickManifold(runtime, thick);
      expect.soft(Math.abs(after.volume() - before.volume()) > 1e-3, JSON.stringify(settings)).toBe(brickHasHollowWalls(settings));
      if (settings.brickType !== "undersideHole") expect.soft(brickNaturalSize(thick), JSON.stringify(settings)).toEqual(brickNaturalSize(settings));
      // No room is closed in that a printer could not make: the body has one outside and no inner shell.
      if (settings.brickType !== "undersideHole") expect.soft(after.decompose().length, JSON.stringify(settings)).toBe(before.decompose().length);
    }
  }, 30_000);

  it("names the thickness a thin wall has", () => {
    expect(brickWarnings({ brickScale: "mini" })).toContain("miniThin");
    expect(brickWarnings({ brickScale: "mini", brickWall: 1.5 })).toEqual(["freeThin"]);
    expect(brickWarnings({ brickScale: "mini", brickWall: 1.6 })).toEqual([]);
    expect(brickWarnings({ brickWall: 0.8 })).toEqual([]);
  });

  it("stay on other changes and go with undefined, also a scale change", () => {
    const own = brick({ brickWall: 1.5, brickPlayPins: -0.05 });
    expect(brickSettingsPatch(own, { brickScale: "large" })).toMatchObject({ brickWall: 1.5, brickPlayPins: -0.05 });
    for (const patch of [brickSettingsPatch, brickUpdatePatch]) {
      const cleared = patch(own, { brickWall: undefined, brickPlayPins: undefined });
      expect(cleared).toHaveProperty("brickWall", undefined);
      expect(cleared).toHaveProperty("brickPlayPins", undefined);
    }
    // An underside to cut out is smaller by thicker walls; asked for by size, it still takes the nearest whole studs.
    const under = { ...brick(), ...brickSettingsPatch(brick(), { brickType: "undersideHole" }) } as WorkplaneShape;
    const natural = { ...under, ...brickNaturalSize(brickSettings(under)) };
    const hole = brickSettingsPatch(natural, { brickWall: 1.5 });
    expect(hole.width).toBeCloseTo(32 - 3.2, 6);
    expect(brickCreatePatch(brick({ brickType: "undersideHole", brickWall: 1.8 }), { width: 28.2, depth: 12.2 })).toMatchObject({ brickLength: 4, brickWidth: 2 });
  });

  it("are handed to all bricks and kept for new ones", () => {
    // A window has both tubes (sill) and pins (posts), so it hands on every underside fit.
    const from = brickSettings({ brickType: "window", brickPlates: 6, brickPlay: 0, brickPlayUnder: 0, brickPlayPins: -0.05, brickWall: 1.5 });
    const fit = brickFitOf(from);
    expect(fit).toEqual({ play: 0, under: 0, pins: -0.05, bore: null, wall: 1.5 });
    // A single stud has walls to hand on, but no pins.
    expect(brickFitOf(brickSettings({ brickLength: 1, brickWidth: 1, brickWall: 1.5 }))).toEqual({ play: 0, wall: 1.5 });
    expect(brickFitOf(brickSettings({ brickType: "undersideHole", brickWidth: 1, brickPlayPins: 0.1 }))).toEqual({ pins: 0.1, wall: null });
    const [change] = brickFitChanges([brick({ id: "a" })], fit);
    expect(change.patch).toMatchObject({ brickPlayPins: -0.05, brickWall: 1.5 });
    expect(brickFitChanges([brick({ id: "a", ...from })], fit)).toEqual([]);
    expect(brickFitChanges([brick({ id: "a", ...from })], { play: 0, under: null, pins: null, wall: null })[0].patch).toHaveProperty("brickWall", undefined);

    const kept = withBrickFit({}, fit);
    expect(kept.brick).toEqual({ brickPlayUnder: 0, brickPlayPins: -0.05, brickWall: 1.5 });
    expect(withBrickFit(kept, { play: 0, under: null, pins: null, wall: null }).brick).toBeUndefined();
    expect(brickFitMessage(fit)).toBe("Fit for all bricks: 0 mm, underneath 0 mm · Fit of the pins (mm): -0.05 · Wall thickness (mm): 1.5");
    // On a large brick the panel shows the wall twice as thick, and so does the message.
    expect(brickFitMessage({ play: 0, wall: 1.5 }, brickMeasures(brickSettings({ brickScale: "large" })).scale)).toBe("Fit for all bricks: 0 mm · Wall thickness (mm): 3");

    // Made through MCP: a fit asked for holds for the pins too, the wall is the kept one unless named or asked to be usual.
    expect(withKeptBrickFit("brick", undefined, kept)).toEqual({ brickPlayUnder: 0, brickPlayPins: -0.05, brickWall: 1.5 });
    expect(withKeptBrickFit("brick", { brickPlay: 0.2 }, kept)).toEqual({ brickPlay: 0.2, brickWall: 1.5 });
    expect(withKeptBrickFit("brick", { brickPlayUnder: 0.1 }, kept)).toEqual({ brickPlayUnder: 0.1, brickWall: 1.5 });
    expect(withKeptBrickFit("brick", { brickWall: 1 }, kept, { pins: true })).toEqual({ brickPlayUnder: 0, brickWall: 1 });
    expect(withKeptBrickFit("brick", undefined, kept, { under: true, wall: true })).toBeUndefined();
  });

  it("the usual wall asked for by number is the same as none set", () => {
    expect(brickSettings({ brickWall: 1.2 })).not.toHaveProperty("brickWall");
    expect(brickWarnings({ brickScale: "mini", brickWall: 1.2 })).toEqual(brickWarnings({ brickScale: "mini" }));
    expect(withBrickFit({ brick: { brickWall: 1.5 } }, { wall: 1.2 }).brick?.brickWall).toBeUndefined();
    expect(withKeptBrickFit("brick", { brickWall: 1.2 }, { brick: { brickWall: 1.5 } })).toEqual({ brickWall: 1.2 });
  });

  it("go through MCP as numbers and as null", () => {
    for (const key of ["brickPlayPins", "brickWall"] as const) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      for (const action of ["create_shape", "update_object"]) expect(mcpShapeParams(action, { [key]: null })).toEqual({ [key]: null });
      expect(normalizeShapeCustomizations({ brick: { [key]: null, brickLength: 6 } } as never).brick?.[key]).toBeUndefined();
    }
    expect(normalizeShapeCustomizations({ brick: { brickWall: 0.8, brickPlayPins: 0 } }).brick).toMatchObject({ brickWall: 0.8, brickPlayPins: 0 });
  });

  it("come back from a saved design, and values outside the limits are refused", async () => {
    const save = (fields: Partial<WorkplaneShape>) => {
      const shapes = [brick(fields)];
      return exportLylProject({
        projectId: "p", projectName: "Walls", createdAt: 1, modifiedAt: 2, shapes,
        history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      });
    };
    for (const fields of [{ brickWall: 0.8, brickPlayPins: -0.3 }, { brickWall: 1.8, brickPlayPins: 0.5 }, { brickWall: undefined, brickPlayPins: 0 }]) {
      const [shape] = (await importLylProject(await save(fields))).shapes;
      expect([shape.brickWall, shape.brickPlayPins]).toEqual([fields.brickWall, fields.brickPlayPins]);
    }
    await expect((async () => importLylProject(await save({ brickWall: 1.9 })))()).rejects.toThrow("brickWall");
    await expect((async () => importLylProject(await save({ brickPlayPins: 0.6 })))()).rejects.toThrow("brickPlayPins");
  });
});
