import { describe, expect, it } from "vitest";
import {
  BRICK_LIMITS,
  BRICK_SCALES,
  BRICK_STUDS,
  BRICK_TYPES,
  brickBodyHeight,
  brickGearOutline,
  brickHingePlan,
  brickMeasures,
  brickNaturalSize,
  brickSettings,
  brickStudCentres,
  type BrickFields,
} from "@/lib/brick";
import { brickFromSize } from "@/lib/brickResize";

/** Exact pre-optimization reference implementation of brickNaturalSize using brickStudCentres().length. */
function referenceNaturalSize(fields: BrickFields) {
  const s = brickSettings(fields);
  const m = brickMeasures(s);
  if (s.brickType === "axle") return { width: s.brickLength * m.pitch - 2 * m.gap, depth: m.axleSpan, height: m.axleSpan };
  if (s.brickType === "pin") return { width: m.collar, depth: m.collar, height: brickBodyHeight(s) };
  if (s.brickType === "hinge") {
    const plan = brickHingePlan(s, m)!;
    const studs = brickStudCentres(s).length ? m.studHeight : 0;
    return { width: s.brickLength * m.pitch - 2 * m.gap, depth: s.brickWidth * m.pitch - 2 * m.gap + 2 * plan.radius, height: Math.max(brickBodyHeight(s) + studs, 2 * plan.radius) };
  }
  if (s.brickType === "crank") return { width: s.brickLength * m.pitch - 2 * m.gap, depth: m.pitch - 2 * m.gap, height: brickBodyHeight(s) + m.handle };
  if (s.brickType === "gear") {
    const outline = brickGearOutline(s, m);
    return { width: 2 * Math.max(...outline.map(([x]) => Math.abs(x))), depth: 2 * Math.max(...outline.map(([, y]) => Math.abs(y))), height: brickBodyHeight(s) };
  }
  return {
    width: s.brickLength * m.pitch - 2 * m.gap,
    depth: s.brickWidth * m.pitch - 2 * m.gap,
    height: brickBodyHeight(s) + (brickStudCentres(s).length ? m.studHeight : 0),
  };
}

describe("Audit gp25-08: bit-identical brickNaturalSize and narrowed brickFromSize bounds", () => {
  it("matches brickStudCentres-based brickNaturalSize bit-identically across all 22 types, scales, studs, plays, and sizes", () => {
    const sizes = [1, 2, 3, 4, 5, 6, 8, 12, 16, 48];
    const plays = [-0.3, 0, 0.25, 0.5];
    let compared = 0;
    let diffs = 0;

    for (const brickType of BRICK_TYPES) {
      for (const brickScale of BRICK_SCALES) {
        for (const brickStuds of BRICK_STUDS) {
          for (const brickPlay of plays) {
            for (const brickLength of sizes) {
              // For non-symmetric types sample widths; for round/axleHole/slope/ridge test all combinations.
              const widths = brickType === "round" || brickType === "cone" || brickType === "gear" || brickType === "wheel"
                ? [brickLength]
                : [1, 2, 3, 4, 5];
              for (const brickWidth of widths) {
                const fields: BrickFields = { brickType, brickScale, brickStuds, brickPlay, brickLength, brickWidth, brickPlates: 2 };
                const got = brickNaturalSize(fields);
                const ref = referenceNaturalSize(fields);
                compared += 1;
                if (got.width !== ref.width || got.depth !== ref.depth || got.height !== ref.height) {
                  diffs += 1;
                }
              }
            }
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(20_000);
    expect(diffs).toBe(0);
  });

  it("matches full 1..48/1..36 loop brickFromSize bit-identically on gear, pin, crank, steps, and baseplate", () => {
    const targetWidths = [1, 8, 15, 22, 31.8, 40, 52, 80, 200, 500];
    const targetHeights = [1, 4, 9.6, 15, 25, 60, 200];
    const AXIS_KEYS = {
      width: ["brickLength"] as const,
      depth: ["brickWidth", "brickLength"] as const,
      height: ["brickPlates", "brickLength"] as const,
    };
    const fullLoopFromSize = (fields: BrickFields, wanted: { width?: number; depth?: number; height?: number }) => {
      let s = brickSettings(fields);
      const own = referenceNaturalSize(s);
      const horiz = (["width", "depth"] as const)
        .filter((a) => typeof wanted[a] === "number" && Number.isFinite(wanted[a]) && wanted[a]! > 0 && Math.abs(wanted[a]! - own[a]) > 1e-6)
        .sort((a, b) => Math.abs(Math.log(wanted[b]! / own[b])) - Math.abs(Math.log(wanted[a]! / own[a])));
      const asked: ("width" | "depth" | "height")[] = [...horiz];
      if (typeof wanted.height === "number" && Number.isFinite(wanted.height) && wanted.height > 0) asked.push("height");
      const used = new Set<string>();
      for (const axis of asked) {
        const target = wanted[axis]!;
        if (axis === "height" && Math.abs(target - referenceNaturalSize(s).height) <= 1e-6) continue;
        const key = AXIS_KEYS[axis].find((cand) => {
          if (used.has(cand)) return false;
          const cur = referenceNaturalSize(s)[axis];
          return [s[cand] + 1, s[cand] - 1].some(
            (v) => v >= BRICK_LIMITS[cand].min && v <= BRICK_LIMITS[cand].max && Math.abs(referenceNaturalSize({ ...s, [cand]: v })[axis] - cur) > 1e-6,
          );
        });
        if (!key) continue;
        used.add(key);
        let best = s[key];
        let bestOff = Math.abs(referenceNaturalSize(s)[axis] - target);
        for (let v = BRICK_LIMITS[key].min; v <= BRICK_LIMITS[key].max; v += 1) {
          const off = Math.abs(referenceNaturalSize({ ...s, [key]: v })[axis] - target);
          if (off < bestOff - 1e-9) {
            best = v;
            bestOff = off;
          }
        }
        s = brickSettings({ ...s, [key]: best });
      }
      return { brickLength: s.brickLength, brickWidth: s.brickWidth, brickPlates: s.brickPlates, brickArm: s.brickArm };
    };

    let compared = 0;
    let diffs = 0;
    for (const brickType of ["gear", "pin", "crank", "steps", "block", "round", "hinge", "slope", "ridge", "axleHole"] as const) {
      const start = brickSettings({ brickType, brickLength: 3, brickWidth: 3, brickPlates: 2 });
      for (const width of targetWidths) {
        for (const height of targetHeights) {
          const got = brickFromSize(start, { width, height });
          const ref = fullLoopFromSize(start, { width, height });
          compared += 1;
          if (got.brickLength !== ref.brickLength || got.brickWidth !== ref.brickWidth || got.brickPlates !== ref.brickPlates || got.brickArm !== ref.brickArm) {
            diffs += 1;
          }
        }
      }
    }
    expect(compared).toBe(700);
    expect(diffs).toBe(0);
  });
});
