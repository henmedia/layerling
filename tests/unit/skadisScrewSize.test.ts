import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_BOARD,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_SCREW_SIZE,
  DEFAULT_SKADIS_SPACER,
  normalizeSkadisScrewSize,
  SKADIS_BOSS_DIAMETER,
  SKADIS_SCREW_HEAD,
  SKADIS_SCREW_HOLE,
  SKADIS_SLOT_HEIGHT,
  skadisBoardLayout,
  skadisScrewHole,
} from "@/lib/skadisGeometry";
import { MAX_SKADIS_SCREW_SIZE, MIN_SKADIS_SCREW_SIZE, SKADIS_SLOT_WIDTH } from "@/lib/shapeSettingLimits";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

/*
 * The screw size of the Nordic Board (Discussion #2674): a large board or heavy things want a larger wood screw, and
 * the hole and the countersink follow it.
 */

type Point = { x: number; y: number };

/** The least distance between a screw hole's centre and the nearest slot's edge. */
function clearOfSlots(screw: Point, slots: Point[], gap: number) {
  return Math.min(...slots.map((slot) => {
    const dx = Math.max(0, Math.abs(screw.x - slot.x) - (SKADIS_SLOT_WIDTH + 2 * gap) / 2);
    const dy = Math.max(0, Math.abs(screw.y - slot.y) - (SKADIS_SLOT_HEIGHT + 2 * gap) / 2);
    return Math.hypot(dx, dy);
  }));
}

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

describe("Nordic Board screw size (Discussion #2674)", () => {
  it("keeps the usual 4 mm screw unless another is chosen, and holds the size to its range", () => {
    expect(normalizeSkadisScrewSize(undefined)).toBe(DEFAULT_SKADIS_SCREW_SIZE);
    expect(normalizeSkadisScrewSize(Number.NaN)).toBe(DEFAULT_SKADIS_SCREW_SIZE);
    expect(normalizeSkadisScrewSize(1)).toBe(MIN_SKADIS_SCREW_SIZE);
    expect(normalizeSkadisScrewSize(20)).toBe(MAX_SKADIS_SCREW_SIZE);
    expect(normalizeSkadisScrewSize(5)).toBe(5);
    // The 4 mm screw keeps the hole and the countersink the board has always had.
    expect(skadisScrewHole()).toEqual({ hole: SKADIS_SCREW_HOLE, head: SKADIS_SCREW_HEAD });
    expect(skadisScrewHole(6)).toEqual({ hole: 6.5, head: 13 });
    expect(skadisScrewHole(3)).toEqual({ hole: 3.5, head: 7 });
  });

  it("fits every size in the boss and keeps its countersink clear of the slots", () => {
    const layout = skadisBoardLayout(600, 600, DEFAULT_SKADIS_CLEARANCE, true, undefined, 60);
    const { hole, head } = skadisScrewHole(MAX_SKADIS_SCREW_SIZE);
    // At least 2.5 mm of wall round the largest hole in the boss.
    expect((SKADIS_BOSS_DIAMETER - hole) / 2).toBeGreaterThanOrEqual(2.5);
    for (const screw of layout.screws) expect(clearOfSlots(screw, layout.slots, DEFAULT_SKADIS_CLEARANCE)).toBeGreaterThan(head / 2 + 1);
  });

  it("builds the board as before with the 4 mm screw, and takes more out for a larger one", () => {
    const depth = DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER;
    const shape = { width: 200, height: 200, depth, skadisPart: "board" as const, skadisClearance: DEFAULT_SKADIS_CLEARANCE };
    const usual = signedVolume(createSkadisGeometry(shape));
    expect(signedVolume(createSkadisGeometry({ ...shape, skadisScrewSize: 4 }))).toBeCloseTo(usual, 3);
    const small = signedVolume(createSkadisGeometry({ ...shape, skadisScrewSize: 3 }));
    const large = createSkadisGeometry({ ...shape, skadisScrewSize: 6 });
    expect(small).toBeGreaterThan(usual);
    expect(signedVolume(large)).toBeLessThan(usual);
    // Four corner holes: the 6 mm one takes about the larger hole through the boss and board, and the larger countersink.
    const taken = usual - signedVolume(large);
    const holes = 4 * Math.PI * ((6.5 / 2) ** 2 - (4.5 / 2) ** 2) * depth;
    expect(taken).toBeGreaterThan(holes * 0.9);
    expect(taken).toBeLessThan(holes * 2);
    expect(large.boundingBox!.max.z - large.boundingBox!.min.z).toBeCloseTo(depth, 1);
  });

  it("comes from the library with the size, and is kept and checked in the saved settings", () => {
    const asset = libraryShapeAssets.find((item) => item.id === "skadisBoard")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }).skadisScrewSize).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisScrewSize: 5 }).skadisScrewSize).toBe(5);
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisScrewSize: 4 }).skadisScrewSize).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisScrewSize: 5, skadisScrewHoles: false }).skadisScrewSize).toBeUndefined();
    expect(normalizeShapeCustomizations({ skadis: { skadisScrewSize: 50 } }).skadis?.skadisScrewSize).toBe(MAX_SKADIS_SCREW_SIZE);
    expect(normalizeShapeCustomizations({ skadis: { skadisScrewSize: 5 } }).skadis?.skadisScrewSize).toBe(5);
    expect(normalizeShapeCustomizations({ skadis: { skadisScrewSize: "big" } }).skadis?.skadisScrewSize).toBeUndefined();
  });
});
