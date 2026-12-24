import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { BRICK_SCALES, brickBodyHeight, brickMeasures, brickNaturalSize, brickSettings, brickWarnings, type BrickFields } from "@/lib/brick";
import { brickCreatePatch, brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { brickManifold } from "@/lib/brickGeometry";
import { brickSizedPatch } from "@/lib/brickResize";
import { BRICK_EXACT_MAX_PIECES, brickPieceCount } from "@/lib/brickSolid";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { MeshData } from "@/lib/meshGeometry";
import { libraryShapeAssets, makeShapeFromAsset, sceneShape } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The adapters that make a shape of one's own fit on bricks (Discussion #1865): holes for the studs below, the whole
 * hollow under a plate, and studs without a brick for a flat top.
 */

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const entry = (id: string, fields: BrickFields = {}, place: Partial<WorkplaneShape> = {}): WorkplaneShape => {
  const made = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === id)!, { x: 0, z: 0, elevation: 0 });
  return { ...made, ...brickSettingsPatch(made, fields), ...place } as WorkplaneShape;
};

const box = (width: number, depth: number, height: number, place: Partial<WorkplaneShape> = {}) =>
  sceneShape({ name: "Own shape", kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, width, depth, height, ...place });

function volume({ vertices, faces }: MeshData) {
  let six = 0;
  for (const [a, b, c] of faces) {
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    six += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0]);
  }
  return six / 6;
}

async function grouped(...shapes: WorkplaneShape[]) {
  const { group } = await buildGroupedShapeFromSelection(shapes, 2_000_000);
  expect(group).toBeTruthy();
  return meshForShape(group as WorkplaneShape);
}

