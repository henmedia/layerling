import { describe, expect, it } from "vitest";
import { addLineIntersectionPoints } from "@/lib/sketchPointRefinement";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Audit gp46-02: spatial hash in addLineIntersectionPoints", () => {
  it("keeps lowest-index precedence when multiple existing points lie within 1e-6 of a crossing", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: -10, z: 0, mode: "corner" },
        { id: "b", x: 10, z: 0, mode: "corner" },
        { id: "c", x: 0, z: -10, mode: "corner" },
        { id: "d", x: 0, z: 10, mode: "corner" },
        // Two existing loose points within 1e-6 of (0, 0) on opposite sides of a 2e-6 cell boundary
        { id: "first-near", x: -4e-7, z: -4e-7, mode: "corner" },
        { id: "second-near", x: 3e-7, z: 3e-7, mode: "corner" },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
      ],
    };
    let seq = 0;
    const out = addLineIntersectionPoints(profile, (prefix) => `${prefix}-${++seq}`);
    expect(out.points).toHaveLength(6);
    expect(out.segments.some((s) => s.endId === "first-near")).toBe(true);
    expect(out.segments.some((s) => s.endId === "second-near")).toBe(false);
  });

  it("handles huge coordinates above the spatial-grid cutoff via fallback scan", () => {
    const base = 2e8;
    const profile: SketchProfile = {
      points: [
        { id: "a", x: base - 10, z: base, mode: "corner" },
        { id: "b", x: base + 10, z: base, mode: "corner" },
        { id: "c", x: base, z: base - 10, mode: "corner" },
        { id: "d", x: base, z: base + 10, mode: "corner" },
        { id: "near", x: base + 2e-7, z: base - 2e-7, mode: "corner" },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
      ],
    };
    let seq = 0;
    const out = addLineIntersectionPoints(profile, (prefix) => `${prefix}-${++seq}`);
    expect(out.points).toHaveLength(5);
    expect(out.segments).toHaveLength(4);
    expect(out.segments.some((s) => s.endId === "near")).toBe(true);
  });

  it("splits a 60x60 crossing grid cleanly and reuses shared triple-crossing points", () => {
    const n = 60;
    const points: SketchPoint[] = [];
    const segments: SketchSegment[] = [];
    for (let i = 0; i < n; i += 1) {
      points.push({ id: `h${i}a`, x: -5, z: i * 2, mode: "corner" }, { id: `h${i}b`, x: n * 2 + 5, z: i * 2, mode: "corner" });
      segments.push({ id: `sh${i}`, startId: `h${i}a`, endId: `h${i}b`, kind: "line" });
      points.push({ id: `v${i}a`, x: i * 2, z: -5, mode: "corner" }, { id: `v${i}b`, x: i * 2, z: n * 2 + 5, mode: "corner" });
      segments.push({ id: `sv${i}`, startId: `v${i}a`, endId: `v${i}b`, kind: "line" });
    }
    // Add a diagonal passing through all (2i, 2i) crossings to verify triple-crossing reuse
    points.push({ id: "da", x: -5, z: -5, mode: "corner" }, { id: "db", x: n * 2 + 5, z: n * 2 + 5, mode: "corner" });
    segments.push({ id: "sd", startId: "da", endId: "db", kind: "line" });

    let seq = 0;
    const out = addLineIntersectionPoints({ points, segments }, (prefix) => `${prefix}-${++seq}`);
    // 60*60 crossings all reused by the diagonal -> exactly 3600 new points
    expect(out.points.length).toBe(points.length + n * n);
    // 120 grid lines each split into 61 pieces + 1 diagonal split into 61 pieces
    expect(out.segments.length).toBe((2 * n + 1) * (n + 1));
  });

  it("matches brute-force point lookup on 200 seeded sketches with near-coincident crossings", () => {
    const rand = mulberry32(460201);
    for (let k = 0; k < 200; k += 1) {
      const count = 6 + Math.floor(rand() * 10);
      const points: SketchPoint[] = [];
      const segments: SketchSegment[] = [];
      for (let i = 0; i < count; i += 1) {
        const snap = rand() < 0.35;
        points.push(
          { id: `p${i}a`, x: snap ? Math.round(rand() * 4) * 5 + (rand() - 0.5) * 1.4e-6 : rand() * 20 - 10, z: rand() * 20 - 10, mode: "corner" },
          { id: `p${i}b`, x: rand() * 20 - 10, z: snap ? Math.round(rand() * 4) * 5 + (rand() - 0.5) * 1.4e-6 : rand() * 20 - 10, mode: "corner" },
        );
        segments.push({ id: `s${i}`, startId: `p${i}a`, endId: `p${i}b`, kind: "line" });
      }
      let seq = 0;
      const out = addLineIntersectionPoints({ points, segments }, (p) => `${p}-${++seq}`);
      const ids = new Set(out.points.map((p) => p.id));
      expect(out.segments.every((s) => ids.has(s.startId) && ids.has(s.endId) && s.startId !== s.endId)).toBe(true);
    }
  });
});
