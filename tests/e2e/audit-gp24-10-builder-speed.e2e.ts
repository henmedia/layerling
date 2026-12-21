import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { brickSolid } from "@/lib/brickSolid";
import { GRIDFINITY_LIP_HEIGHT } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cadModifierHelicalGearForShape, cadModifierThreadForShape } from "@/lib/cadProfileExtrusion";
import { DEFAULT_WORM_DIAMETER_FACTOR, DEFAULT_WORM_LENGTH, wormOuterDiameter } from "@/lib/gearGeometry";
import { helicalGearPartSolid } from "@/lib/gearSolid";
import { threadPartSolid } from "@/lib/threadSolid";

let rawCad: OcctKernel;

function countedCad(cad: OcctKernel) {
  const counts = new Map<string, number>();
  const proxy = new Proxy(cad, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      const name = String(prop);
      return (...args: unknown[]) => {
        counts.set(name, (counts.get(name) ?? 0) + 1);
        return value.apply(target, args);
      };
    },
  });
  return { cad: proxy, count: (name: string) => counts.get(name) ?? 0 };
}

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  rawCad = await OcctKernel.init({ wasm });
}, 60_000);

describe("audit gp24-10: exact builder speedups without redundant kernel work", () => {
  it("brickSolid hollow cone v2 skips tubes outside z=0 cavity radius and avoids fuseAll on boundary tubes", () => {
    const mark = rawCad.checkpoint();
    try {
      const { cad, count } = countedCad(rawCad);
      const solid = brickSolid(cad, {
        brickType: "cone",
        brickLength: 6,
        brickWidth: 6,
        brickPlates: 3,
        brickHollow: true,
        brickV2: true,
      });
      expect(rawCad.isValid(solid)).toBe(true);
      expect(rawCad.getSubShapes(solid, "edge").length).toBe(203);
      expect(count("fuseAll")).toBe(0);
      expect(count("makeCompound")).toBe(1);
    } finally {
      rawCad.releaseSince(mark);
    }
  });

  it("gridfinityPartSolid avoids unused ledge loft fuse, repeated getVolume calls, and repeated magnet cylinders", () => {
    const mark = rawCad.checkpoint();
    try {
      // 1. Thick-walled bin (wall > 1.75 mm) without dividers skips the unused loft fuse.
      {
        const { cad, count } = countedCad(rawCad);
        const thickBin: CadModifierGridfinityPart = {
          width: 83.5,
          depth: 41.5,
          height: 21 + GRIDFINITY_LIP_HEIGHT,
          gridfinityType: "bin",
          gridfinityLip: true,
          gridfinityWallThickness: 2.4,
        };
        const solid = gridfinityPartSolid(cad, thickBin);
        expect(rawCad.isValid(solid)).toBe(true);
        // Only the cutter's own fuse(cutter, upper) runs; the unused loft fuse(below, upper) is skipped.
        expect(count("fuse")).toBe(1);
      }
      // 2. Four-scoop bin computes cutter volume once before the loop instead of before and after every scoop.
      {
        const { cad, count } = countedCad(rawCad);
        const scoopedBin: CadModifierGridfinityPart = {
          width: 83.5,
          depth: 41.5,
          height: 21 + GRIDFINITY_LIP_HEIGHT,
          gridfinityType: "bin",
          gridfinityLip: true,
          gridfinityScoopFront: true,
          gridfinityScoopBack: true,
          gridfinityScoopLeft: true,
          gridfinityScoopRight: true,
        };
        const solid = gridfinityPartSolid(cad, scoopedBin);
        expect(rawCad.isValid(solid)).toBe(true);
        // 5 in scoopedCutter (1 initial + 4 post-cut) + 1 final check = 6 (was 9).
        expect(count("getVolume")).toBe(6);
      }
      // 3. Magnet baseplate builds one magnet cylinder template and translates it to all 64 holes.
      {
        const { cad, count } = countedCad(rawCad);
        const plate4x4: CadModifierGridfinityPart = {
          width: 168,
          depth: 168,
          height: 8.6,
          gridfinityType: "baseplate",
          gridfinityLip: false,
          gridfinityMagnets: true,
        };
        const solid = gridfinityPartSolid(cad, plate4x4);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(count("makeCylinder")).toBe(1);
      }
    } finally {
      rawCad.releaseSince(mark);
    }
  });

  it("helicalGearPartSolid and threadPartSolid do not repeat getVolume or isValid on unchanged solids", () => {
    const mark = rawCad.checkpoint();
    try {
      const baseGear = (extra: Partial<WorkplaneShape>): WorkplaneShape => ({
        id: "g",
        name: "g",
        kind: "gear",
        x: 0,
        z: 0,
        elevation: 0,
        width: 44,
        depth: 44,
        size: 44,
        height: 10,
        rotation: 0,
        color: "#4f7fa8",
        teeth: 20,
        gearProfile: "involute",
        gearPressureAngle: 20,
        gearBacklash: 0.2,
        centerHoleSize: 0,
        helixQuality: 16,
        ...extra,
      } as WorkplaneShape);

      // Helical gear without stretch/throat/bore: 1 getVolume and 1 isValid (was 3 and 2).
      {
        const { cad, count } = countedCad(rawCad);
        const part = cadModifierHelicalGearForShape(baseGear({ gearType: "helical", helixAngle: 20 }))!;
        const solid = helicalGearPartSolid(cad, part);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(count("getVolume")).toBe(1);
        expect(count("isValid")).toBe(1);
      }
      // Slanted ring gear without stretch: 1 getVolume and 1 isValid (was 3 and 2).
      {
        const { cad, count } = countedCad(rawCad);
        const part = cadModifierHelicalGearForShape(
          baseGear({ gearType: "internal", teeth: 24, width: 58, depth: 58, size: 58, gearRim: 3, ringRackHelixAngle: 20 }),
        )!;
        const solid = helicalGearPartSolid(cad, part);
        expect(rawCad.isValid(solid)).toBe(true);
        expect(count("getVolume")).toBe(1);
        expect(count("isValid")).toBe(1);
      }
      // Worm thread without bore: 1 getVolume per sewnSolid instead of 2.
      {
        const { cad, count } = countedCad(rawCad);
        const d = wormOuterDiameter(2, DEFAULT_WORM_DIAMETER_FACTOR);
        const part = cadModifierThreadForShape(
          baseGear({
            gearType: "worm",
            width: d,
            depth: d,
            size: d,
            height: DEFAULT_WORM_LENGTH,
            wormDiameterFactor: DEFAULT_WORM_DIAMETER_FACTOR,
            wormStarts: 2,
            wormHand: "left",
            centerHoleSize: 0,
          }),
        )!;
        const solid = threadPartSolid(cad, part);
        expect(rawCad.isValid(solid)).toBe(true);
        // 1 sewnSolid call (middle empty) -> 1 getVolume call (was 2).
        expect(count("getVolume")).toBe(1);
      }
    } finally {
      rawCad.releaseSince(mark);
    }
  });
});
