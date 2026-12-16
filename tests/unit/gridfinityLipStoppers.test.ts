import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import {
  GRIDFINITY_LIP_HEIGHT,
  gridfinityHasPieces,
  gridfinityLabelledTriangles,
  gridfinityLipStoppers,
} from "@/lib/gridfinityGeometry";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { creatableShapeKinds, lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - likewise.
import { lookupShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Lip stoppers (Discussion #2724): a stop on the stacking lip at every unit line, so a bin of one unit stood in the lip of
 * a larger bin cannot slide along it, while a bin of the same size, or one unit in either cell, still seats. The numbers
 * are worked out by hand for a bin of 2 x 2 x 3 units with the lip: 83.5 mm square, its wall's outer face at 41.75 mm
 * from the middle, the lip from 21 mm up to its top at 25.4 mm. A stopper stands on the lip at x = 0 on the back wall,
 * 6 mm long along it, from inside the wall inwards to 2.55 mm from the outer face, where the lip's lower slope leaves it
 * at 21.05 mm, up to 0.3 mm under the lip's top (25.1 mm), or 0.1 mm under the inner edge of its chamfer where that is
 * lower, less the feet of a bin stacked on it grown by 0.3 mm: the feet stand 0.35 mm into the bin, their bottom at
 * 20.65 mm. Its upright corners are rounded by 1 mm.
 */

type V = [number, number, number];
type Runtime = Awaited<ReturnType<typeof manifoldModule>>;
let runtime: Runtime;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const bin = (fields: Record<string, unknown> = {}) => ({ width: 83.5, depth: 83.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, gridfinityLipStoppers: true, ...fields });
const places = (fields: Record<string, unknown> = {}) => (gridfinityLipStoppers(bin(fields))?.stoppers ?? []).map(({ wall, at }) => `${wall} ${Number(at.toFixed(4))}`).sort();

function solidOf(triangles: V[][]) {
  const vertProperties = new Float32Array(triangles.flat(2));
  const triVerts = new Uint32Array(triangles.flatMap((_, i) => [3 * i, 3 * i + 1, 3 * i + 2]));
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

/** How much of a cube of side `size` round a point the body fills, in mm³. */
function filledAt(triangles: V[][], [x, y, z]: V, size = 0.1) {
  const solid = solidOf(triangles);
  const box = runtime.Manifold.cube([size, size, size], true).translate([x, y, z]);
  const common = solid.intersect(box);
  const volume = common.volume();
  [solid, box, common].forEach((value) => value.delete());
  return volume;
}

/** The volume two bodies share, the second moved by `by`. */
function shared(a: V[][], b: V[][], by: V) {
  const [sa, sb] = [solidOf(a), solidOf(b)];
  const moved = sb.translate(by);
  const common = sa.intersect(moved);
  const volume = common.volume();
  [sa, sb, moved, common].forEach((value) => value.delete());
  return volume;
}

function volumeOf(triangles: V[][]) {
  const solid = solidOf(triangles);
  const volume = solid.volume();
  solid.delete();
  return volume;
}

/** The area of the faces within `region` that lean towards the plate more than `angle` degrees from the vertical. */
function overhangIn(triangles: V[][], angle: number, region: (p: V) => boolean) {
  const limit = Math.sin((angle * Math.PI) / 180) + 1e-6;
  return triangles.reduce((sum, [a, b, c]) => {
    if (![a, b, c].every(region)) return sum;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(n[0], n[1], n[2]);
    return length > 0 && -n[1] / length > limit ? sum + length / 2 : sum;
  }, 0);
}

/** The feet lie on the lip's slope face to face, which Manifold counts as up to about 4e-5 mm³ shared either way. */
const TOUCH = 1e-4;
const mesh = (fields: Record<string, unknown> = {}) => gridfinityLabelledTriangles(runtime, bin(fields)) as V[][];
/** A bin of `units` (x, z) and one height unit, without the lip, to stand in the lip: its feet are what matter. */
const stacked = (x: number, z: number, fields: Record<string, unknown> = {}) => gridfinityLabelledTriangles(runtime, { width: x, depth: z, height: 7, gridfinityType: "bin", gridfinityLip: false, ...fields }) as V[][];

describe("lip stoppers on a Gridfinity bin", () => {
  it("puts one at every unit line of every side with the lip, none at the corners", () => {
    expect(places()).toEqual(["back 0", "front 0", "left 0", "right 0"]);
    expect(places({ width: 125.5, depth: 41.5 })).toEqual(["back -21", "back 21", "front -21", "front 21"]);
    expect(places({ width: 41.5, depth: 41.5 })).toEqual([]);
    expect(places({ width: 167.5, depth: 125.5 })).toHaveLength(2 * 3 + 2 * 2);
  });

  it("puts them at every 21 mm line on the half-size grid", () => {
    expect(places({ width: 62.5, depth: 41.5, gridfinityHalfGrid: true })).toEqual(["back -10.5", "back 10.5", "front -10.5", "front 10.5", "left 0", "right 0"]);
  });

  it("builds none unless switched on, nor without the lip, filled to the lip's top, on a tray or a baseplate", () => {
    expect(gridfinityLipStoppers(bin({ gridfinityLipStoppers: undefined }))).toBeNull();
    expect(gridfinityLipStoppers(bin({ gridfinityLipStoppers: false }))).toBeNull();
    expect(gridfinityLipStoppers(bin({ gridfinityLip: false, height: 21 }))).toBeNull();
    expect(gridfinityLipStoppers(bin({ gridfinityFloorHeight: 25.4 }))).toBeNull();
    expect(gridfinityLipStoppers(bin({ gridfinityType: "tray", width: 80, depth: 80, height: 20, gridfinityTrayRim: true }))).toBeNull();
    expect(gridfinityLipStoppers(bin({ gridfinityType: "baseplate", width: 84, depth: 84, height: 5 }))).toBeNull();
    // A 1 x 1 bin has no unit line: nothing to build, and no Manifold work for it.
    expect(gridfinityLipStoppers(bin({ width: 41.5, depth: 41.5 }))).toBeNull();
    expect(gridfinityHasPieces(bin({ width: 41.5, depth: 41.5 }))).toBe(false);
    expect(gridfinityHasPieces(bin())).toBe(true);
    expect(gridfinityHasPieces(bin({ gridfinityLipStoppers: false }))).toBe(false);
  });

  it("leaves out a side switched open, and a line within a partial opening or 3 mm of it", () => {
    expect(places({ gridfinityOpenFront: true })).toEqual(["back 0", "left 0", "right 0"]);
    expect(places({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] })).toEqual(["back 0", "left 0", "right 0"]);
    // On 3 units the lines at 21 mm stand 11 mm past a 20 mm opening, and within 3 mm of a 36 mm one.
    const long = { width: 125.5, depth: 41.5, gridfinityOpenFront: true };
    expect(places({ ...long, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] })).toEqual(["back -21", "back 21", "front -21", "front 21"]);
    expect(places({ ...long, gridfinityOpenings: [{ side: "front", width: 36.2, depth: 10 }] })).toEqual(["back -21", "back 21"]);
  });

  it("counts an opening's rounded or chamfered top corners as part of it, so no stopper is cut into by one", () => {
    // A 30 mm opening ends 6 mm short of the stoppers at 21 mm; a top corner of 10 mm, or a 5 mm chamfer, reaches past it.
    const long = { width: 125.5, depth: 41.5, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 10 }] };
    expect(places({ ...long, gridfinityOpeningCornerSize: 2 })).toEqual(["back -21", "back 21", "front -21", "front 21"]);
    expect(places({ ...long, gridfinityOpeningCornerSize: 10 })).toEqual(["back -21", "back 21"]);
    expect(places({ ...long, gridfinityOpeningCornerSize: 5, gridfinityOpeningCorner: "chamfer" })).toEqual(["back -21", "back 21"]);
    expect(places({ ...long, gridfinityOpenings: [{ side: "front", width: 26, depth: 10 }], gridfinityOpeningCornerSize: 10 })).toEqual(["back -21", "back 21"]);
    // Whatever is built is whole: nothing round the front's lines leans over.
    for (const fields of [{ ...long, gridfinityOpeningCornerSize: 2 }, { ...long, gridfinityOpeningCornerSize: 10 }, { ...long, gridfinityOpeningCornerSize: 5, gridfinityOpeningCorner: "chamfer" }]) {
      const region = ([x, y, z]: V) => Math.abs(Math.abs(x) - 21) < 4 && y > 21.001 && z > 20.75 - 4;
      expect(overhangIn(mesh(fields), 40, region), JSON.stringify(fields)).toBeLessThan(1e-6);
    }
  });

  it("leaves out a line within a wall's label pocket or 3 mm of it, and keeps one further along", () => {
    expect(places({ gridfinityLabelOutsideBack: "wall" })).toEqual(["front 0", "left 0", "right 0"]);
    // On 3 units the pocket's lip gap ends about 15.4 mm from the middle: the lines at 21 mm keep theirs.
    expect(places({ width: 125.5, depth: 41.5, gridfinityLabelOutsideBack: "wall" })).toEqual(["back -21", "back 21", "front -21", "front 21"]);
    // A wedge stands outside the wall and leaves the lip as it is.
    expect(places({ gridfinityLabelOutsideBack: "wedge", depth: 83.5 + 10.8 })).toEqual(["back 0", "front 0", "left 0", "right 0"]);
  });

  it("leaves out a side with an overhang, unless its lip is kept on the grid", () => {
    // Grown out to the left, the bin's grid lies 5.125 mm right of its box's middle.
    expect(places({ gridfinityOverhangLeft: 10, width: 93.75 })).toEqual(["back 5.125", "front 5.125", "right 0"]);
    expect(places({ gridfinityOverhangLeft: 10, width: 93.75, gridfinityOverhangSolid: true })).toEqual(["back 0", "front 0", "right 0"]);
    expect(places({ gridfinityOverhangLeft: 10, width: 93.75, gridfinityOverhangLipOnGrid: true })).toEqual(["back 0", "front 0", "left 0", "right 0"]);
  });

  it("stands from the lip's lower slope at 2.55 mm up to 0.3 mm under its top, or 0.1 mm under its chamfer where that is lower", () => {
    const plain = gridfinityLipStoppers(bin())!;
    expect(plain.top).toBeCloseTo(25.1, 9);
    // 0.1 mm under the chamfer's inner edge, chamfer / sqrt 2 under the lip's top, where that is lower: at 1 mm, not at 0.25.
    expect(gridfinityLipStoppers(bin({ gridfinityLipChamfer: 1 }))!.top).toBeCloseTo(25.4 - Math.SQRT1_2 - 0.1, 9);
    expect(gridfinityLipStoppers(bin({ gridfinityLipChamfer: 0.25 }))!.top).toBeCloseTo(25.1, 9);
    const triangles = mesh();
    const without = mesh({ gridfinityLipStoppers: false });
    // At 3 mm over the lip's base the lip's face is 1.4 mm in; the stopper fills the room out to 2.55 mm.
    expect(filledAt(triangles, [0, 24, -41.75 + 2.3])).toBeCloseTo(0.001, 6);
    expect(filledAt(without, [0, 24, -41.75 + 2.3])).toBeLessThan(1e-9);
    expect(filledAt(triangles, [0, 23, -41.75 + 2.6])).toBeLessThan(1e-9);
    expect(filledAt(triangles, [0, 25.05, -41.75 + 2])).toBeCloseTo(0.001, 6);
    expect(filledAt(triangles, [0, 25.15, -41.75 + 2])).toBeLessThan(1e-9);
    // Along the wall its rounded corner reaches 2.53 mm out of the line 0.15 mm in from its inner face, and it is open beyond.
    expect(filledAt(triangles, [2.4, 22, -41.75 + 2.35])).toBeCloseTo(0.001, 6);
    expect(filledAt(triangles, [3.2, 22, -41.75 + 2.2])).toBeLessThan(1e-9);
    // Nowhere else along the wall.
    expect(filledAt(triangles, [10, 24, -41.75 + 2.3])).toBeLessThan(1e-9);
    // The same on the other walls.
    expect(filledAt(triangles, [-41.75 + 2.3, 24, 0])).toBeCloseTo(0.001, 6);
    expect(filledAt(triangles, [0, 24, 41.75 - 2.3])).toBeCloseTo(0.001, 6);
    expect(volumeOf(triangles) - volumeOf(without)).toBeGreaterThan(4 * 10);
  });

  it("draws every stopper along a wall as the first one, each at its own line", () => {
    // Two stoppers, at x = 0 on the back and the front, against three on each of a bin four units wide.
    const one = (volumeOf(mesh({ depth: 41.5 })) - volumeOf(mesh({ depth: 41.5, gridfinityLipStoppers: false }))) / 2;
    // One stopper in the mesh (15.33 mm³ in the exact body, whose arcs are true): its back runs into the lip, with no gap left between.
    expect(one).toBeCloseTo(15.377, 2);
    const fields = { width: 167.5, depth: 41.5 };
    const triangles = mesh(fields);
    expect(volumeOf(triangles) - volumeOf(mesh({ ...fields, gridfinityLipStoppers: false }))).toBeCloseTo(6 * one, 3);
    for (const x of [-42, 0, 42]) {
      expect(filledAt(triangles, [x, 24, -20.75 + 2.3]), `back ${x}`).toBeCloseTo(0.001, 6);
      expect(filledAt(triangles, [x, 24, 20.75 - 2.3]), `front ${x}`).toBeCloseTo(0.001, 6);
    }
    // And on the left and right walls of a bin four units deep, where the first is moved along z.
    const deep = { width: 41.5, depth: 167.5 };
    const along = mesh(deep);
    expect(volumeOf(along) - volumeOf(mesh({ ...deep, gridfinityLipStoppers: false }))).toBeCloseTo(6 * one, 3);
    for (const z of [-42, 0, 42]) {
      expect(filledAt(along, [-20.75 + 2.3, 24, z]), `left ${z}`).toBeCloseTo(0.001, 6);
      expect(filledAt(along, [20.75 - 2.3, 24, z]), `right ${z}`).toBeCloseTo(0.001, 6);
    }
  });

  it("seats a bin of the same size, and a bin of one unit in each cell, clear of every stopper", () => {
    const lower = mesh();
    const plain = mesh({ gridfinityLipStoppers: false });
    // The stacked bin's underside stands 0.35 mm into the lower one: 21 + 4.4 - 4.75.
    const foot = 25.4 - 4.75;
    const extra = (upper: V[][], by: V) => shared(lower, upper, by) - shared(plain, upper, by);
    expect(Math.abs(extra(stacked(83.5, 83.5), [0, foot, 0]))).toBeLessThan(TOUCH);
    for (const [x, z] of [[-21, -21], [21, -21], [-21, 21], [21, 21]]) {
      expect(Math.abs(extra(stacked(41.5, 41.5), [x, foot, z])), `${x} ${z}`).toBeLessThan(TOUCH);
    }
    // A bin of 2 x 1 units along either side, too.
    expect(Math.abs(extra(stacked(83.5, 41.5), [0, foot, -21]))).toBeLessThan(TOUCH);
    expect(Math.abs(extra(stacked(41.5, 83.5), [21, foot, 0]))).toBeLessThan(TOUCH);
  });

  it("stops a bin of one unit sliding along the wall just past the clearance", () => {
    const lower = mesh();
    const plain = mesh({ gridfinityLipStoppers: false });
    const foot = 25.4 - 4.75;
    const extra = (by: V) => shared(lower, stacked(41.5, 41.5), by) - shared(plain, stacked(41.5, 41.5), by);
    // Slid 0.31 mm towards the line it still clears: the feet's corners meet the stopper's slanted faces, where they are
    // 0.3 mm away square to the face, about 0.32 mm away along the wall. 0.35 mm and it runs into the stopper, either way.
    expect(Math.abs(extra([-21 + 0.31, foot, -21]))).toBeLessThan(TOUCH);
    expect(extra([-21 + 0.35, foot, -21])).toBeGreaterThan(10 * TOUCH);
    expect(extra([21 - 0.35, foot, -21])).toBeGreaterThan(10 * TOUCH);
    expect(extra([-21, foot, -21 + 0.35])).toBeGreaterThan(10 * TOUCH);
  });

  it("seats a bin of one cell on the half-size grid in each of its cells", () => {
    const fields = { width: 41.5, depth: 41.5, gridfinityHalfGrid: true };
    const lower = mesh(fields);
    const plain = mesh({ ...fields, gridfinityLipStoppers: false });
    const foot = 25.4 - 4.75;
    const cell = stacked(20.5, 20.5, { gridfinityHalfGrid: true });
    for (const [x, z] of [[-10.5, -10.5], [10.5, -10.5], [-10.5, 10.5], [10.5, 10.5]]) {
      expect(Math.abs(shared(lower, cell, [x, foot, z]) - shared(plain, cell, [x, foot, z])), `${x} ${z}`).toBeLessThan(TOUCH);
    }
    expect(shared(lower, cell, [-10.5 + 0.35, foot, -10.5]) - shared(plain, cell, [-10.5 + 0.35, foot, -10.5])).toBeGreaterThan(10 * TOUCH);
  });

  it("needs no supports: nothing at a stopper leans more than 40 degrees from upright", () => {
    for (const fields of [{}, { gridfinityLipChamfer: 1 }, { gridfinityWallThickness: 2 }]) {
      const triangles = mesh(fields);
      // Over the lip's base, round the back wall's stopper: the lip's support under it leans 45 degrees of its own.
      const region = ([x, y, z]: V) => Math.abs(x) < 4 && y > 21.001 && z < -41.75 + 4;
      expect(overhangIn(triangles, 40, region), JSON.stringify(fields)).toBeLessThan(1e-6);
    }
  });
});