describe("brick adapters (Discussion #1865)", () => {
  it("start as holes where they are taken out of a shape, and solid where they are joined to it", () => {
    expect(entry("brick-studHoles").hole).toBe(true);
    expect(entry("brick-undersideHole").hole).toBe(true);
    expect(entry("brick-looseStuds").hole).toBeFalsy();
  });

  it("leave a plate's own underside in a plain block, tubes and all", async () => {
    for (const fields of [{ brickLength: 4, brickWidth: 2 }, { brickLength: 4, brickWidth: 1 }, { brickLength: 1, brickWidth: 1 }, { brickLength: 3, brickWidth: 3, brickPlates: 3, brickPlay: 0.15 }] as BrickFields[]) {
      const plate = { brickPlates: 1, brickStuds: "none" as const, ...fields };
      const size = brickNaturalSize(plate);
      const cut = await grouped(box(size.width, size.depth, size.height), entry("brick-undersideHole", fields));
      // The group welds the finest points of its mesh, so a tenth of a percent may differ.
      expect(volume(cut) / brickManifold(runtime, plate).volume(), JSON.stringify(fields)).toBeCloseTo(1, 2.7);
    }
  });

  it("make a loose tile a plate with studs", async () => {
    const size = brickNaturalSize({ brickPlates: 1, brickStuds: "none" });
    const joined = await grouped(box(size.width, size.depth, size.height), entry("brick-looseStuds", {}, { elevation: size.height }));
    // The brick's own studs reach 0.01 mm into its top; from there up the two are the same.
    expect(volume(joined)).toBeCloseTo(brickManifold(runtime, { brickPlates: 1, brickHollow: false }).volume(), 1);
    const ys = joined.vertices.map(([, y]) => y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(3.2 + 1.8, 5);
  });

  it("cut holes the studs of the brick below fit into, at every scale", () => {
    for (const brickScale of BRICK_SCALES) {
      const below = brickSettings({ brickLength: 3, brickWidth: 2, brickScale, brickHollow: false });
      const holes = brickSettings({ ...below, brickType: "studHoles" });
      const studs = brickManifold(runtime, below).translate([0, 0, -brickBodyHeight(below)]).trimByPlane([0, 0, 1], 0);
      expect(studs.volume(), brickScale).toBeGreaterThan(1);
      expect(studs.subtract(brickManifold(runtime, holes)).volume(), brickScale).toBeLessThan(1e-6);
      // And there is a little room over the stud, so the shape comes to rest on the brick.
      expect(brickNaturalSize(holes).height, brickScale).toBeGreaterThan(brickMeasures(below).studHeight);
    }
  });

  it("stay on the bricks' grid under a shape that is turned on it", async () => {
    const own = box(40, 24, 12, { rotation: 30 });
    const cut = await grouped(own, entry("brick-studHoles", { brickLength: 2, brickWidth: 2 }, { rotation: 0 }));
    const holes = brickManifold(runtime, { brickType: "studHoles", brickLength: 2, brickWidth: 2 }).volume();
    expect(volume(meshForShape(own)) - volume(cut)).toBeCloseTo(holes, 1);
  });

  it("follow the fit: more play makes holes wider and studs thinner", () => {
    const width = (brickType: "studHoles" | "looseStuds" | "undersideHole", brickPlay: number) => brickNaturalSize({ brickType, brickLength: 1, brickWidth: 1, brickPlay }).width;
    expect(width("studHoles", 0)).toBeCloseTo(4.9, 6);
    expect(width("studHoles", 0.2)).toBeCloseTo(5.1, 6);
    expect(width("studHoles", -0.3)).toBeCloseTo(4.6, 6);
    expect(width("looseStuds", 0.2)).toBeCloseTo(4.6, 6);
    const hollow = (brickPlay: number) => brickManifold(runtime, { brickType: "undersideHole", brickPlay }).volume();
    expect(hollow(0.2)).toBeGreaterThan(hollow(0));
  });

  it("become a hole or solid with the type, in the panel and through MCP, unless it is said", () => {
    const brick = entry("brick");
    expect(brickSettingsPatch(brick, { brickType: "studHoles" }).hole).toBe(true);
    expect(brickSettingsPatch(brick, { brickType: "round" })).not.toHaveProperty("hole");
    const holes = entry("brick-studHoles");
    expect(brickSettingsPatch(holes, { brickLength: 6 })).not.toHaveProperty("hole");
    expect(brickSettingsPatch(holes, { brickType: "looseStuds" }).hole).toBe(false);
    expect(brickUpdatePatch(brick, { brickType: "undersideHole" }).hole).toBe(true);
    expect(brickUpdatePatch(brick, { brickType: "undersideHole", hole: false }).hole).toBe(false);
  });

  it("take whole studs when resized, and keep the height that is theirs", () => {
    const holes = entry("brick-studHoles");
    const dragged = brickSizedPatch(holes, { width: 46, height: 30 });
    expect(dragged).toMatchObject({ brickLength: 6, brickWidth: 2 });
    expect(dragged.height).toBeCloseTo(2, 6);
    const made = brickCreatePatch(entry("brick-undersideHole"), { width: 30, depth: 14, height: 8.6 });
    expect(made).toMatchObject({ brickLength: 4, brickWidth: 2, brickPlates: 3 });
  });

  it("count their pieces for the exact body, and warn only of what concerns them", () => {
    expect(brickPieceCount({ brickType: "studHoles", brickLength: 5, brickWidth: 3 })).toBe(15);
    expect(brickPieceCount({ brickType: "undersideHole", brickLength: 5, brickWidth: 3, brickHollow: false })).toBe(8);
    expect(brickPieceCount({ brickType: "looseStuds", brickLength: 48, brickWidth: 48 })).toBeGreaterThan(BRICK_EXACT_MAX_PIECES);
    expect(brickWarnings({ brickType: "studHoles", brickScale: "mini" })).toEqual([]);
    expect(brickWarnings({ brickType: "undersideHole", brickScale: "mini" })).toEqual(["miniThin"]);
  });

  it("are a hole or solid by the type that comes out, also where a saved default changes the entry's type", () => {
    const placed = (id: string, brickType: BrickFields["brickType"]) => {
      const { brickType: type, hole } = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === id)!, { x: 0, z: 0 }, { brickType });
      return { type, hole: Boolean(hole) };
    };
    expect(placed("brick", "studHoles")).toEqual({ type: "studHoles", hole: true });
    expect(placed("brick-studHoles", "block")).toEqual({ type: "block", hole: false });
    expect(placed("brick-undersideHole", undefined)).toEqual({ type: "undersideHole", hole: true });
  });

  it("come back from a saved design as they were", async () => {
    const shapes = ["brick-studHoles", "brick-undersideHole", "brick-looseStuds"].map((id) => entry(id, { brickLength: 3, brickPlay: 0.1 }));
    const file = await exportLylProject({
      projectId: "p", projectName: "Adapters", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const back = await importLylProject(file);
    expect(back.shapes.map(({ brickType, brickLength, brickPlay, hole }) => ({ brickType, brickLength, brickPlay, hole: Boolean(hole) }))).toEqual([
      { brickType: "studHoles", brickLength: 3, brickPlay: 0.1, hole: true },
      { brickType: "undersideHole", brickLength: 3, brickPlay: 0.1, hole: true },
      { brickType: "looseStuds", brickLength: 3, brickPlay: 0.1, hole: false },
    ]);
  });
});
