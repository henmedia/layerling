import { describe, expect, it, vi } from "vitest";
import { cad } from "./exactBodyChecks";
import { BRICK_LIBRARY_ENTRIES, BRICK_SCALES, BRICK_STUDS, BRICK_TYPES, brickAdapterSpots, brickMeasures, brickSettings, type BrickFields } from "@/lib/brick";
import { brickSolid, brickPieceCount, BRICK_EXACT_MAX_PIECES } from "@/lib/brickSolid";
import type { ShapeHandle } from "occt-wasm";

function assertSingleHandle(label: string, build: () => ShapeHandle) {
  const mark = cad.checkpoint();
  try {
    const earlier = cad.makeBox(1, 2, 3);
    const before = cad.shapeCount;
    const first = build();
    expect(cad.shapeCount - before, `${label} first`).toBe(1);
    const second = build();
    expect(cad.shapeCount - before, `${label} second`).toBe(2);
    cad.release(first);
    expect(cad.isValid(second), `${label} valid`).toBe(true);
    expect(cad.getVolume(second), `${label} volume`).toBeGreaterThan(0);
    cad.release(second);
    expect(cad.shapeCount, `${label} cleanup`).toBe(before);
    expect(cad.getVolume(earlier)).toBeCloseTo(6, 9);
  } finally {
    cad.releaseSince(mark);
  }
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Audit gp18-01: brickSolid handle cleanup and seeded property checks", () => {
  it("keeps only the returned handle for every brickType", () => {
    for (const brickType of BRICK_TYPES) {
      const entry = BRICK_LIBRARY_ENTRIES.find((e) => (e.preset.brickType ?? "block") === brickType);
      const fields: BrickFields = entry ? entry.preset : { brickType };
      assertSingleHandle(brickType, () => brickSolid(cad, fields));
    }
  }, 120_000);

  it("releases all intermediate handles when brickSolid fails mid-build", () => {
    const mark = cad.checkpoint();
    const before = cad.shapeCount;
    const spy = vi.spyOn(cad, "fuseAll").mockImplementationOnce(() => {
      throw new Error("fuseAll failed");
    });
    try {
      expect(() => brickSolid(cad, { brickLength: 4, brickWidth: 2, brickHollow: true })).toThrow("fuseAll failed");
      expect(cad.shapeCount - before).toBe(0);
    } finally {
      spy.mockRestore();
      cad.releaseSince(mark);
    }
  });

  it("builds a seeded sample of every brickType as one valid solid with a single handle", () => {
    const rng = mulberry32(20261219);
    const lengths = [1, 2, 3, 4, 6];
    const widths = [1, 2, 3, 4];
    const plates = [1, 2, 3, 6];
    const plays = [-0.3, 0, 0.25, 0.5];
    for (const brickType of BRICK_TYPES) {
      for (let i = 0; i < 2; i += 1) {
        const fields = brickSettings({
          brickType,
          brickLength: lengths[Math.floor(rng() * lengths.length)],
          brickWidth: widths[Math.floor(rng() * widths.length)],
          brickPlates: plates[Math.floor(rng() * plates.length)],
          brickStuds: BRICK_STUDS[Math.floor(rng() * BRICK_STUDS.length)],
          brickHollow: rng() < 0.7,
          brickScale: BRICK_SCALES[Math.floor(rng() * BRICK_SCALES.length)],
          brickPlay: plays[Math.floor(rng() * plays.length)],
          brickArm: 1 + Math.floor(rng() * 3),
        });
        if (brickPieceCount(fields) > BRICK_EXACT_MAX_PIECES) continue;
        const mark = cad.checkpoint();
        try {
          const before = cad.shapeCount;
          const solid = brickSolid(cad, fields);
          expect(cad.shapeCount - before, `${brickType}#${i} handles`).toBe(1);
          const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
          // Stud holes and loose studs are a solid each; the hollow under a part is one, and one more for each tube's bore (Discussion #1865). A figure that moves is its four parts.
          const pieces = brickAdapterSpots(fields, brickMeasures(fields))?.centres.length
            ?? (brickType === "undersideHole" ? 1 + (fields.brickLength - 1) * (fields.brickWidth - 1) : brickType === "movingFigure" ? 4 : 1);
          expect(solids.length, `${brickType}#${i} solids`).toBe(pieces);
          expect(cad.getVolume(solid), `${brickType}#${i} volume`).toBeGreaterThan(0);
        } finally {
          cad.releaseSince(mark);
        }
      }
    }
  }, 120_000);
});
