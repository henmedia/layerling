import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_BOARD,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_SCREW_SPACING,
  DEFAULT_SKADIS_SPACER,
  MIN_SKADIS_SCREW_SPACING,
  normalizeSkadisOpenEdges,
  normalizeSkadisScrewSpacing,
  SKADIS_BOSS_DIAMETER,
  SKADIS_SLOT_HEIGHT,
  skadisBoardLayout,
  skadisBoardPieces,
} from "@/lib/skadisGeometry";
import { MAX_SKADIS_SCREW_SPACING, SKADIS_SLOT_WIDTH } from "@/lib/shapeSettingLimits";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

/*
 * More screw holes on a large Nordic Board (Discussion #2533): a 300 x 320 mm board hung on a wall wants more than the
 * four corners, and none of them may cover a slot.
 */

type Point = { x: number; y: number };

/** The least distance between a screw boss's centre and the nearest slot's edge. */
function clearOfSlots(screw: Point, slots: Point[], gap: number) {
  return Math.min(...slots.map((slot) => {
    const dx = Math.max(0, Math.abs(screw.x - slot.x) - (SKADIS_SLOT_WIDTH + 2 * gap) / 2);
    const dy = Math.max(0, Math.abs(screw.y - slot.y) - (SKADIS_SLOT_HEIGHT + 2 * gap) / 2);
    return Math.hypot(dx, dy);
  }));
}

const sorted = (values: number[]) => [...new Set(values.map((value) => Math.round(value * 1000) / 1000))].sort((a, b) => a - b);

