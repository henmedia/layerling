import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { BRICK_LIBRARY_ENTRIES, BRICK_LIMITS, brickEntrySettings, brickMeasures, brickNaturalSize, brickSettings, brickSlopeAngle, brickStudCentres, brickWarnings, normalizeBrickNumber } from "@/lib/brick";
import { brickManifold, brickTriangles } from "@/lib/brickGeometry";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function bounds(positions: Float32Array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let a = 0; a < 3; a += 1) {
      min[a] = Math.min(min[a], positions[i + a]);
      max[a] = Math.max(max[a], positions[i + a]);
    }
  }
  return { min, max };
}

describe("building bricks", () => {
  it("measures a 2 × 4 brick as the system does", () => {
    const size = brickNaturalSize({});
    expect(size.width).toBeCloseTo(31.8, 6);
    expect(size.depth).toBeCloseTo(15.8, 6);
    expect(size.height).toBeCloseTo(9.6 + 1.8, 6);
    expect(brickStudCentres(brickSettings({}))).toHaveLength(8);
  });

  it("builds every library entry as one closed body that fills its box", () => {
    for (const entry of BRICK_LIBRARY_ENTRIES) {
      const settings = brickEntrySettings(entry.id);
      const body = brickManifold(runtime, settings);
      expect(body.status(), entry.id).toBe("NoError");
      expect(body.isEmpty(), entry.id).toBe(false);
      expect(body.decompose().length, entry.id).toBe(1);
      const size = brickNaturalSize(settings);
      const box = bounds(brickTriangles(settings));
      expect(box.max[0] - box.min[0], entry.id).toBeCloseTo(size.width, 3);
      expect(box.max[1] - box.min[1], entry.id).toBeCloseTo(size.height, 3);
      expect(box.max[2] - box.min[2], entry.id).toBeCloseTo(size.depth, 3);
      expect(box.min[1], entry.id).toBeCloseTo(0, 6);
    }
  });

  it("is hollow underneath with tubes, and solid when asked", () => {
    const hollow = brickManifold(runtime, { brickLength: 2, brickWidth: 2 });
    const solid = brickManifold(runtime, { brickLength: 2, brickWidth: 2, brickHollow: false });
    expect(hollow.volume()).toBeLessThan(solid.volume() * 0.6);
    // A stud of the part below fits between the walls and the tube: the tube's middle is 4 mm in from each wall's inside.
    const m = brickMeasures(brickSettings({}));
    expect(m.tubeOuter / 2 + m.stud / 2).toBeLessThan(Math.SQRT2 * 4 + 1e-9);
  });

  it("puts studs only on the flat row of a slope and none on a tile", () => {
    expect(brickStudCentres(brickSettings({ brickType: "slope", brickLength: 2, brickWidth: 3 }))).toHaveLength(2);
    expect(brickStudCentres(brickSettings({ brickType: "slope", brickLength: 2, brickWidth: 1 }))).toHaveLength(0);
    expect(brickStudCentres(brickSettings({ brickStuds: "none" }))).toHaveLength(0);
    expect(brickStudCentres(brickSettings({ brickStuds: "center" }))).toEqual([{ x: 0, z: 0 }]);
    expect(brickNaturalSize({ brickStuds: "none", brickPlates: 1 }).height).toBeCloseTo(3.2, 6);
  });

  it("gives a 2 × 2 slope about 45 degrees and a steep one more", () => {
    expect(brickSlopeAngle(brickSettings({ brickType: "slope", brickWidth: 2 }))).toBeGreaterThan(40);
    expect(brickSlopeAngle(brickSettings({ brickType: "slope", brickWidth: 2 }))).toBeLessThan(50);
    expect(brickSlopeAngle(brickSettings({ brickType: "slope", brickWidth: 2, brickPlates: 6 }))).toBeGreaterThan(60);
    expect(brickSlopeAngle(brickSettings({}))).toBe(0);
  });

  it("keeps numbers within their limits, whole where they count studs", () => {
    expect(normalizeBrickNumber("brickLength", 0)).toBe(BRICK_LIMITS.brickLength.min);
    expect(normalizeBrickNumber("brickLength", 99)).toBe(BRICK_LIMITS.brickLength.max);
    expect(normalizeBrickNumber("brickLength", 2.6)).toBe(3);
    expect(normalizeBrickNumber("brickPlay", 0.123)).toBe(0.12);
    expect(normalizeBrickNumber("brickPlates", Number.NaN)).toBe(3);
    // A round brick is as wide as long; a corner keeps a corner to cut away.
    expect(brickSettings({ brickType: "round", brickLength: 3, brickWidth: 1 }).brickWidth).toBe(3);
    expect(brickSettings({ brickType: "corner", brickLength: 2, brickWidth: 4, brickArm: 9 }).brickArm).toBe(1);
  });

  it("builds the extremes: 1 × 1 at every scale and type, and the largest baseplate", () => {
    for (const brickType of ["block", "slope", "invertedSlope", "ridge", "round", "cone", "corner", "pinHole", "arch"] as const) {
      for (const brickScale of ["normal", "large", "mini"] as const) {
        for (const brickPlates of [1, 36]) {
          const body = brickManifold(runtime, { brickType, brickScale, brickLength: 1, brickWidth: 1, brickPlates, brickPlay: 0.5 });
          expect(body.status(), `${brickType} ${brickScale} ${brickPlates}`).toBe("NoError");
          expect(body.isEmpty(), `${brickType} ${brickScale} ${brickPlates}`).toBe(false);
        }
      }
    }
    const started = Date.now();
    const plate = brickManifold(runtime, { brickLength: 48, brickWidth: 48, brickPlates: 1, brickHollow: false });
    expect(plate.status()).toBe("NoError");
    expect(Date.now() - started).toBeLessThan(20000);
  }, 60000);

  it("warns about an arch too short and a low pin-hole brick", () => {
    expect(brickWarnings({ brickType: "arch", brickLength: 2 })).toContain("archTooShort");
    expect(brickWarnings({ brickType: "pinHole", brickPlates: 1 })).toContain("pinHoleTooLow");
    expect(brickWarnings({})).toEqual([]);
  });
});
