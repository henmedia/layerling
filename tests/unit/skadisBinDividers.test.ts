import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_DIVIDER_THICKNESS,
  normalizeSkadisDividers,
  normalizeSkadisDividerThickness,
  SKADIS_INSERT_PLATE,
  SKADIS_INSERT_PLAY,
  SKADIS_PART_START,
  skadisDepthForHolder,
  skadisDividerPlan,
} from "@/lib/skadisGeometry";
import { MAX_SKADIS_DIVIDERS, MAX_SKADIS_DIVIDER_THICKNESS, MIN_SKADIS_DIVIDER_HEIGHT } from "@/lib/shapeSettingLimits";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshPartCountOfPositions } from "@/lib/meshPartCount";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { MESSAGES_EN } from "@/lib/messages.en";

/*
 * The Nordic Box's dividers (Discussion #2751): walls on its floor for compartments, as the Hollow tool gives a hollowed
 * box, fixed to the box or as a loose insert that lies in it.
 */

function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  let volume = 0;
  for (let i = 0; i < position.count; i += 3) {
    const ax = position.getX(i), ay = position.getY(i), az = position.getZ(i);
    const bx = position.getX(i + 1), by = position.getY(i + 1), bz = position.getZ(i + 1);
    const cx = position.getX(i + 2), cy = position.getY(i + 2), cz = position.getZ(i + 2);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

function parts(geometry: THREE.BufferGeometry) {
  return meshPartCountOfPositions(geometry.getAttribute("position").array, 0.0005);
}

const start = SKADIS_PART_START.bin;
const bin = { width: start.width, height: start.height, depth: skadisDepthForHolder(start.holder), skadisPart: "bin" as const };

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Nordic Box dividers (Discussion #2751)", () => {
  it("holds the counts and the thickness to their ranges", () => {
    expect(normalizeSkadisDividers(undefined)).toBe(0);
    expect(normalizeSkadisDividers(2.4)).toBe(2);
    expect(normalizeSkadisDividers(-3)).toBe(0);
    expect(normalizeSkadisDividers(50)).toBe(MAX_SKADIS_DIVIDERS);
    expect(normalizeSkadisDividerThickness(undefined)).toBe(DEFAULT_SKADIS_DIVIDER_THICKNESS);
    expect(normalizeSkadisDividerThickness(20)).toBe(MAX_SKADIS_DIVIDER_THICKNESS);
  });

  it("spreads the dividers evenly over the inside and counts the compartments", () => {
    expect(skadisDividerPlan(bin)).toBeNull();
    const plan = skadisDividerPlan({ ...bin, skadisDividersX: 2, skadisDividersZ: 1 })!;
    expect(plan.compartments).toBe(6);
    // 80 mm wide with 2 mm walls: 76 mm inside, less two 1.2 mm dividers, in three.
    expect(plan.compartmentWidth).toBeCloseTo((76 - 2 * 1.2) / 3, 6);
    expect(plan.xs[0] - plan.x0).toBeCloseTo(plan.x1 - plan.xs[1], 6);
    expect(plan.zs[0]).toBeCloseTo((plan.z0 + plan.z1) / 2, 6);
    // Up to the rim unless set lower, and never lower than the least height.
    expect(plan.top).toBeCloseTo(bin.height, 6);
    expect(skadisDividerPlan({ ...bin, skadisDividersX: 1, skadisDividerHeight: 20 })!.top).toBeCloseTo(2 + 20, 6);
    expect(skadisDividerPlan({ ...bin, skadisDividersX: 1, skadisDividerHeight: 0 })!.top).toBeCloseTo(2 + MIN_SKADIS_DIVIDER_HEIGHT, 6);
    // Only the box has them, and only with room for them.
    expect(skadisDividerPlan({ ...bin, skadisPart: "cup", skadisDividersX: 2 })).toBeNull();
    expect(skadisDividerPlan({ ...bin, width: 20, skadisDividersX: 8, skadisDividerThickness: 5 })).toBeNull();
  });

  it("joins fixed dividers to the box as one closed body with more material", () => {
    const plain = createSkadisGeometry(bin);
    const divided = createSkadisGeometry({ ...bin, skadisDividersX: 2, skadisDividersZ: 1 });
    expect(parts(divided)).toBe(1);
    const plan = skadisDividerPlan({ ...bin, skadisDividersX: 2, skadisDividersZ: 1 })!;
    const height = plan.top - plan.bottom;
    // Two walls across the depth and one across the width, less where they cross, give or take their ends in the walls.
    const expected = (2 * (plan.z1 - plan.z0) + (plan.x1 - plan.x0) - 2 * plan.thickness) * plan.thickness * height;
    const added = signedVolume(divided) - signedVolume(plain);
    expect(added).toBeGreaterThan(expected * 0.95);
    expect(added).toBeLessThan(expected * 1.1);
    // The box keeps its size: the dividers stay inside it.
    divided.computeBoundingBox();
    plain.computeBoundingBox();
    expect(divided.boundingBox!.max.y).toBeCloseTo(plain.boundingBox!.max.y, 4);
    expect(divided.boundingBox!.max.z).toBeCloseTo(plain.boundingBox!.max.z, 4);
  });

  it("follows a label holder's pocket and keeps grip notches open", () => {
    const options = { ...bin, skadisDividersX: 1, skadisLabel: true, skadisNotchLeft: true, skadisNotchRight: true };
    const plan = skadisDividerPlan(options)!;
    expect(plan.z1).toBeLessThan(skadisDividerPlan({ ...bin, skadisDividersX: 1 })!.z1);
    expect(parts(createSkadisGeometry(options))).toBe(1);
    // An along divider meets the notches in the side walls; they stay as deep as without it.
    const along = { ...bin, skadisDividersZ: 1, skadisNotchLeft: true };
    const withNotch = signedVolume(createSkadisGeometry(along));
    const noNotch = signedVolume(createSkadisGeometry({ ...along, skadisNotchLeft: undefined }));
    const notchOnly = signedVolume(createSkadisGeometry({ ...bin, skadisNotchLeft: true })) - signedVolume(createSkadisGeometry(bin));
    expect(withNotch - noNotch).toBeCloseTo(notchOnly, 0);
  });

  it("makes a loose insert a second body that fits the box with play", () => {
    const options = { ...bin, skadisDividersX: 2, skadisDividerInsert: true };
    const plan = skadisDividerPlan(options)!;
    const fixed = skadisDividerPlan({ ...bin, skadisDividersX: 2 })!;
    expect(plan.insert).not.toBeNull();
    expect(plan.insert!.x0).toBeCloseTo(fixed.x0 + SKADIS_INSERT_PLAY, 6);
    expect(plan.insert!.z1).toBeCloseTo(fixed.z1 - SKADIS_INSERT_PLAY, 6);
    expect(plan.bottom).toBeCloseTo(fixed.bottom + SKADIS_INSERT_PLATE, 1);
    const geometry = createSkadisGeometry(options);
    expect(parts(geometry)).toBe(2);
    // The box itself is as without dividers; the insert adds its plate, its wall and its dividers.
    expect(signedVolume(geometry)).toBeGreaterThan(signedVolume(createSkadisGeometry(bin)) + (plan.insert!.x1 - plan.insert!.x0) * (plan.insert!.z1 - plan.insert!.z0) * SKADIS_INSERT_PLATE * 0.9);
  });

  it("comes from the library with the dividers, and is kept and checked in the saved settings", () => {
    const asset = libraryShapeAssets.find((item) => item.id === "skadisBin")!;
    const plain = makeShapeFromAsset(asset, { x: 0, z: 0 });
    expect(plain.skadisDividersX).toBeUndefined();
    const made = makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisDividersX: 3, skadisDividerInsert: true, skadisDividerThickness: 1.6 });
    expect(made.skadisDividersX).toBe(3);
    expect(made.skadisDividersZ).toBeUndefined();
    expect(made.skadisDividerInsert).toBe(true);
    expect(made.skadisDividerThickness).toBe(1.6);
    // Without a divider the other settings are not kept.
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisDividerInsert: true }).skadisDividerInsert).toBeUndefined();
    const saved = normalizeShapeCustomizations({ skadis: { skadisDividersX: 30, skadisDividersZ: 1.6, skadisDividerThickness: 0.1, skadisDividerInsert: true } }).skadis!;
    expect(saved.skadisDividersX).toBe(MAX_SKADIS_DIVIDERS);
    expect(saved.skadisDividersZ).toBe(2);
    expect(saved.skadisDividerThickness).toBe(0.8);
    expect(saved.skadisDividerInsert).toBe(true);
    // A tall box keeps its divider height as a saved default.
    expect(normalizeShapeCustomizations({ skadis: { skadisDividersX: 1, skadisDividerHeight: 600 } }).skadis!.skadisDividerHeight).toBe(600);
  });

  it("names every new setting in English", () => {
    for (const key of ["prop.skadisDividersAcross", "prop.skadisDividersAlong", "prop.skadisDividerThickness", "prop.skadisDividerHeight", "prop.skadisDividerInsert", "skadis.dividersHint", "skadis.dividersCount", "skadis.dividersNoRoom", "skadis.dividerInsertHint", "skadis.dividerHeightHint"] as const) {
      expect(MESSAGES_EN[key].length).toBeGreaterThan(5);
    }
  });
});
