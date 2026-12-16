import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { meshForShape } from "@/lib/editorMeshCore";
import {
  GRIDFINITY_FOOT_HEIGHT,
  GRIDFINITY_LIP_HEIGHT,
  createGridfinityGeometry,
  gridfinityLabelOutsideChoices,
  gridfinityLabelOutsidePieces,
  gridfinityLabelOutsideStates,
  gridfinityLabelWedgePatch,
  gridfinityLabelWedgeReach,
  gridfinityLabelledTriangles,
  gridfinityOverhangPatch,
  gridfinityPlan,
  gridfinitySwapLabels,
  gridfinityUnits,
} from "@/lib/gridfinityGeometry";
import { gridfinityLettersInBox } from "@/lib/gridfinityLetterColor";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { creatableShapeKinds, lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - likewise.
import { lookupShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { gridfinitySwapLabelShapes } from "@/lib/gridfinitySwapLabelShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkLayersOfSolid } from "@/lib/layerCheck";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { loadTextFonts } from "@/lib/textFonts";
import { mcpGridfinityLabelWedgePatch, mcpGridfinityOverhangPatch, mcpGridfinityPaddingPatch } from "@/lib/mcpShapeSettings";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Labels on a wedge outside a bin's wall (Discussion #2509): a sloped face standing out of the wall, a label printed apart
 * sliding down it from the top in the swappable label's slot to a stop at the bottom. The numbers are worked out by hand
 * for a bin of 1 x 1 x 3 units with the lip: 41.5 mm square, the lip's top at 25.4 mm, the wedge's top 0.4 mm under it at
 * 25 mm. At 45 degrees the block behind the slope is 3.5 mm deep (the channel's 1.8 mm floor carried on up the slope passes
 * 0.55 mm over the lip's top) and the slope 10.31 mm long, down to 4.85 mm at the wall with the underside at 40 degrees
 * from the vertical: the wedge stands 3.5 + 10.31 x cos 45 = 10.79 mm out, 10.80 to 0.01 mm up, and its label is
 * 10.31 - 1.5 - 2 x 0.4 = 8.01 mm wide. At 30 degrees: 5.25, 9.06, 13.10 and 6.76; at 60 degrees: 2.75, 11.54, 8.52 and 9.24.
 */

type V = [number, number, number];
type Runtime = Awaited<ReturnType<typeof manifoldModule>>;
let runtime: Runtime;

beforeAll(async () => {
  await loadTextFonts();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const MEASURES = { 30: { block: 5.25, slope: 9.06, reach: 13.1, width: 6.76 }, 45: { block: 3.5, slope: 10.31, reach: 10.8, width: 8.01 }, 60: { block: 2.75, slope: 11.54, reach: 8.52, width: 9.24 } } as const;
const bin = (fields: Record<string, unknown> = {}) => ({ width: 41.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, ...fields });
/** A bin with a front wedge, its box grown by the wedge's reach as the panel writes it. */
const front = (fields: Record<string, unknown> = {}) => {
  const plain = bin(fields);
  const patch = gridfinityLabelWedgePatch(plain, { gridfinityLabelOutsideFront: "wedge" });
  return { ...plain, ...patch.fields, width: patch.width, depth: patch.depth };
};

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

/** A point of a front wedge at an angle, in the bin's own frame: `u` down the slope from its top edge, `t` out of the face, `v` along the wall. */
function onSlope(angle: 30 | 45 | 60, u: number, t: number, v = 0, top = 25): V {
  const r = (angle * Math.PI) / 180;
  const { block } = MEASURES[angle];
  return [v, top - u * Math.sin(r) + t * Math.cos(r), 20.75 + block + u * Math.cos(r) + t * Math.sin(r)];
}

describe("labels on a wedge outside a bin's wall", () => {
  it("grows the bin's box by the wedge's reach on its side and keeps its feet where they are", () => {
    const plain = bin();
    const patch = gridfinityLabelWedgePatch(plain, { gridfinityLabelOutsideFront: "wedge" });
    expect(patch).toMatchObject({ width: 41.5, depth: 52.3, shift: { x: 0, z: 5.4 } });
    const wedged = { ...plain, ...patch.fields, width: patch.width, depth: patch.depth };
    expect(gridfinityUnits(wedged)).toEqual({ x: 1, z: 1, y: 3 });
    // A wedge at the back too: the box grows both ways and its middle stays.
    const both = gridfinityLabelWedgePatch(wedged, { gridfinityLabelOutsideBack: "wedge" });
    // The feet stay put: the box's middle moves half the new reach towards the back.
    expect(both).toMatchObject({ depth: 63.1, shift: { x: 0, z: -5.4 } });
    expect(gridfinityUnits({ ...wedged, ...both.fields, depth: both.depth })).toEqual({ x: 1, z: 1, y: 3 });
    // Down to 30 degrees: the wedge stands 2.3 mm further out.
    expect(gridfinityLabelWedgePatch(wedged, { gridfinityLabelWedgeAngle: 30 })).toMatchObject({ depth: 54.6, shift: { z: expect.closeTo(1.15, 9) } });
    // Taken off, or put in the wall instead: back to the bin's own box.
    expect(gridfinityLabelWedgePatch(wedged, { gridfinityLabelOutsideFront: "wall" })).toMatchObject({ depth: 41.5, shift: { z: -5.4 } });
    // An overhang on the wedge's side takes the wedge's place, and its patch moves the bin for both.
    const overhung = gridfinityOverhangPatch(wedged, { front: 10 });
    expect(overhung).toMatchObject({ depth: 41.5 + 10.25, shift: { z: expect.closeTo((10.25 - 10.8) / 2, 9) } });
    // Two wedges side by side across a 2-unit bin keep its units though they reach further than half a unit together.
    const wide = { ...bin({ width: 83.5 }), gridfinityLabelOutsideLeft: "wedge" as const, gridfinityLabelOutsideRight: "wedge" as const, gridfinityLabelWedgeAngle: 30, width: 83.5 + 26.2 };
    expect(gridfinityUnits(wide)).toEqual({ x: 2, z: 1, y: 3 });
  });

  it("builds the wedge at each angle with the measures worked out by hand", () => {
    for (const angle of [30, 45, 60] as const) {
      const shape = front({ gridfinityLabelWedgeAngle: angle });
      const { block, slope, reach, width } = MEASURES[angle];
      const [wedge] = gridfinityLabelOutsidePieces(shape)!.labelWedges;
      const r = (angle * Math.PI) / 180;
      expect(wedge.label).toEqual({ length: 30, width });
      // The top 0.4 mm under the lip's top, the block's edge, the foot and the 40 degree underside down to 4.85 mm at the wall.
      const foot = 20.75 + block + slope * Math.cos(r);
      expect(wedge.section.map(([u, y]) => [Number(u.toFixed(4)), Number(y.toFixed(4))])).toEqual([
        [20.45, 25],
        [20.75 + block, 25],
        [Number(foot.toFixed(4)), Number((25 - slope * Math.sin(r)).toFixed(4))],
        [20.75, expect.closeTo(4.86, 1)],
        // Into the wall the underside rises on at 40 degrees.
        [20.45, expect.closeTo(4.86 + 0.3 / Math.tan((40 * Math.PI) / 180), 1)],
      ]);
      expect(wedge.section[3][1]).toBeGreaterThanOrEqual(GRIDFINITY_FOOT_HEIGHT + 0.09);
      expect(foot - 20.75).toBeLessThanOrEqual(reach);
      expect(reach - (foot - 20.75)).toBeLessThan(0.01);
      // The slot's ends 15.4 mm from the middle along the wall, the wedge 1.2 mm past them.
      expect(wedge.along).toEqual([-16.6, 16.6]);
      // The channel's floor, carried on up the slope to the wall, passes at least 0.5 mm over the lip's top.
      const { origin, out, down } = wedge.channel;
      const w = (20.75 - origin[2] + 1.8 * out[2]) / down[2];
      expect(origin[1] + down[1] * w - 1.8 * out[1]).toBeGreaterThanOrEqual(25.4 + 0.5);
    }
  });

  it("offers the wedge on every wall a pocket would take, and on a solid bin, but not where it cannot stand", () => {
    const choices = (shape: ReturnType<typeof bin>) => gridfinityLabelOutsideChoices(shape, gridfinityPlan(shape), "front");
    expect(choices(bin())).toEqual(["wall", "wedge"]);
    // Walls too thick for an inside make the bin solid: no wall to cut a pocket into.
    expect(gridfinityPlan(bin({ gridfinityWallThickness: 20.5 })).solid).toBe(true);
    expect(choices(bin({ gridfinityWallThickness: 20.5 }))).toEqual(["wedge"]);
    expect(choices(bin({ height: 14 + GRIDFINITY_LIP_HEIGHT }))).toEqual([]);
    expect(choices(bin({ gridfinityOverhangFront: 5 }))).toEqual([]);
    // A side switched open offers both, as choosing one switches it off.
    expect(choices(bin({ gridfinityOpenFront: true }))).toEqual(["wall", "wedge"]);
    expect(gridfinityLabelOutsideStates(front({ gridfinityWallThickness: 20.5 })).front).toBe("built");
  });

  it("keeps the row of a label set on a side switched open or with an overhang, with no wedge and none of its room", () => {
    for (const label of ["wall", "wedge"] as const) {
      const open = { ...bin({ gridfinityOpenFront: true }), gridfinityLabelOutsideFront: label };
      expect(gridfinityLabelOutsideStates(open).front, label).toBe("blocked");
      expect(gridfinityLabelOutsidePieces(open), label).toBeNull();
      const overhung = { ...bin({ gridfinityOverhangFront: 5, depth: 46.75 }), gridfinityLabelOutsideFront: label };
      expect(gridfinityLabelOutsideStates(overhung).front, label).toBe("blocked");
      expect(gridfinityLabelOutsidePieces(overhung), label).toBeNull();
    }
    // Not set, such a side offers nothing; the other sides keep their choice.
    expect(gridfinityLabelOutsideStates(bin({ gridfinityOpenFront: true })).front).toBe("unfit");
    expect(gridfinityLabelOutsideStates(bin({ gridfinityOverhangFront: 5, depth: 46.75 })).front).toBe("unfit");
    expect(gridfinityLabelOutsideStates(bin({ gridfinityOpenBack: true })).front).toBe("off");
    // Switched open, the wedge's side keeps none of its room in the box, and the switch moves the bin as the wedge's own
    // change does, both ways.
    const wedged = front();
    expect(gridfinityLabelWedgeReach({ ...wedged, gridfinityOpenFront: true })).toEqual({ back: 0, front: 0, left: 0, right: 0 });
    expect(gridfinityLabelWedgePatch(wedged, { gridfinityOpenFront: true })).toMatchObject({ depth: 41.5, shift: { x: 0, z: -5.4 } });
    expect(gridfinityLabelWedgePatch({ ...wedged, gridfinityOpenFront: true, depth: 41.5 }, { gridfinityOpenFront: false })).toMatchObject({ depth: 52.3, shift: { x: 0, z: 5.4 } });
    expect(gridfinityPlan({ ...wedged, gridfinityOpenFront: true, depth: 41.5 }).box.depth).toBeCloseTo(41.5, 9);
    // The exact body is planned with the switches too: a 1 x 1 bin with both side wedges switched open stays 1 x 1.
    for (const angle of [30, 45, 60]) {
      const sides = gridfinityLabelWedgePatch(bin(), { gridfinityLabelOutsideLeft: "wedge", gridfinityLabelOutsideRight: "wedge", gridfinityLabelWedgeAngle: angle });
      const opened = gridfinityLabelWedgePatch({ ...bin(), ...sides.fields, width: sides.width }, { gridfinityOpenLeft: true, gridfinityOpenRight: true });
      const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 41.5, rotation: 0, color: "#4f7fa8", ...bin(), ...sides.fields, ...opened.fields, width: opened.width } as WorkplaneShape);
      const part = cadModifierGridfinityForShape(shape)!;
      expect(part.width, `${angle}`).toBeCloseTo(41.5, 9);
      expect(gridfinityUnits(part), `${angle}`).toEqual({ x: 1, z: 1, y: 3 });
    }
  });

  it("blocks a wedge on a side switched open even where the bin cannot open it, from the switch alone", () => {
    // The floor at the lip's top leaves no side to open (openFits), but the switch kept from before still takes the wall.
    const filled = { ...bin({ gridfinityFloorHeight: 25.4 }), gridfinityOpenFront: true, gridfinityLabelOutsideFront: "wedge" as const };
    expect(gridfinityPlan(filled).switched.front).toBe(false);
    expect(gridfinityLabelOutsideStates(filled).front).toBe("blocked");
    expect(gridfinityLabelOutsidePieces(filled)).toBeNull();
    expect(gridfinityLabelWedgeReach(filled).front).toBe(0);
    // The floor, the units and the lip leave the room as it is.
    for (const fields of [{ gridfinityFloorHeight: 7 }, { height: 28 + GRIDFINITY_LIP_HEIGHT }, { gridfinityLip: false }]) {
      expect(gridfinityLabelWedgeReach({ ...filled, ...fields }).front, JSON.stringify(fields)).toBe(0);
      expect(gridfinityLabelWedgeReach({ ...filled, ...fields, gridfinityOpenFront: false }).front, JSON.stringify(fields)).toBe(10.8);
    }
  });

  it("tells a pocket set on a solid bin from a wall with nothing set", () => {
    // Walls too thick for an inside, or the floor raised to the lip's top: no wall to cut a pocket into.
    for (const fields of [{ gridfinityWallThickness: 20.5 }, { gridfinityFloorHeight: 25.4 }]) {
      const solid = bin(fields);
      const context = JSON.stringify(fields);
      expect(gridfinityLabelOutsideStates({ ...solid, gridfinityLabelOutsideFront: "wall" as const }).front, context).toBe("solid");
      expect(gridfinityLabelOutsidePieces({ ...solid, gridfinityLabelOutsideFront: "wall" as const }), context).toBeNull();
      expect(gridfinityLabelOutsideStates(solid).front, context).toBe("off");
    }
  });

  it("plans the bin inside a solid overhang on its own units, with a wedge on another side", () => {
    // On the half grid a wedge at 30 degrees, 13.1 mm, reaches out further than half a cell: counted against the bin's own
    // box, which leaves it out, it would take a cell off.
    const half = bin({ gridfinityHalfGrid: true });
    const wedge = gridfinityLabelWedgePatch(half, { gridfinityLabelOutsideBack: "wedge", gridfinityLabelWedgeAngle: 30 });
    const wedged = { ...half, ...wedge.fields, width: wedge.width, depth: wedge.depth };
    const ring = gridfinityOverhangPatch(wedged, { front: 10 });
    const plan = gridfinityPlan({ ...wedged, ...ring.fields, width: ring.width, depth: ring.depth, gridfinityOverhangSolid: true });
    expect(plan.count).toMatchObject({ x: 2, z: 2 });
    expect(plan.size.depth).toBeCloseTo(41.5, 9);
    expect(plan.box.depth).toBeCloseTo(41.5 + 13.1 + 10.25, 9);
  });

  it("leaves a bin too low for its wedge without it, keeping the room, and a wall too short for the label", () => {
    // 3 units without the lip: the wedge would reach below the top of the feet; 4 units without it have room.
    expect(gridfinityLabelOutsideStates(front({ gridfinityLip: false, height: 21 })).front).toBe("low");
    expect(gridfinityLabelOutsideStates(front({ gridfinityLip: false, height: 28 })).front).toBe("built");
    // A chamfer on the lip's edge lowers the wedge as much: none at 3 units, but at 4.
    expect(gridfinityLabelOutsideStates(front({ gridfinityLipChamfer: 1 })).front).toBe("low");
    expect(gridfinityLabelOutsideStates(front({ gridfinityLipChamfer: 1, height: 28 + GRIDFINITY_LIP_HEIGHT })).front).toBe("built");
    // At 3 units it takes a chamfer up to 0.1 mm and no more, at every angle, and stays over the top of the feet.
    for (const angle of [30, 35, 40, 45, 50, 55, 60]) {
      const [wedge] = gridfinityLabelOutsidePieces(front({ gridfinityLabelWedgeAngle: angle, gridfinityLipChamfer: 0.1 }))!.labelWedges;
      expect(wedge.section[3][1], `${angle}`).toBeGreaterThanOrEqual(GRIDFINITY_FOOT_HEIGHT);
      expect(gridfinityLabelOutsideStates(front({ gridfinityLabelWedgeAngle: angle, gridfinityLipChamfer: 0.11 })).front, `${angle}`).toBe("low");
    }
    // The box keeps the wedge's reach while it is not built.
    expect(gridfinityPlan(front({ gridfinityLip: false, height: 21 })).box.depth).toBeCloseTo(52.3, 9);
    // A half-grid bin one cell deep: its side walls are 20.5 - 7.5 = 13 mm straight, under the 13.2 mm a 10 mm label needs.
    const half = { ...bin({ gridfinityHalfGrid: true, depth: 20.5 }), gridfinityLabelOutsideLeft: "wedge" as const };
    expect(gridfinityLabelOutsideStates(half).left).toBe("noRoom");
  });

  it("keeps a wedge on a 6-unit bin at its top", () => {
    const [wedge] = gridfinityLabelOutsidePieces(front({ height: 42 + GRIDFINITY_LIP_HEIGHT }))!.labelWedges;
    expect(wedge.section[0][1]).toBeCloseTo(46, 9);
    expect(wedge.section[3][1]).toBeCloseTo(46 - 20.15, 2);
  });

  it("stands a pull's ridge 0.9 mm thick and upright at the wedge's foot, as high as set, within its reach and under its top", () => {
    const near = ([u, y]: [number, number]) => [expect.closeTo(u, 9), expect.closeTo(y, 9)];
    for (const angle of [30, 45, 60] as const) {
      const [wedge] = gridfinityLabelOutsidePieces(front({ gridfinityLabelWedgeAngle: angle, gridfinityLabelWedgePullFront: 2 }))!.labelWedges;
      const r = (angle * Math.PI) / 180;
      const { block, slope, reach } = MEASURES[angle];
      const foot: [number, number] = [20.75 + block + slope * Math.cos(r), 25 - slope * Math.sin(r)];
      expect(wedge.section, `${angle}`).toHaveLength(5);
      const pull = wedge.pull!;
      // A flat top 0.9 mm wide 2 mm over the foot, its outer face upright down to the foot and its inner face upright down
      // to the slope 0.9 mm in from it; at 60 degrees that is 1.8 mm up the slope, and the roof over the stop, 1.5 mm up,
      // runs on to 1.9 mm, 0.4 mm long.
      expect(pull.slice(0, 3), `${angle}`).toEqual([near([foot[0] - 0.9, foot[1] + 2]), near([foot[0], foot[1] + 2]), near(foot)]);
      const up = angle === 60 ? 1.9 : 0.9 / Math.cos(r);
      expect(pull[pull.length - 1], `${angle}`).toEqual(near([foot[0] - up * Math.cos(r), foot[1] + up * Math.sin(r)]));
      // From 55 degrees it reaches past the stop and roofs it 0.6 mm deep: one point more.
      expect(pull, `${angle}`).toHaveLength(angle === 60 ? 6 : 5);
      expect(Math.max(...pull.map(([u]) => u)), `${angle}`).toBeLessThanOrEqual(20.75 + reach);
      expect(Math.max(...pull.map(([, y]) => y)), `${angle}`).toBeLessThan(25);
    }
    // At 45 degrees the slope rises 0.9 mm under the ridge's 0.9 mm: a pull 1 mm high keeps its inner face, 0.1 mm of it.
    const at45 = (height: unknown) => gridfinityLabelOutsidePieces(front({ gridfinityLabelWedgePullFront: height }))!.labelWedges[0].pull;
    const r = Math.PI / 4;
    const foot: [number, number] = [20.75 + 3.5 + 10.31 * Math.cos(r), 25 - 10.31 * Math.sin(r)];
    const onSlope = (s: number, n = 0): [number, number] => [foot[0] - s * Math.cos(r) + n * Math.sin(r), foot[1] + s * Math.sin(r) + n * Math.cos(r)];
    expect(at45(1)).toEqual([near([foot[0] - 0.9, foot[1] + 1]), near([foot[0], foot[1] + 1]), near(foot), near(onSlope(0.9 / Math.cos(r), -0.6)), near(onSlope(0.9 / Math.cos(r)))]);
    // Lower, its top meets the slope before the ridge's 0.9 mm: 0.4 mm high it is 0.4 mm thick at the top, on the slope.
    expect(at45(0.4)).toEqual([near([foot[0], foot[1] + 0.4]), near(foot), near(onSlope(0.4 / Math.sin(r), -0.6)), near(onSlope(0.4 / Math.sin(r)))]);
    // At 60 degrees a pull 1.4 mm high meets the slope 1.62 mm up, past the stop: its roof runs on to 1.9 mm all the same,
    // the top rising from 1.4 mm at the outer face to 1.65 mm where it meets the slope, so the roof is no sliver.
    const [steep] = gridfinityLabelOutsidePieces(front({ gridfinityLabelWedgeAngle: 60, gridfinityLabelWedgePullFront: 1.4 }))!.labelWedges;
    const r60 = Math.PI / 3;
    const foot60: [number, number] = [20.75 + 2.75 + 11.54 * Math.cos(r60), 25 - 11.54 * Math.sin(r60)];
    const on60 = (s: number, n = 0): [number, number] => [foot60[0] - s * Math.cos(r60) + n * Math.sin(r60), foot60[1] + s * Math.sin(r60) + n * Math.cos(r60)];
    expect(steep.pull).toEqual([near([foot60[0], foot60[1] + 1.4]), near(foot60), near(on60(1.5, -0.6)), near(on60(1.9, -0.6)), near(on60(1.9))]);
    // The height as stored: none for 0, nothing or anything but a number, at least 0.4 mm, at most 2 mm, to 0.1 mm.
    for (const height of [0, undefined, -1, true, "1", Number.NaN]) expect(at45(height), String(height)).toBeNull();
    expect(at45(0.2)).toEqual(at45(0.4));
    expect(at45(0.01)).toEqual(at45(0.4));
    expect(at45(3)).toEqual(at45(2));
    expect(at45(1.04)).toEqual(at45(1));
    expect(gridfinityLabelOutsidePieces(front())!.labelWedges[0].pull).toBeNull();
  });

  it("keeps every pull within 40 degrees of upright and its roof over the stop at least 0.4 mm long, at every angle and height", () => {
    for (let angle = 30; angle <= 60; angle += 5) {
      const r = (angle * Math.PI) / 180;
      for (let tenths = 4; tenths <= 20; tenths += 1) {
        const height = tenths / 10;
        const context = `${angle} degrees, ${height} mm`;
        const shape = front({ gridfinityLabelWedgeAngle: angle, gridfinityLabelWedgePullFront: height });
        const [wedge] = gridfinityLabelOutsidePieces(shape)!.labelWedges;
        const pull = wedge.pull!;
        const [footU, footY] = wedge.section[2];
        // Up the slope from the foot (s) and out of its face (n).
        const slope = pull.map(([u, y]) => ({ s: -(u - footU) * Math.cos(r) + (y - footY) * Math.sin(r), n: (u - footU) * Math.sin(r) + (y - footY) * Math.cos(r) }));
        // As high as set at its outer face, standing on the foot, and nowhere past the foot or into the label's way.
        expect(pull, context).toContainEqual([expect.closeTo(footU, 9), expect.closeTo(footY + height, 9)]);
        expect(Math.max(...pull.map(([u]) => u)), context).toBeLessThanOrEqual(footU + 1e-9);
        expect(Math.min(...slope.map(({ n }) => n)), context).toBeGreaterThanOrEqual(-0.6 - 1e-9);
        // Under the slope's face it reaches no further up than the stop, or a roof at least 0.4 mm past it.
        const under = slope.filter(({ n }) => n < -1e-9).map(({ s }) => s);
        const roof = Math.max(...under) - 1.5;
        if (roof > 1e-9) expect(roof, context).toBeGreaterThanOrEqual(0.4 - 1e-9);
        // No edge shorter than 0.01 mm, which the exact body would not take.
        pull.forEach(([u, y], i) => {
          const [nu, ny] = pull[(i + 1) % pull.length];
          expect(Math.hypot(nu - u, ny - y), `${context}, edge ${i}`).toBeGreaterThan(0.01);
        });
        const triangles = gridfinityLabelledTriangles(runtime, shape);
        const near = ([x, y, z]: V) => y > GRIDFINITY_FOOT_HEIGHT + 0.01 && Math.abs(x) < 16.7 && z > 20.7;
        expect(overhangIn(triangles, 40, near), context).toBeLessThan(0.01);
      }
    }
  });

  it("draws the wedge within the box, the bin set off in it, and adds no hole through it", () => {
    for (const angle of [30, 45, 60] as const) {
      const shape = front({ gridfinityLabelWedgeAngle: angle });
      const { reach } = MEASURES[angle];
      const depth = 41.5 + reach;
      const geometry = createGridfinityGeometry(shape);
      const box = geometry.boundingBox!;
      expect(box.min.z).toBeCloseTo(-depth / 2, 2);
      expect(box.max.z).toBeLessThanOrEqual(depth / 2 + 0.002);
      expect(box.max.z).toBeGreaterThan(depth / 2 - 0.02);
      expect(box.min.x).toBeCloseTo(-20.75, 2);
      geometry.dispose();
      const [plain, wedged] = [solidOf(gridfinityLabelledTriangles(runtime, bin())), solidOf(gridfinityLabelledTriangles(runtime, shape))];
      expect(wedged.status()).toBe("NoError");
      expect(wedged.genus()).toBe(plain.genus());
      [plain, wedged].forEach((value) => value.delete());
    }
  });

  it("leaves the label's way open from the top of the block down to the stop, and solid past it, with the pull too", () => {
    for (const [angle, pull] of [30, 45, 60].flatMap((a) => [[a, 0], [a, 2]] as Array<[30 | 45 | 60, number]>)) {
      const triangles = gridfinityLabelledTriangles(runtime, front({ gridfinityLabelWedgeAngle: angle, gridfinityLabelWedgePullFront: pull }));
      const { slope } = MEASURES[angle];
      const r = (angle * Math.PI) / 180;
      // Down the middle of the label's place, 1.3 mm into the face, and at its ends under the lips.
      const start = -(1.8 * Math.cos(r)) / Math.sin(r);
      for (let u = start + 0.1; u < slope - 1.6; u += 0.5) {
        expect(filledAt(triangles, onSlope(angle, u, -1.3))).toBeLessThan(1e-6);
        expect(filledAt(triangles, onSlope(angle, u, -1.3, 14.9))).toBeLessThan(1e-6);
      }
      // The stop under the label's lower end, and the lips standing over its ends.
      expect(filledAt(triangles, onSlope(angle, slope - 0.75, -1.3))).toBeCloseTo(1e-3, 6);
      expect(filledAt(triangles, onSlope(angle, slope / 2, -0.3, 15))).toBeCloseTo(1e-3, 6);
      // The window between the lips is open to the face.
      expect(filledAt(triangles, onSlope(angle, slope / 2, -0.3, 0))).toBeLessThan(1e-6);
    }
  });

  it("needs no supports: nothing at the wedge leans more than 40 degrees, and no layer starts in the air", () => {
    const cases: Array<Record<string, unknown>> = [
      ...[30, 35, 40, 45, 50, 55, 60].flatMap((angle) => [{ gridfinityLabelWedgeAngle: angle }, ...[0.4, 1, 2].map((pull) => ({ gridfinityLabelWedgeAngle: angle, gridfinityLabelWedgePullFront: pull }))]),
      // A pull whose top rises to keep the roof over the channel's end.
      { gridfinityLabelWedgeAngle: 55, gridfinityLabelWedgePullFront: 1.3 },
      { gridfinityLabelWedgeAngle: 60, gridfinityLabelWedgePullFront: 1.3 },
      { gridfinityLipChamfer: 1, height: 28 + GRIDFINITY_LIP_HEIGHT },
      { height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityLabelWedgePullFront: 2 },
      { gridfinityLip: false, height: 28 },
    ];
    for (const fields of cases) {
      const shape = front(fields);
      const triangles = gridfinityLabelledTriangles(runtime, shape);
      // Outside the wall's face over the feet, along the wedge.
      const near = ([x, y, z]: V) => y > GRIDFINITY_FOOT_HEIGHT + 0.01 && Math.abs(x) < 16.7 && z > 20.7;
      expect(overhangIn(triangles, 40, near)).toBeLessThan(0.01);
      // Nothing outside the wall under the top of the feet.
      expect(triangles.flat().every(([, y, z]) => z < 20.76 || y >= GRIDFINITY_FOOT_HEIGHT - 1e-3)).toBe(true);
      const solid = solidOf(triangles);
      const result = checkLayersOfSolid(runtime, solid as never, {});
      solid.delete();
      expect(result.findings.filter((finding) => finding.kind === "unsupported" || finding.kind === "floatsAbove")).toEqual([]);
      // The pull prints with two lines of a 0.4 mm nozzle: the layer check finds no thin wall on it.
      const pull = gridfinityLabelOutsidePieces(shape)?.labelWedges[0].pull;
      if (pull) {
        const [u, y] = pull[2];
        const height = fields.gridfinityLabelWedgePullFront as number;
        const onPull = ({ point: [, py, pz] }: { point: number[] }) => pz > u - 0.91 && pz < u + 0.01 && py > y && py < y + height + 0.01;
        expect(result.findings.filter((finding) => finding.kind === "thinWall" && onPull(finding)), JSON.stringify(fields)).toEqual([]);
      }
    }
  }, 30_000);

  it("cuts a wedge in front of a chamfered overhang along the slope, its whole reach, so none of it hangs in the air", () => {
    // A 1-unit bin grown 30 mm to the left, the chamfer kept to its 13.85 mm room: the box is 71.75 mm wide, its grid's
    // left edge 5.625 mm left of the middle, where the slope rises from 4.75 mm to 13.85 mm higher 30.25 mm further out.
    const overhung = gridfinityOverhangPatch(bin({ gridfinityOverhangChamfer: 30 }), { left: 30 });
    const plain = { ...bin({ gridfinityOverhangChamfer: 30 }), ...overhung.fields, width: overhung.width };
    const wedge = gridfinityLabelWedgePatch(plain, { gridfinityLabelOutsideFront: "wedge" });
    const triangles = gridfinityLabelledTriangles(runtime, { ...plain, ...wedge.fields, depth: wedge.depth });
    // 12 mm left of the middle the slope is at 4.75 + 13.85 x 6.375 / 30.25 = 7.67 mm: the wedge is cut there 0.5 mm out
    // from the wall as 1.5 mm out, where its own underside is lower.
    for (const z of [21.25, 22.25]) {
      expect(filledAt(triangles, [-12, 7.87, z]), `${z}`).toBeCloseTo(1e-3, 6);
      expect(filledAt(triangles, [-12, 7.47, z]), `${z}`).toBeLessThan(1e-6);
    }
    // The layer check finds nothing more than on the bin without the wedge but the thin lips over the label's ends.
    const findings = (shape: Record<string, unknown>) => {
      const solid = solidOf(gridfinityLabelledTriangles(runtime, shape as never));
      const result = checkLayersOfSolid(runtime, solid as never, {});
      solid.delete();
      return result.findings.filter((finding) => finding.kind === "unsupported" || finding.kind === "floatsAbove" || (finding.kind === "thinWall" && finding.point[1] < 10));
    };
    expect(findings({ ...plain, ...wedge.fields, depth: wedge.depth })).toEqual(findings(plain));
  });

  it("stacks: a bin with a wedge on the same side, stood on this one, clears its wedge and its highest pull", () => {
    for (const [angle, pull] of [30, 45, 60].flatMap((a) => [[a, 0], [a, 2]] as Array<[30 | 45 | 60, number]>)) {
      const lower = solidOf(gridfinityLabelledTriangles(runtime, front({ gridfinityLabelWedgeAngle: angle, gridfinityLabelWedgePullFront: pull })));
      // A bin stood on this one rests 7 mm a unit higher, 21 mm; 0.2 mm less allows for the fit of its feet in the lip.
      const upper = lower.translate([0, 20.8, 0]);
      // Outside the wall's face, where only the wedges are.
      const outside = runtime.Manifold.cube([60, 100, 20], true).translate([0, 40, 20.76 + 10]);
      const [a, b] = [lower.intersect(outside), upper.intersect(outside)];
      const both = a.intersect(b);
      expect(a.volume(), `${angle} ${pull}`).toBeGreaterThan(100);
      expect(both.volume(), `${angle} ${pull}`).toBeLessThan(1e-6);
      [lower, upper, outside, a, b, both].forEach((value) => value.delete());
    }
  });

  it("gives the wedge a label of its own as wide as its slope leaves, with its wall's text, in the walls' order", () => {
    // A wedge at the back and a pocket at the front: the back's label comes first, though pockets are listed first.
    const back = gridfinityLabelWedgePatch(bin(), { gridfinityLabelOutsideBack: "wedge" });
    const shape = { ...bin(), ...back.fields, depth: back.depth, gridfinityLabelBackText: "Bolts", gridfinityLabelOutsideFront: "wall" as const, gridfinityLabelFrontText: "M3" };
    const labels = gridfinitySwapLabels(shape);
    expect(labels.map(({ shelf, text, width }) => ({ shelf, text, width }))).toEqual([{ shelf: { outside: "back" }, text: "Bolts", width: 8.01 }, { shelf: { outside: "front" }, text: "M3", width: 17 }]);
    for (const angle of [30, 60] as const) expect(gridfinitySwapLabels(front({ gridfinityLabelWedgeAngle: angle }))[0].width).toBe(MEASURES[angle].width);
  });

  it("lays out the wedge's label and moves the letters' colour with the bin set off in its box", () => {
    const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 41.5, rotation: 0, color: "#4f7fa8", ...front({ gridfinityLabelFrontText: "M3" }) } as WorkplaneShape);
    const plates = gridfinitySwapLabels(shape).map(({ length, width }) => canonicalizeShape({ id: "built", name: "built", kind: "box", x: 0, z: 0, elevation: 0, size: length, width: length, depth: 1, height: width, rotation: 0, color: "#000000" }));
    let n = 0;
    const [label] = gridfinitySwapLabelShapes(shape, { minX: -20.75, maxZ: 26.15, minY: 0 }, plates, "Swappable label", () => `l${(n += 1)}`);
    expect(label).toMatchObject({ gridfinityLabelOf: "g", gridfinityLabelShelf: "outside front" });
    const letters = [{ top: 1, glyphs: [[[[0, 0], [1, 0], [1, 1]] as Array<[number, number]>]] }];
    expect(gridfinityLettersInBox(front(), letters)[0].glyphs[0][0][0]).toEqual([0, -5.4]);
    // A wedge on the left sets the bin off towards the right.
    const left = gridfinityLabelWedgePatch(bin(), { gridfinityLabelOutsideLeft: "wedge" });
    expect(gridfinityLettersInBox({ ...bin(), ...left.fields, width: left.width }, letters)[0].glyphs[0][0][0]).toEqual([5.4, 0]);
  });
});

describe("labels on a wedge: the setting", () => {
  it("is offered to an AI client for each wall, with its angle and pull", () => {
    for (const wall of ["Back", "Front", "Left", "Right"]) {
      expect(lookupSettingSchema[`gridfinityLabelOutside${wall}`].enum).toEqual(["none", "wall", "wedge"]);
      const kinds = lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, ["gridfinity"]).kinds.gridfinity;
      expect(kinds).toContain(`gridfinityLabelWedgePull${wall}`);
      expect(kinds).toContain("gridfinityLabelWedgeAngle");
    }
    expect(lookupSettingSchema.gridfinityLabelWedgeAngle).toMatchObject({ type: "number", minimum: 30, maximum: 60 });
    expect(lookupSettingSchema.gridfinityLabelWedgePullFront).toMatchObject({ type: "number", minimum: 0, maximum: 2 });
  });

  it("writes a wedge given through the MCP as the panel does: the box, and the bin moved so its feet stay put", () => {
    const target = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 5, z: 2, elevation: 0, size: 41.5, rotation: 0, color: "#4f7fa8", ...bin() } as WorkplaneShape);
    expect(mcpGridfinityLabelWedgePatch(target, {}, { gridfinityLabelOutsideFront: "wedge" })).toEqual({ gridfinityLabelOutsideFront: "wedge", width: 41.5, depth: 52.3, size: 52.3, x: 5, z: 7.4 });
    // Turned a quarter, the bin's front points along x.
    expect(mcpGridfinityLabelWedgePatch({ ...target, rotation: 90 }, {}, { gridfinityLabelOutsideFront: "wedge" })).toMatchObject({ x: expect.closeTo(10.4, 9), z: expect.closeTo(2, 9) });
    const wedged = { ...target, gridfinityLabelOutsideFront: "wedge" as const, depth: 52.3, z: 7.4 };
    expect(mcpGridfinityLabelWedgePatch(wedged, {}, { gridfinityLabelOutsideFront: "none" })).toEqual({ gridfinityLabelOutsideFront: undefined, width: 41.5, depth: 41.5, size: 41.5, x: 5, z: 2 });
    // Its side switched open gives the room back, as the panel's switch does.
    expect(mcpGridfinityLabelWedgePatch(wedged, { gridfinityOpenFront: true }, { gridfinityOpenFront: true })).toEqual({ gridfinityOpenFront: true, width: 41.5, depth: 41.5, size: 41.5, x: 5, z: 2 });
    // A pocket or a wedge given to a side switched open switches it off, unless the same update switches it on.
    const open = { ...target, gridfinityOpenFront: true };
    expect(mcpGridfinityLabelWedgePatch(open, { gridfinityLabelOutsideFront: "wedge" }, { gridfinityLabelOutsideFront: "wedge" })).toEqual({ gridfinityLabelOutsideFront: "wedge", gridfinityOpenFront: false, width: 41.5, depth: 52.3, size: 52.3, x: 5, z: 7.4 });
    expect(mcpGridfinityLabelWedgePatch(open, { gridfinityLabelOutsideFront: "wall" }, { gridfinityLabelOutsideFront: "wall" })).toMatchObject({ gridfinityLabelOutsideFront: "wall", gridfinityOpenFront: false, depth: 41.5 });
    expect(mcpGridfinityLabelWedgePatch(open, { gridfinityLabelOutsideFront: "wedge", gridfinityOpenFront: true }, { gridfinityLabelOutsideFront: "wedge", gridfinityOpenFront: true })).toEqual({ gridfinityLabelOutsideFront: "wedge", gridfinityOpenFront: true, width: 41.5, depth: 41.5, size: 41.5, x: 5, z: 2 });
    expect(mcpGridfinityLabelWedgePatch(open, {}, { gridfinityLabelOutsideFront: "none" })).toEqual({ gridfinityLabelOutsideFront: undefined, width: 41.5, depth: 41.5, size: 41.5, x: 5, z: 2 });
    // The floor changes no wedge's room, so it is left to the update's own settings.
    expect(mcpGridfinityLabelWedgePatch(wedged, { gridfinityFloorHeight: 25.4 }, { gridfinityFloorHeight: 25.4 })).toEqual({});
    expect(mcpGridfinityLabelWedgePatch(wedged, {}, { gridfinityLabelWedgeAngle: 33 })).toMatchObject({ gridfinityLabelWedgeAngle: 35, depth: expect.closeTo(41.5 + 12.32, 9) });
    // With an overhang on the same side in the same update, the overhang takes the wedge's place.
    const patch = mcpGridfinityOverhangPatch(wedged, {}, { gridfinityOverhangFront: 10 });
    expect(mcpGridfinityLabelWedgePatch(wedged, { ...patch, gridfinityOverhangFront: 10 }, { gridfinityOverhangFront: 10, gridfinityLabelWedgeAngle: 30 })).toMatchObject({ depth: 51.75, z: patch.z });
    expect(mcpGridfinityLabelWedgePatch(target, {}, { x: 3 })).toEqual({});
    // As the editor calls it, the update's own settings already in the patch: the box is grown from the bin as it was.
    const at30 = { ...wedged, gridfinityLabelWedgeAngle: 30, depth: 54.6, z: 8.55 };
    expect(mcpGridfinityLabelWedgePatch(at30, { gridfinityLabelWedgeAngle: 35 }, { gridfinityLabelWedgeAngle: 35 })).toMatchObject({ gridfinityLabelWedgeAngle: 35, depth: expect.closeTo(41.5 + 12.32, 9), z: expect.closeTo(8.55 - (13.1 - 12.32) / 2, 9) });
    expect(mcpGridfinityLabelWedgePatch(target, { gridfinityLabelOutsideFront: "wedge" }, { gridfinityLabelOutsideFront: "wedge" })).toMatchObject({ depth: 52.3, z: 7.4 });
    // A wall label that is none of the choices is left out as the settings leave it, and keeps the wedge and its room.
    expect(mcpGridfinityLabelWedgePatch(wedged, {}, { gridfinityLabelOutsideFront: "pocket" })).toEqual({});
    // The editor's update writes it after the overhang, which a wedge may give way to.
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8").replace(/\r\n/g, "\n");
    expect(editor).toMatch(/Object\.assign\(patch, mcpGridfinityOverhangPatch\(target, patch, params\)\);\s+(?:\/\/[^\n]*\s+)*Object\.assign\(patch, mcpGridfinityLabelWedgePatch\(target, patch, params\)\);/);
    expect(mcpGridfinityLabelWedgePatch({ ...target, gridfinityType: "baseplate" }, {}, { gridfinityLabelOutsideFront: "wedge" })).toEqual({});
    // A bin turned into a tray in the same update takes no wedge, nor its room.
    expect(mcpGridfinityLabelWedgePatch(target, { gridfinityType: "tray" }, { gridfinityType: "tray", gridfinityLabelOutsideFront: "wedge" })).toEqual({});
  });

  it("carries the wedge, its angle and its pull to every place that builds or keeps the bin", async () => {
    const fields = { ...front({ gridfinityLabelWedgeAngle: 30 }), gridfinityLabelWedgePullFront: 1 };
    const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, rotation: 0, color: "#4f7fa8", ...fields } as unknown as WorkplaneShape);
    const off = { ...shape, gridfinityLabelWedgePullFront: undefined };
    // The pull's ridge top, 1 mm over the foot at 25 - 9.06 x sin 30 = 20.47 mm, is in the mesh and the view only with the pull.
    const ridgeAt = (ys: number[]) => ys.some((y) => Math.abs(y - 21.47) < 0.01);
    const viewYs = (s: WorkplaneShape) => {
      const ys: number[] = [];
      createShapeObject(s, false, undefined, false).traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const position = child.geometry.getAttribute("position");
          for (let i = 0; i < position.count; i += 1) ys.push(position.getY(i));
        }
      });
      return ys;
    };
    expect(ridgeAt(meshForShape(shape).vertices.map(([, y]) => y))).toBe(true);
    expect(ridgeAt(meshForShape(off).vertices.map(([, y]) => y))).toBe(false);
    expect(ridgeAt(viewYs(shape))).toBe(true);
    expect(ridgeAt(viewYs(off))).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(off));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(off));
    // The angle alone, the box kept, changes the body too.
    const steeper = { ...shape, gridfinityLabelWedgeAngle: 35 };
    expect(shapeGeometrySignature(steeper)).not.toBe(shapeGeometrySignature(shape));
    expect(tapeShapeTopologyKey(steeper)).not.toBe(tapeShapeTopologyKey(shape));
    expect(workplaneShapesEqual(shape, off)).toBe(false);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityLabelWedgeAngle: 35 })).toBe(false);
    // Every wall's pull counts, not only the front's, and its height.
    for (const wall of ["Back", "Front", "Left", "Right"] as const) {
      const flipped = { ...shape, [`gridfinityLabelWedgePull${wall}`]: (shape[`gridfinityLabelWedgePull${wall}`] ?? 0) + 0.5 };
      expect(workplaneShapesEqual(shape, flipped), wall).toBe(false);
      expect(tapeShapeTopologyKey(flipped), wall).not.toBe(tapeShapeTopologyKey(shape));
      expect(shapeGeometrySignature(flipped), wall).not.toBe(shapeGeometrySignature(shape));
    }
    const kept = { gridfinityLabelOutsideFront: "wedge", gridfinityLabelWedgeAngle: 30, gridfinityLabelWedgePullFront: 1 };
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ ...kept, depth: 54.6 });
    expect(sceneShape(shape)).toMatchObject(kept);
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: kept });
    expect(normalizeShapeCustomizations({ gridfinity: kept }, {})).toMatchObject({ gridfinity: kept });
    // Every wall's pull is kept as the panel holds it, 0 for none, and anything but a number left out; each wall takes
    // each height in turn.
    const heights = [[0.2, 0.4], [0, 0], [3, 2], [1.04, 1]] as const;
    for (let turn = 0; turn < heights.length; turn += 1) {
      const pulls = (side: 0 | 1) => Object.fromEntries((["Back", "Front", "Left", "Right"] as const).map((wall, index) => [`gridfinityLabelWedgePull${wall}`, heights[(index + turn) % heights.length][side]]));
      expect(normalizeShapeCustomizations({ gridfinity: pulls(0) }, {}), String(turn)).toMatchObject({ gridfinity: pulls(1) });
    }
    for (const value of ["yes", true]) expect(normalizeShapeCustomizations({ gridfinity: { gridfinityLabelWedgePullBack: value } }, {}).gridfinity?.gridfinityLabelWedgePullBack, String(value)).toBeUndefined();
    expect(shapeDefaultsFromShape(shape)).toMatchObject(kept);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    // A new bin from saved settings with a wedge gets the wedge's room on top of its units.
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, kept)).toMatchObject({ ...kept, depth: 41.5 + 13.1 });
    // On a side switched open the wedge takes no room, so a 1 x 1 bin keeps its own depth.
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...kept, gridfinityOpenFront: true, width: 41.5, depth: 41.5 })).toMatchObject({ depth: 41.5 });
    // An angle between the steps is kept at the nearest, and a pull's height as the panel holds it, 0 and anything but a
    // number as none.
    expect(canonicalizeShape({ ...shape, gridfinityLabelWedgeAngle: 33 }).gridfinityLabelWedgeAngle).toBe(35);
    for (const [height, stored] of [[0.2, 0.4], [3, 2], [1.04, 1], [0, undefined], [true, undefined]] as const) {
      expect(canonicalizeShape({ ...shape, gridfinityLabelWedgePullFront: height } as unknown as WorkplaneShape).gridfinityLabelWedgePullFront, String(height)).toBe(stored);
    }
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "wedge", projectName: "Wedge", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject(kept);
    // Saving keeps a pull's height only as a number; a file that gives it otherwise is refused.
    const files = unzipSync(await save([shape]));
    const project = JSON.parse(strFromU8(files["project.json"])) as { states: Array<{ nodes: Array<{ definition: Record<string, unknown> }> }> };
    project.states[0].nodes[0].definition.gridfinityLabelWedgePullFront = true;
    files["project.json"] = strToU8(JSON.stringify(project));
    await expect(importLylProject(zipSync(files))).rejects.toThrow("gridfinityLabelWedgePullFront must be a finite number");
    await expect(importLylProject(await save([{ ...shape, gridfinityLabelWedgeAngle: "45" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityLabelWedgeAngle must be a finite number");
  });
});

// Antigravity on #2767: a change of type through the MCP keeps the units, with the wedges' reach counted as the panel does.
describe("a change of type with wedges through the MCP", () => {
  const shape = (fields: Record<string, unknown>) => ({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 83.5, rotation: 0, color: "#4f7fa8", ...bin(fields) }) as WorkplaneShape;
  const wedges = { gridfinityLabelOutsideFront: "wedge", gridfinityLabelOutsideBack: "wedge" } as const;

  it("turns a 2 x 2 bin with wedges into a 2 x 2 baseplate", () => {
    const target = shape({ width: 83.5, depth: 83.5 + 2 * MEASURES[45].reach, ...wedges });
    const patch = { gridfinityType: "baseplate" as const };
    expect(mcpGridfinityPaddingPatch(target, patch, patch)).toMatchObject({ width: 84, depth: 84 });
  });

  it("keeps the units when the same call takes the wedges away", () => {
    const binWith = shape({ width: 83.5, depth: 83.5 + 2 * MEASURES[45].reach, ...wedges });
    const toPlate = { gridfinityType: "baseplate" as const, gridfinityLabelOutsideFront: "wall" as const, gridfinityLabelOutsideBack: "wall" as const };
    expect(mcpGridfinityPaddingPatch(binWith, toPlate, toPlate)).toMatchObject({ width: 84, depth: 84 });

    const plate = shape({ gridfinityType: "baseplate", width: 84, depth: 84, ...wedges });
    const toBin = { gridfinityType: "bin" as const, gridfinityLabelOutsideFront: undefined, gridfinityLabelOutsideBack: undefined };
    expect(mcpGridfinityPaddingPatch(plate, toBin, toBin).depth).toBeCloseTo(83.5, 5);
  });

  it("turns a 2 x 2 baseplate into a 2 x 2 bin given wedges with it", () => {
    const target = shape({ gridfinityType: "baseplate", width: 84, depth: 84 });
    const patch = { gridfinityType: "bin" as const, ...wedges };
    const sized = mcpGridfinityPaddingPatch(target, patch, patch);
    expect(sized.width).toBeCloseTo(83.5, 5);
    expect(sized.depth).toBeCloseTo(83.5 + 2 * MEASURES[45].reach, 0);
  });
});
