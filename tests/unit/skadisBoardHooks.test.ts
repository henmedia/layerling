import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_BOARD,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_SPACER,
  normalizeSkadisOpenEdges,
  SKADIS_BOARD_THICKNESS,
  SKADIS_JOINT_DEPTH,
  SKADIS_JOINT_HEAD,
  SKADIS_PITCH,
  SKADIS_SLOT_HEIGHT,
  skadisBoardHookPlaces,
  skadisBoardPlan,
  skadisHookDepth,
} from "@/lib/skadisGeometry";
import { SKADIS_SLOT_WIDTH, SKADIS_TAB_HEIGHT } from "@/lib/shapeSettingLimits";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Hooks on the back of a Nordic Board (Discussion #3342), to hang it in the slots of another board or of a rail: in the
 * free places of the topmost row, in place of the screw holes.
 */
let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const HOOKED = DEFAULT_SKADIS_BOARD + skadisHookDepth(DEFAULT_SKADIS_CLEARANCE);
const fields = (more: Partial<WorkplaneShape> = {}) => ({ width: 200, height: 200, depth: HOOKED, skadisPart: "board" as const, skadisClearance: DEFAULT_SKADIS_CLEARANCE, skadisBoardHooks: true, ...more });

/** The body as Manifold takes it again, which it only does where it is closed. */
function solidOf(options: Parameters<typeof createSkadisGeometry>[0]) {
  const geometry = createSkadisGeometry(options);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const at = flat.getAttribute("position");
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(at.array), triVerts: Uint32Array.from({ length: at.count }, (_, index) => index) });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  expect(solid.status()).toBe("NoError");
  return { solid, box: geometry.boundingBox! };
}

const asset = libraryShapeAssets.find((item) => item.id === "skadisBoard")!;
const made = (settings: Record<string, unknown> = {}) => canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }, settings));