describe("lip stoppers: the setting", () => {
  it("is offered to an AI client as a switch", () => {
    expect(lookupSettingSchema.gridfinityLipStoppers).toMatchObject({ type: "boolean" });
    expect(lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, ["gridfinity"]).kinds.gridfinity).toContain("gridfinityLipStoppers");
  });

  it("carries the switch to every place that builds or keeps the bin", async () => {
    const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 83.5, rotation: 0, color: "#4f7fa8", ...bin() } as unknown as WorkplaneShape);
    const off = { ...shape, gridfinityLipStoppers: false };
    expect(shape.gridfinityLipStoppers).toBe(true);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(off));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(off));
    expect(workplaneShapesEqual(shape, off)).toBe(false);
    const kept = { gridfinityLipStoppers: true };
    expect(cadModifierGridfinityForShape(shape)).toMatchObject(kept);
    expect(sceneShape(shape)).toMatchObject(kept);
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: kept });
    expect(normalizeShapeCustomizations({ gridfinity: kept }, {})).toMatchObject({ gridfinity: kept });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityLipStoppers: "yes" } }, {}).gridfinity?.gridfinityLipStoppers).toBeUndefined();
    expect(shapeDefaultsFromShape(shape)).toMatchObject(kept);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, kept)).toMatchObject(kept);
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }).gridfinityLipStoppers).toBeUndefined();
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "stoppers", projectName: "Stoppers", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject(kept);
    await expect(importLylProject(await save([{ ...shape, gridfinityLipStoppers: "yes" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityLipStoppers must be true or false");
  });
});