function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const at = (i: number) => (index ? index.getX(i) : i);
  let volume = 0;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
    const ax = position.getX(a), ay = position.getY(a), az = position.getZ(a);
    const bx = position.getX(b), by = position.getY(b), bz = position.getZ(b);
    const cx = position.getX(c), cy = position.getY(c), cz = position.getZ(c);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Nordic Board screw spacing (Discussion #2533)", () => {
  it("keeps the four corners without a spacing, as before", () => {
    expect(skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE, true, undefined, 0)).toEqual(skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE));
    expect(skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE).screws).toHaveLength(4);
    expect(skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE, false, undefined, 100).screws).toEqual([]);
  });

  it("holds the spacing to its range, 0 and anything not a number for the corners only", () => {
    expect(normalizeSkadisScrewSpacing(undefined)).toBe(0);
    expect(normalizeSkadisScrewSpacing(Number.NaN)).toBe(0);
    expect(normalizeSkadisScrewSpacing(-5)).toBe(0);
    expect(normalizeSkadisScrewSpacing(0)).toBe(0);
    expect(normalizeSkadisScrewSpacing(10)).toBe(MIN_SKADIS_SCREW_SPACING);
    expect(normalizeSkadisScrewSpacing(5000)).toBe(MAX_SKADIS_SCREW_SPACING);
    expect(normalizeSkadisScrewSpacing(150)).toBe(150);
  });

  it("puts more screw holes on a 300 x 320 mm board, spread out, each clear of every slot", () => {
    const corners = skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE);
    const layout = skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE, true, undefined, 100);
    expect(layout.slots).toEqual(corners.slots);
    // The outer columns are 260 mm apart, so four screw columns (about 87 mm apart), each with four screws up the board.
    const xs = sorted(layout.screws.map((screw) => screw.x));
    expect(xs).toEqual([-130, -50, 50, 130]);
    expect(layout.screws).toHaveLength(16);
    for (const x of xs) {
      const ys = sorted(layout.screws.filter((screw) => Math.abs(screw.x - x) < 1e-6).map((screw) => screw.y));
      expect(ys).toHaveLength(4);
      for (let i = 1; i < ys.length; i += 1) expect(ys[i] - ys[i - 1]).toBeLessThanOrEqual(100 + 20 + 1e-6);
    }
    // The corners stay where they were.
    for (const corner of corners.screws) expect(layout.screws).toContainEqual(corner);
    // No two neighbouring screw columns further apart than the spacing and one grid step.
    for (let i = 1; i < xs.length; i += 1) expect(xs[i] - xs[i - 1]).toBeLessThanOrEqual(100 + 20 + 1e-6);
    for (const screw of layout.screws) {
      expect(clearOfSlots(screw, layout.slots, DEFAULT_SKADIS_CLEARANCE)).toBeGreaterThan(SKADIS_BOSS_DIAMETER / 2);
      expect(layout.slots.some((slot) => Math.abs(slot.x - screw.x) < 1e-6 && Math.abs(slot.y - screw.y) < 1e-6)).toBe(false);
    }
    // No two bosses overlap.
    for (const a of layout.screws) {
      for (const b of layout.screws) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(SKADIS_BOSS_DIAMETER);
    }
  });

  it("gives more screws the smaller the spacing, and keeps them inside open edges", () => {
    const count = (spacing: number) => skadisBoardLayout(600, 600, DEFAULT_SKADIS_CLEARANCE, true, undefined, spacing).screws.length;
    expect(count(MIN_SKADIS_SCREW_SPACING)).toBeGreaterThan(count(DEFAULT_SKADIS_SCREW_SPACING));
    expect(count(DEFAULT_SKADIS_SCREW_SPACING)).toBeGreaterThan(count(1000));
    expect(count(1000)).toBe(4);
    const open = normalizeSkadisOpenEdges("left,right,top,bottom");
    const layout = skadisBoardLayout(320, 320, DEFAULT_SKADIS_CLEARANCE, true, open, MIN_SKADIS_SCREW_SPACING);
    expect(layout.screws.length).toBeGreaterThan(4);
    for (const screw of layout.screws) {
      expect(160 - Math.abs(screw.x)).toBeGreaterThanOrEqual(SKADIS_BOSS_DIAMETER / 2);
      expect(Math.min(screw.y, 320 - screw.y)).toBeGreaterThanOrEqual(SKADIS_BOSS_DIAMETER / 2);
      expect(clearOfSlots(screw, layout.slots, DEFAULT_SKADIS_CLEARANCE)).toBeGreaterThan(SKADIS_BOSS_DIAMETER / 2);
    }
  });

  it("keeps the joints of a split board clear of the added bosses", () => {
    const spacing = 100;
    const split = skadisBoardPieces(300, 320, 256, DEFAULT_SKADIS_CLEARANCE, true, 0, undefined, spacing);
    const layout = skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE, true, undefined, spacing);
    expect(split.pieces.length).toBeGreaterThan(1);
    for (const joint of split.joints) {
      const point = joint.axis === "x" ? { x: joint.at, y: joint.along } : { x: joint.along, y: joint.at };
      for (const screw of layout.screws) expect(Math.hypot(point.x - screw.x, point.y - screw.y)).toBeGreaterThan(SKADIS_BOSS_DIAMETER / 2);
    }
  });

  it("builds a closed board with a boss behind every added screw hole", () => {
    const depth = DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER;
    const shape = { width: 300, height: 320, depth, skadisPart: "board" as const, skadisClearance: DEFAULT_SKADIS_CLEARANCE };
    const corners = createSkadisGeometry(shape);
    const more = createSkadisGeometry({ ...shape, skadisScrewSpacing: 100 });
    const added = skadisBoardLayout(300, 320, DEFAULT_SKADIS_CLEARANCE, true, undefined, 100).screws.length - 4;
    const boss = Math.PI * (SKADIS_BOSS_DIAMETER / 2) ** 2 * DEFAULT_SKADIS_SPACER;
    const grown = signedVolume(more) - signedVolume(corners);
    // Each added boss brings its cylinder, less its screw hole and countersink.
    expect(grown).toBeGreaterThan(added * boss * 0.6);
    expect(grown).toBeLessThan(added * boss);
    expect(more.boundingBox!.max.z - more.boundingBox!.min.z).toBeCloseTo(depth, 1);
  });

  it("comes from the library with the spacing, and is kept and checked in the saved settings", () => {
    const asset = libraryShapeAssets.find((item) => item.id === "skadisBoard")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }).skadisScrewSpacing).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisScrewSpacing: 120 }).skadisScrewSpacing).toBe(120);
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisScrewSpacing: 120, skadisScrewHoles: false }).skadisScrewSpacing).toBeUndefined();
    const saved = normalizeShapeCustomizations({ skadis: { skadisScrewSpacing: 5000 } });
    expect(saved.skadis?.skadisScrewSpacing).toBe(MAX_SKADIS_SCREW_SPACING);
    // A spacing below the least is built and reported as the least; 0 or less switches the added screws off again.
    expect(normalizeShapeCustomizations({ skadis: { skadisScrewSpacing: 30 } }).skadis?.skadisScrewSpacing).toBe(MIN_SKADIS_SCREW_SPACING);
    expect(normalizeShapeCustomizations({ skadis: { skadisScrewSpacing: -1 } }).skadis?.skadisScrewSpacing).toBe(0);
    expect(normalizeShapeCustomizations({ skadis: { skadisScrewSpacing: "far" } }).skadis?.skadisScrewSpacing).toBeUndefined();
  });
});
