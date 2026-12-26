import { describe, expect, it } from "vitest";
import { bendPointOnSegment, canBendSketchSegment, pickBendSegment } from "@/lib/sketchSegmentBend";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

function pickBendSegmentOld(
  profile: SketchProfile,
  at: { x: number; z: number },
  reach: number,
  pointReach = 0,
) {
  if (pointReach > 0 && profile.points.some((point) => Math.hypot(point.x - at.x, point.z - at.z) <= pointReach)) {
    return null;
  }
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  let best: { segmentId: string; point: { x: number; z: number }; t: number; distance: number } | null = null;
  for (const segment of profile.segments) {
    if (!canBendSketchSegment(profile, segment.id)) continue;
    const start = byId.get(segment.startId);
    const end = byId.get(segment.endId);
    if (!start || !end) continue;
    const hit = bendPointOnSegment(segment, start, end, at);
    const distance = Math.hypot(hit.point.x - at.x, hit.point.z - at.z);
    if (distance <= reach && (!best || distance < best.distance)) {
      best = { segmentId: segment.id, point: hit.point, t: hit.t, distance };
    }
  }
  return best;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Audit gp35-14: indexed and bounds-culled pickBendSegment matches original", () => {
  it("matches old pickBendSegment over 300 random sketches with lines, curves, locked ends, and occupied handle slots", () => {
    const rng = makeRng(351402);
    let hits = 0;
    let misses = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      const pointCount = 6 + Math.floor(rng() * 35);
      const points: SketchPoint[] = Array.from({ length: pointCount }, (_, i) => {
        const x = (rng() - 0.5) * 120;
        const z = (rng() - 0.5) * 120;
        const hasOut = rng() < 0.65;
        const hasIn = rng() < 0.65;
        return {
          id: `p${i}`,
          x,
          z,
          locked: rng() < 0.15 ? true : undefined,
          handleOut: hasOut ? { x: x + (rng() - 0.5) * 30, z: z + (rng() - 0.5) * 30 } : undefined,
          handleIn: hasIn ? { x: x + (rng() - 0.5) * 30, z: z + (rng() - 0.5) * 30 } : undefined,
        };
      });
      const segCount = 6 + Math.floor(rng() * 45);
      const segments: SketchSegment[] = Array.from({ length: segCount }, (_, i) => {
        const a = Math.floor(rng() * pointCount);
        const b = rng() < 0.05 ? a : Math.floor(rng() * pointCount);
        const kindRoll = rng();
        const kind: SketchSegment["kind"] = kindRoll < 0.5 ? "line" : kindRoll < 0.8 ? "bezier" : "smooth";
        return { id: `s${i}`, startId: `p${a}`, endId: `p${b}`, kind };
      });
      const profile: SketchProfile = { points, segments };
      for (let q = 0; q < 5; q += 1) {
        const base = points[Math.floor(rng() * pointCount)];
        const at = { x: base.x + (rng() - 0.5) * 25, z: base.z + (rng() - 0.5) * 25 };
        const reach = 1 + rng() * 15;
        const pointReach = rng() < 0.5 ? 0 : rng() * 4;
        const expected = pickBendSegmentOld(profile, at, reach, pointReach);
        const actual = pickBendSegment(profile, at, reach, pointReach);
        expect(actual).toEqual(expected);
        if (expected) hits += 1;
        else misses += 1;
      }
    }
    expect(hits).toBeGreaterThan(200);
    expect(misses).toBeGreaterThan(200);
  });

  it("stays O(N) over segments instead of O(N^2) and skips handle-slot indexing when culled by bounds", () => {
    const n = 500;
    const points: SketchPoint[] = Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return { id: `p${i}`, x: Math.cos(a) * 100, z: Math.sin(a) * 100 };
    });
    const segments: SketchSegment[] = Array.from({ length: n }, (_, i) => ({
      id: `s${i}`,
      startId: `p${i}`,
      endId: `p${(i + 1) % n}`,
      kind: "line",
    }));
    const countReads = (at: { x: number; z: number }, reach: number) => {
      let reads = 0;
      const proxiedSegments = new Proxy(segments, {
        get(target, prop, receiver) {
          if (typeof prop === "string" && /^\d+$/.test(prop)) reads += 1;
          return Reflect.get(target, prop, receiver);
        },
      });
      const result = pickBendSegment({ points, segments: proxiedSegments }, at, reach, 0);
      return { result, reads };
    };

    // Query near segment s0: indexed slot lookup reads O(N) segments (<= 2*N = 1000), vs O(N^2) (> 250,000) before cde71fcab0.
    const near = countReads({ x: 100, z: 0.6 }, 2);
    expect(near.result?.segmentId).toBe("s0");
    expect(near.reads).toBeLessThan(2_000);

    // Query far from all segments: bounds culling skips ensureSlotMaps completely (<= 550 reads).
    const far = countReads({ x: 500, z: 500 }, 2);
    expect(far.result).toBeNull();
    expect(far.reads).toBeLessThan(600);
  });
});
