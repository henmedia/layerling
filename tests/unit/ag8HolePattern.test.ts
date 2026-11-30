import { describe, expect, it } from "vitest";
import { holePatternMinRowSpacing, holePatternWall, normalizeHolePattern } from "@/lib/holePattern";
import { holePatternCustomFootprint, holePatternShapes, isRoundWallFace, readHolePatternFace, type RoundWallFace } from "@/lib/holePatternShapes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Two quick paths of the hole pattern. The least row spacing of a turned rectangle or slot is read off the zone in
 * which two holes come too close, not searched row by row; and on a round wall the wall's thickness is only measured
 * for holes that go right through it, once for each place.
 */

describe("the least row spacing of turned rectangles and slots", () => {
  // What the row-by-row search gave for these (to the last digits it could hold).
  const known = [
    { form: "slot", size: 200, height: 1, holeAngle: 45, spacing: 2, arrangement: "staggered", row: 142.06524660224 },
    { form: "slot", size: 120, height: 1, holeAngle: 45, spacing: 2, arrangement: "grid", row: 85.52456050789 },
    { form: "slot", size: 60, height: 2, holeAngle: 30, spacing: 3, arrangement: "staggered", row: 31.35546081117 },
    { form: "rectangle", size: 10, height: 5, holeAngle: 45, spacing: 13, arrangement: "grid", row: 7.63675323682 },
  ] as const;

  it("is what the search by rows found", () => {
    for (const { row, ...settings } of known) {
      // The spacing along the row is first raised to what the holes need there.
      const settled = normalizeHolePattern({ ...settings, rowSpacing: 0.5 });
      expect(Math.abs((settled.rowSpacing ?? 0) - row)).toBeLessThan(1e-8);
      expect(Math.abs(holePatternMinRowSpacing(settled) - row)).toBeLessThan(1e-8);
    }
  });

  it("keeps the wall at exactly that row spacing, and loses it just below", () => {
    const forms = ["slot", "rectangle"] as const;
    const arrangements = ["grid", "staggered"] as const;
    let checked = 0;
    for (const form of forms) {
      for (const arrangement of arrangements) {
        for (const holeAngle of [20, 45, 60, 90, -30, 89.9]) {
          for (const [size, height] of [[12, 5], [30, 2], [6, 6.5], [4, 18]]) {
            for (const holeTilt of [0, 30]) {
              for (const wanted of [0.4, 1.5]) {
                const start = normalizeHolePattern({ form, size, height, holeAngle, holeTilt, arrangement, spacing: size * 0.9, rowSpacing: 0.5 });
                const row = holePatternMinRowSpacing(start, wanted);
                // The wall the pattern really has there, every neighbour in reach looked at, bounded by the row's own.
                const along = holePatternWall({ ...start, rowSpacing: row * 50 });
                const wall = holePatternWall({ ...start, rowSpacing: row });
                expect(wall).toBeGreaterThan(Math.min(along, wanted) - 1e-7);
                if (row > 0.5 + 1e-6 && along > wanted) expect(holePatternWall({ ...start, rowSpacing: row - 1e-3 })).toBeLessThan(wanted);
                checked += 1;
              }
            }
          }
        }
      }
    }
    expect(checked).toBe(384);
  });

  it("gives the second row its say in a staggered pattern", () => {
    // A slim slot standing nearly upright: the row straight above, two rows up, is the one that comes close.
    const settings = { form: "slot", size: 40, height: 2, holeAngle: 80, spacing: 30, arrangement: "staggered" } as const;
    const grid = holePatternMinRowSpacing({ ...settings, arrangement: "grid" });
    expect(holePatternMinRowSpacing(settings)).toBeCloseTo(grid / 2, 6);
  });
});

/** A tube standing on y: the outer wall and the bore in `sides` facets each, no rims. */
function tube(outer: number, inner: number, height: number, sides: number) {
  const out: number[] = [];
  const at = (radius: number, angle: number, y: number) => [radius * Math.sin(angle), y, radius * Math.cos(angle)];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let s = 0; s < sides; s += 1) {
    const a0 = (s / sides) * Math.PI * 2;
    const a1 = ((s + 1) / sides) * Math.PI * 2;
    quad(at(outer, a0, 0), at(outer, a1, 0), at(outer, a1, height), at(outer, a0, height));
    quad(at(inner, a1, 0), at(inner, a0, 0), at(inner, a0, height), at(inner, a1, height));
  }
  return new Float64Array(out);
}

describe("the wall's thickness behind the holes of a round wall", () => {
  const read = () => {
    const found = readHolePatternFace(tube(30, 26, 40, 96), { x: 0, y: 20, z: 30 }, { x: 0, y: 0, z: 1 });
    if (!found.ok || !isRoundWallFace(found.face)) throw new Error("not read as a round wall");
    return found.face;
  };
  /** The same wall with nothing behind it to measure. */
  const bare = (face: RoundWallFace): RoundWallFace => ({ ...face, round: { ...face.round, others: new Float64Array(0) } });
  const settings = (patch: Parameters<typeof normalizeHolePattern>[0] = {}) =>
    normalizeHolePattern({ form: "round", size: 4, spacing: 9, arrangement: "staggered", margin: 3, depth: null, ...patch });

  it("reaches through holes just past the bore, the same on every redraw", () => {
    const face = read();
    const first = holePatternShapes(face, settings(), "Hole", "p");
    expect(first.holes.length).toBeGreaterThan(20);
    // From 0.2 outside the wall to 0.2 past the bore at the hole's edges: 4 thick (a facet's sag less), and what the
    // bore bends away over 2.
    const far = Math.sqrt((26 - 0.2) ** 2 - 2 ** 2);
    for (const hole of first.holes) expect(Math.abs(hole.height - (30.2 - far))).toBeLessThan(0.03);
    expect(holePatternShapes(face, settings(), "Hole", "p")).toEqual(first);
    expect(holePatternShapes(read(), settings(), "Hole", "p")).toEqual(first);
    // With nothing behind the wall they go in to the axis: the thickness is measured for them.
    expect(holePatternShapes(bare(face), settings(), "Hole", "p").holes[0].height).toBeGreaterThan(25);
    // And still the same on the wall itself after that, and with other numbers in between.
    holePatternShapes(face, settings({ size: 5 }), "Hole", "p");
    expect(holePatternShapes(face, settings(), "Hole", "p")).toEqual(first);
  });

  it("does not ask for it where the holes have a depth or are an own shape", () => {
    const face = read();
    const blind = holePatternShapes(face, settings({ depth: 2 }), "Hole", "p");
    expect(blind.holes.length).toBeGreaterThan(20);
    for (const hole of blind.holes) expect(hole.height).toBeCloseTo(2.2, 6);
    expect(holePatternShapes(bare(face), settings({ depth: 2 }), "Hole", "p")).toEqual(blind);

    const box = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
    const own = { ...makeShapeFromAsset({ ...box, name: "own" }, { x: 0, z: 0, elevation: 0 }, { width: 4, depth: 4, height: 3 }), id: "own", width: 4, depth: 4, height: 3, hole: true } as WorkplaneShape;
    const ownSettings = settings({ form: "custom", ...holePatternCustomFootprint(own) });
    const copies = holePatternShapes(face, ownSettings, "Hole", "p", own);
    expect(copies.holes.length).toBeGreaterThan(20);
    expect(holePatternShapes(bare(face), ownSettings, "Hole", "p", own)).toEqual(copies);
  });
});
