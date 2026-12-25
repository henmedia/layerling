import { describe, expect, it } from "vitest";
import { HOUSE_ROOF_TYPES, houseRoofFaces, houseRoofFittedPitches, type HouseRoofBox, type HouseRoofFields } from "@/lib/houseRoof";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The pitches of a house roof in a box so narrow or so flat that a pitch leaves what can be worked with (0.01 to 89.99
 * degrees, point A3 of 25.12.2026): the next read brought one of the two back and turned the other one with it, so a roof
 * that was only moved or loaded changed its shape a little each time.
 */

const asset = libraryShapeAssets.find((entry) => entry.kind === "houseRoof")!;
const roof = (fields: Partial<WorkplaneShape>) => makeShapeFromAsset(asset, undefined, fields as never);

function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** The furthest a corner of the one roof lies from the same corner of the other. */
function apart(a: HouseRoofFields, b: HouseRoofFields, box: HouseRoofBox) {
  const [one, two] = [houseRoofFaces(a, box), houseRoofFaces(b, box)];
  expect(two.map((face) => face.length)).toEqual(one.map((face) => face.length));
  let most = 0;
  one.forEach((face, f) => face.forEach((p, i) => {
    const q = two[f][i];
    most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z));
  }));
  return most;
}

describe("a house roof's pitches at the ends of what can be worked with", () => {
  it("stay as they are when the roof is read once more, very steep and very flat ones too", () => {
    const next = random(122);
    let ends = 0;
    for (let i = 0; i < 4000; i += 1) {
      const type = HOUSE_ROOF_TYPES[i % HOUSE_ROOF_TYPES.length];
      const box = { width: 10 ** (4 * next() - 1.3), depth: 10 ** (4 * next() - 1.3), height: 10 ** (5 * next() - 2) };
      const fields = { houseRoofType: type, houseRoofPitch: 1 + 79 * next(), houseRoofLowerPitch: 1 + 84 * next(), houseRoofBreak: 5 + 85 * next(), houseRoofEdge: 2 * next() };
      const once = houseRoofFittedPitches(fields, box);
      const twice = houseRoofFittedPitches({ ...fields, ...once }, box);
      expect(twice, JSON.stringify({ fields, box })).toEqual(once);
      for (const pitch of [once.houseRoofPitch, once.houseRoofLowerPitch]) {
        expect(pitch).toBeGreaterThanOrEqual(0.01);
        expect(pitch).toBeLessThanOrEqual(89.99);
      }
      if ([once.houseRoofPitch, once.houseRoofLowerPitch].some((pitch) => pitch === 0.01 || pitch === 89.99)) ends += 1;
    }
    expect(ends).toBeGreaterThan(100);
  });

  it("keep a gambrel and a mansard roof's shape when it is only moved", () => {
    for (const houseRoofType of ["gambrel", "mansard"] as const) {
      for (const box of [{ width: 60, depth: 0.05, height: 200 }, { width: 900, depth: 900, height: 0.12 }]) {
        const made = canonicalizeShape({ ...roof({ houseRoofType, houseRoofEdge: 0.01 }), ...box });
        const moved = canonicalizeShape({ ...canonicalizeShape({ ...made, x: 12 }), x: 30 });
        expect([moved.houseRoofPitch, moved.houseRoofLowerPitch]).toEqual([made.houseRoofPitch, made.houseRoofLowerPitch]);
        expect(apart(made, moved, box)).toBe(0);
        // Its two parts keep the proportion the settings gave them, whatever the box: what is drawn is what the handle made.
        expect(apart({ houseRoofType, houseRoofEdge: 0.01 }, made, box)).toBeLessThan(1e-6 * Math.max(box.width, box.depth, box.height));
      }
    }
  });
});