describe("hooks on the back of a Nordic Board (Discussion #3342)", () => {
  it("puts them 40 mm apart along the top, between the slots and inside the board, over many sizes and open edges", () => {
    let boards = 0;
    for (const edges of [undefined, "top", "left", "left,right", "top,bottom", "left,right,top,bottom"]) {
      const open = normalizeSkadisOpenEdges(edges);
      for (let width = 60; width <= 400; width += 20) {
        for (let height = 60; height <= 200; height += 20) {
          const shape = fields({ width, height, skadisOpenEdges: edges });
          const { layout } = skadisBoardPlan({ width, height, bed: 0, clearance: DEFAULT_SKADIS_CLEARANCE, open, hooks: true });
          const name = `${width} x ${height}, open ${edges}`;
          expect(layout.hooks, name).toEqual(skadisBoardHookPlaces(shape));
          expect(layout.screws, name).toEqual([]);
          expect(layout.hooks.length, name).toBeGreaterThan(0);
          boards += 1;
          layout.hooks.forEach((place, index) => {
            if (index > 0) expect(place.x - layout.hooks[index - 1].x).toBeCloseTo(SKADIS_PITCH, 6);
            // The whole hook, its lip 6 mm below the tab, lies on the board and the tab beside every slot.
            const bottom = place.y - SKADIS_SLOT_HEIGHT / 2;
            expect(Math.abs(place.x) + SKADIS_SLOT_WIDTH / 2, name).toBeLessThan(width / 2);
            expect(bottom - 6, name).toBeGreaterThanOrEqual(0);
            expect(bottom + SKADIS_TAB_HEIGHT, name).toBeLessThan(height);
            for (const slot of layout.slots) {
              const beside = Math.abs(slot.x - place.x) >= SKADIS_SLOT_WIDTH + DEFAULT_SKADIS_CLEARANCE;
              const above = slot.y - SKADIS_SLOT_HEIGHT / 2 - DEFAULT_SKADIS_CLEARANCE > bottom + SKADIS_TAB_HEIGHT + 1;
              const below = slot.y + SKADIS_SLOT_HEIGHT / 2 + DEFAULT_SKADIS_CLEARANCE < bottom;
              expect(beside || above || below, name).toBe(true);
            }
          });
        }
      }
    }
    expect(boards).toBeGreaterThan(500);
  });

  it("gives the board of the request, 200 mm wide, four hooks in its topmost row of slots", () => {
    const { layout } = skadisBoardPlan({ width: 200, height: 200, bed: 0, hooks: true });
    expect(layout.hooks.map((place) => place.x)).toEqual([-60, -20, 20, 60]);
    expect(layout.hooks[0].y).toBe(Math.max(...layout.slots.map((slot) => slot.y)));
  });

  it("builds one closed body as deep as the board and its hooks, for every pattern and room", () => {
    for (const more of [{}, { skadisBoardPattern: "voronoi" as const }, { skadisBoardPattern: "mesh" as const }, { skadisClearance: 0 }, { skadisClearance: 1 }, { skadisBoard: 3 }, { skadisBoard: 10 }, { skadisSlotChamfer: 1.5 }, { skadisOpenEdges: "left,top" }]) {
      const shape = fields(more);
      const { solid, box } = solidOf(shape);
      const name = JSON.stringify(more);
      expect(box.max.z - box.min.z, name).toBeCloseTo((shape.skadisBoard ?? DEFAULT_SKADIS_BOARD) + skadisHookDepth(shape.skadisClearance), 4);
      expect(solid.decompose(), name).toHaveLength(1);
      solid.delete();
    }
  });

  it("hangs in the slots of a board like itself: the tabs pass, the lips drop behind it, and nothing overlaps", () => {
    const hung = solidOf(fields()).solid;
    // A plain board turned into the grid the hooks ask for, its front against the back of the hung one.
    const wall = solidOf(fields({ width: 240, skadisBoardHooks: undefined, skadisScrewHoles: false, depth: 5 })).solid;
    const back = HOOKED / 2 - DEFAULT_SKADIS_BOARD;
    const at = (away: number, up: number) => {
      const moved = wall.translate([0, -up, back - SKADIS_BOARD_THICKNESS / 2 - away]);
      const shared = hung.intersect(moved);
      const volume = shared.volume();
      moved.delete();
      shared.delete();
      return volume;
    };
    // Hanging: the slots' rounded lower ends hold the tab's corners, so it stands a little above them.
    const seat = 2.5 - Math.sqrt(2.5 ** 2 - 2.3 ** 2);
    const room = DEFAULT_SKADIS_CLEARANCE;
    expect(at(room, seat)).toBeLessThan(0.05);
    // Lifted by the lip's 6 mm it comes off towards the front; pulled without lifting, the lips hold.
    for (const away of [0.5, 2, 4, 6, 8.3]) expect(at(away, seat + 6), `${away}`).toBeLessThan(0.05);
    expect(at(2, seat)).toBeGreaterThan(50);
    hung.delete();
    wall.delete();
  });

  it("keeps every hook whole on one piece of a split board, clear of the dovetails", () => {
    for (const bed of [100, 120, 150, 180]) {
      for (let width = 220; width <= 500; width += 40) {
        for (let height = 60; height <= 260; height += 20) {
          const { layout, split } = skadisBoardPlan({ width, height, bed, hooks: true });
          const name = `${width} x ${height}, bed ${bed}`;
          for (const { x, y } of layout.hooks) {
            const [x0, x1, y0, y1] = [x - SKADIS_SLOT_WIDTH / 2, x + SKADIS_SLOT_WIDTH / 2, y - SKADIS_SLOT_HEIGHT / 2, y - SKADIS_SLOT_HEIGHT / 2 + SKADIS_TAB_HEIGHT];
            expect(split.pieces.filter((piece) => x0 > piece.x0 && x1 < piece.x1 && y0 > piece.y0 && y1 < piece.y1), name).toHaveLength(1);
            for (const joint of split.joints) {
              const [across, up] = joint.axis === "x"
                ? [x1 > joint.at && x0 < joint.at + SKADIS_JOINT_DEPTH, Math.abs(joint.along - (y0 + y1) / 2) < (SKADIS_JOINT_HEAD + SKADIS_TAB_HEIGHT) / 2]
                : [Math.abs(joint.along - x) < (SKADIS_JOINT_HEAD + SKADIS_SLOT_WIDTH) / 2, y1 > joint.at && y0 < joint.at + SKADIS_JOINT_DEPTH];
              expect(across && up, name).toBe(false);
            }
          }
        }
      }
    }
    const shape = fields({ width: 400, skadisSplitBed: 256 });
    const { solid } = solidOf(shape);
    expect(solid.decompose()).toHaveLength(skadisBoardPlan({ width: 400, height: 200, bed: 256, hooks: true }).split.pieces.length);
    solid.delete();
  });

  it("leaves a board without the switch as it was, and one with a single slot without hooks", () => {
    expect(skadisBoardHookPlaces(fields({ skadisBoardHooks: undefined }))).toEqual([]);
    expect(skadisBoardHookPlaces(fields({ skadisPart: "bin" }))).toEqual([]);
    const small = made({ skadisBoardHooks: true });
    const single = canonicalizeShape({ ...small, width: 40, height: 50 });
    expect(skadisBoardHookPlaces({ ...single, width: 40 })).toEqual([]);
    expect(single.depth).toBeCloseTo(DEFAULT_SKADIS_BOARD, 6);
    // Drawn larger again it has them back, and the depth with them.
    expect(canonicalizeShape({ ...single, width: 60 }).depth).toBeCloseTo(HOOKED, 6);
  });

  it("keeps its box at the board and the hooks, whatever depth is asked for", () => {
    const shape = made({ skadisBoardHooks: true });
    expect(shape.skadisBoardHooks).toBe(true);
    expect(shape.depth).toBeCloseTo(HOOKED, 6);
    expect(canonicalizeShape({ ...shape, depth: 40 }).depth).toBeCloseTo(HOOKED, 6);
    expect(canonicalizeShape({ ...shape, depth: 5 }).depth).toBeCloseTo(HOOKED, 6);
    expect(canonicalizeShape({ ...shape, skadisClearance: 0.5 }).depth).toBeCloseTo(HOOKED + 0.6, 6);
  });

  it("is the board's only, in the library, the saved settings and the AI interface", () => {
    const bin = libraryShapeAssets.find((item) => item.id === "skadisBin")!;
    expect(makeShapeFromAsset(bin, { x: 0, z: 0 }, { skadisBoardHooks: true }).skadisBoardHooks).toBeUndefined();
    expect(normalizeShapeCustomizations({ skadis: { skadisBoardHooks: true } }).skadis?.skadisBoardHooks).toBe(true);
    expect(normalizeShapeCustomizations({ skadis: { skadisBoardHooks: "yes" } }).skadis?.skadisBoardHooks).toBeUndefined();

    const change = (shape: WorkplaneShape, params: Record<string, unknown>) => canonicalizeShape({ ...shape, ...params, ...mcpSkadisUpdatePatch(shape, params, params) });
    const screwed = made({ skadisScrewSpacing: 80, skadisScrewSize: 5 });
    const hooked = change(screwed, { skadisBoardHooks: true });
    expect(hooked).toMatchObject({ skadisBoardHooks: true, skadisScrewSpacing: 80, skadisScrewSize: 5 });
    expect(hooked.depth).toBeCloseTo(HOOKED, 6);
    expect(change(hooked, { skadisBoard: 8 }).depth).toBeCloseTo(HOOKED + 3, 6);
    // Off again, or screw holes asked for: the screw holes are back with their settings and their bosses.
    for (const params of [{ skadisBoardHooks: false }, { skadisScrewHoles: true }]) {
      const back = change(hooked, params);
      expect(back.skadisBoardHooks, JSON.stringify(params)).toBeUndefined();
      expect(back).toMatchObject({ skadisScrewSpacing: 80, skadisScrewSize: 5 });
      expect(back.depth).toBeCloseTo(DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER, 6);
    }
    const plain = change(change(made({ skadisScrewHoles: false }), { skadisBoardHooks: true }), { skadisBoardHooks: false });
    expect(plain.skadisScrewHoles).toBe(false);
    expect(plain.depth).toBeCloseTo(DEFAULT_SKADIS_BOARD, 6);
    // A change that has nothing to do with the hooks sets no depth: on a body that is a mesh by now it would scale it.
    expect(mcpSkadisUpdatePatch(hooked, { skadisCornerRadius: 8 }, { skadisCornerRadius: 8 })).not.toHaveProperty("depth");
    expect(change(hooked, { skadisPart: "cup" }).skadisBoardHooks).toBeUndefined();
  });

  it("is kept in a saved design, and a design with another value is refused", async () => {
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "hooks", projectName: "Hooks", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const shape = made({ skadisBoardHooks: true });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject({ skadisBoardHooks: true, depth: shape.depth });
    await expect(importLylProject(await save([{ ...shape, skadisBoardHooks: "yes" as never }]))).rejects.toThrow("skadisBoardHooks must be true or false");
  });

  it("says over the AI interface when it did nothing", () => {
    const note = (shape: WorkplaneShape, params: Record<string, unknown>) => idleSettingNote("create_shape", params, { object: { id: shape.id } }, [shape]);
    const shape = made({ skadisBoardHooks: true });
    expect(note(shape, { skadisBoardHooks: true })).toBeNull();
    expect(note(made(), { skadisBoardHooks: true })).toContain("skadisBoardHooks had no effect");
    expect(note(canonicalizeShape({ ...shape, width: 40, height: 50 }), { skadisBoardHooks: true })).toContain("one slot only");
    expect(note(shape, { skadisBoardHooks: true, skadisScrewSize: 5 })).toContain("skadisScrewSize had no effect");
  });
});
