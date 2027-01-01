import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { BRICK_LIBRARY_ENTRIES, BRICK_TYPES, brickEntrySettings, brickHasBore, brickMeasures, brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { brickFitChanges, brickFitMessage, brickFitOf, withBrickFit, withKeptBrickFit } from "@/lib/brickFit";
import { brickManifold } from "@/lib/brickGeometry";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/** The fit of the holes in the tubes (brickPlayBore), where the studs sit when a brick is set half a stud over (Discussion #1865). */

const brick = (fields: Partial<WorkplaneShape> = {}) => ({ ...makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "brick")!, { x: 0, z: 0 }), ...fields }) as WorkplaneShape;
const measures = (fields: BrickFields) => brickMeasures(brickSettings(fields));

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

describe("the fit of the holes in a brick's tubes", () => {
  it("makes the hole wider or narrower and changes nothing else", () => {
    const plain = measures({});
    const own = measures({ brickPlayBore: 0.2 });
    expect(Object.keys(plain).filter((key) => plain[key as keyof typeof plain] !== own[key as keyof typeof own])).toEqual(["tubeInner"]);
    expect(own.tubeInner).toBeCloseTo(5, 6);
    expect(measures({ brickPlayBore: -0.3 }).tubeInner).toBeCloseTo(4.5, 6);
    expect(measures({ brickPlayBore: 0.5, brickScale: "large" }).tubeInner).toBeCloseTo(10.1, 6);
    // It follows no other fit, so bricks saved before stay as they were.
    expect(measures({ brickPlay: 0.5, brickPlayUnder: -0.3, brickPlayPins: 0.1 }).tubeInner).toBe(4.8);
  });

  it("keeps within its limits, and 0 is none set", () => {
    expect(brickSettings({ brickPlayBore: 9 }).brickPlayBore).toBe(0.5);
    expect(brickSettings({ brickPlayBore: -9 }).brickPlayBore).toBe(-0.3);
    for (const fields of [{}, { brickPlayBore: 0 }, { brickPlayBore: -0 }, { brickPlayBore: 0.004 }, { brickPlayBore: Number.NaN }, { brickType: "gear", brickPlayBore: 0.1 }, { brickType: "studHoles", brickPlayBore: 0.1 }] as BrickFields[]) {
      expect(brickSettings(fields), JSON.stringify(fields)).not.toHaveProperty("brickPlayBore");
    }
  });

  it("always leaves the tube, and a cone of a single stud, a wall", () => {
    for (const scale of [{ brickScale: "normal" }, { brickScale: "large" }, { brickScale: "mini" }, { brickScale: "free", brickPitch: 4 }] as const) {
      for (const brickPlay of [-0.3, 0, 0.5]) {
        for (const brickPlayUnder of [undefined, -0.3, 0.5]) {
          const fields = { ...scale, brickPlay, brickPlayUnder, brickPlayBore: 0.5 };
          const m = measures(fields);
          expect(m.tubeOuter - m.tubeInner, JSON.stringify(fields)).toBeGreaterThanOrEqual(0.4 * m.scale - 1e-9);
          expect(m.tubeInner).toBeGreaterThanOrEqual(4.8 * m.scale);
          // A closed room or a hole through the side would show as another shell or another genus.
          const cone = brickManifold(runtime, brickSettings({ ...fields, brickType: "cone", brickLength: 1, brickWidth: 1 }));
          expect([cone.decompose().length, cone.genus()], JSON.stringify(fields)).toEqual([1, 0]);
        }
      }
    }
    // At the normal scale the whole range is used.
    expect(measures({ brickPlay: 0.5, brickPlayBore: 0.5 }).tubeInner).toBeCloseTo(5.3, 6);
  });

  it("holds a stud half a stud over as tightly as it is set", () => {
    const overlap = (brickPlayBore: number) => {
      const body = brickManifold(runtime, brickSettings({ brickLength: 2, brickWidth: 2, brickStuds: "none", brickPlayBore }));
      // Set half a stud over both ways, the brick below has a stud right under the tube.
      return body.intersect(runtime.Manifold.cylinder(1.8, 2.4, 2.4, 96)).volume();
    };
    expect(overlap(0.2)).toBeCloseTo(0, 6);
    expect(overlap(-0.1)).toBeGreaterThan(1);
    expect(overlap(-0.2)).toBeGreaterThan(overlap(-0.1) + 1);
  });

  it("is offered on exactly the parts it changes, their outside staying as it is", () => {
    const sizes = [[1, 1, 1], [1, 1, 3], [2, 1, 1], [1, 2, 3], [2, 2, 1], [2, 2, 3], [3, 1, 6], [3, 2, 6]];
    const parts = [
      ...BRICK_LIBRARY_ENTRIES.map(({ id }) => brickEntrySettings(id)),
      ...BRICK_TYPES.flatMap((brickType) => sizes.map(([brickLength, brickWidth, brickPlates]) => brickSettings({ brickType, brickLength, brickWidth, brickPlates }))),
      brickSettings({ brickHollow: false }),
    ];
    for (const settings of parts) {
      const wide = brickSettings({ ...settings, brickPlayBore: 0.5 });
      const before = brickManifold(runtime, settings);
      const after = brickManifold(runtime, wide);
      expect.soft(Math.abs(after.volume() - before.volume()) > 1e-3, JSON.stringify(settings)).toBe(brickHasBore(settings));
      expect.soft(brickNaturalSize(wide), JSON.stringify(settings)).toEqual(brickNaturalSize(settings));
      expect.soft(after.decompose().length, JSON.stringify(settings)).toBe(before.decompose().length);
    }
  }, 30_000);

  it("stays on other changes and goes with undefined", () => {
    const own = brick({ brickPlayBore: 0.2 });
    expect(brickSettingsPatch(own, { brickScale: "large" })).toMatchObject({ brickPlayBore: 0.2 });
    for (const patch of [brickSettingsPatch, brickUpdatePatch]) expect(patch(own, { brickPlayBore: undefined })).toHaveProperty("brickPlayBore", undefined);
  });

  it("is handed to all bricks and kept for new ones", () => {
    const fit = brickFitOf(brickSettings({ brickPlayBore: 0.2 }));
    expect(fit).toEqual({ play: 0, under: null, pins: null, bore: 0.2, wall: null });
    // Pins only: nothing to hand on. A round part of a single stud has just its socket.
    expect(brickFitOf(brickSettings({ brickWidth: 1, brickPlayBore: 0.2 }))).not.toHaveProperty("bore");
    expect(brickFitOf(brickSettings({ brickType: "round", brickLength: 1, brickPlayBore: 0.2 }))).toEqual({ play: 0, bore: 0.2 });
    expect(brickFitChanges([brick({ id: "a" })], fit)[0].patch).toMatchObject({ brickPlayBore: 0.2 });
    expect(brickFitChanges([brick({ id: "a", brickPlayBore: 0.2 })], fit)).toEqual([]);
    expect(brickFitChanges([brick({ id: "a", brickPlayBore: 0.2 })], { bore: null })[0].patch).toHaveProperty("brickPlayBore", undefined);

    const kept = withBrickFit({}, fit);
    expect(kept.brick).toEqual({ brickPlayBore: 0.2 });
    expect(withBrickFit(kept, { bore: null }).brick).toBeUndefined();
    expect(brickFitMessage(fit)).toBe("Fit for all bricks: 0 mm · Fit inside the tubes (mm): 0.2");

    // Made through MCP: it follows no fit, so it is the kept one unless named or taken away.
    expect(withKeptBrickFit("brick", undefined, kept)).toEqual({ brickPlayBore: 0.2 });
    expect(withKeptBrickFit("brick", { brickPlay: 0.1 }, kept)).toEqual({ brickPlay: 0.1, brickPlayBore: 0.2 });
    expect(withKeptBrickFit("brick", { brickPlayBore: 0 }, kept)).toEqual({ brickPlayBore: 0 });
    expect(withKeptBrickFit("brick", undefined, kept, { bore: true })).toBeUndefined();
  });

  it("goes through MCP as a number and as null", () => {
    expect(MCP_SHAPE_SETTING_KEYS).toContain("brickPlayBore");
    for (const action of ["create_shape", "update_object"]) {
      for (const value of [null, -0.3, 0.5]) expect(mcpShapeParams(action, { brickPlayBore: value })).toEqual({ brickPlayBore: value });
    }
    expect(normalizeShapeCustomizations({ brick: { brickPlayBore: null, brickLength: 6 } } as never).brick?.brickPlayBore).toBeUndefined();
    expect(normalizeShapeCustomizations({ brick: { brickPlayBore: -0.3 } }).brick).toMatchObject({ brickPlayBore: -0.3 });
  });

  it("comes back from a saved design, and values outside the limits are refused", async () => {
    const save = (brickPlayBore?: number) => {
      const shapes = [brick({ brickPlayBore })];
      return exportLylProject({
        projectId: "p", projectName: "Tubes", createdAt: 1, modifiedAt: 2, shapes,
        history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      });
    };
    for (const value of [-0.3, 0.5, undefined]) expect((await importLylProject(await save(value))).shapes[0].brickPlayBore).toBe(value);
    await expect((async () => importLylProject(await save(0.6)))()).rejects.toThrow("brickPlayBore");
  });
});
