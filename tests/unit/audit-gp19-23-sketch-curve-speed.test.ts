import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { curveSketchSegment, CURVE_BULGE } from "@/lib/sketchSegmentCurve";
import { cloneSketchProfile, withoutSmoothSidesAt } from "@/lib/sketchSmoothHandles";
import type { SketchProfile } from "@/types/layerling";

/** Exact pre-optimization implementation used to prove bit-identical output. */
function referenceCurveSketchSegment(profile: SketchProfile, segmentId: string, bulge = CURVE_BULGE): SketchProfile | null {
  const next = cloneSketchProfile(profile);
  const segment = next.segments.find((entry) => entry.id === segmentId);
  const start = segment && next.points.find((point) => point.id === segment.startId);
  const end = segment && next.points.find((point) => point.id === segment.endId);
  if (!segment || !start || !end || start.id === end.id) return null;
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return null;
  let normal = { x: dz / length, z: -dx / length };
  const middle = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
  const centre = next.points.reduce((sum, point) => ({ x: sum.x + point.x / next.points.length, z: sum.z + point.z / next.points.length }), { x: 0, z: 0 });
  const closed = next.points.length >= 3 && next.points.every((point) => next.segments.filter((entry) => entry.startId === point.id || entry.endId === point.id).length >= 2);
  const across = (point: { x: number; z: number }) => (point.x - middle.x) * normal.x + (point.z - middle.z) * normal.z;
  const neighbourPull = next.segments.reduce((sum, entry) => {
    if (entry.id === segment.id) return sum;
    const farId = entry.startId === start.id || entry.startId === end.id ? entry.endId : entry.endId === start.id || entry.endId === end.id ? entry.startId : null;
    const far = farId && farId !== start.id && farId !== end.id ? next.points.find((point) => point.id === farId) : null;
    return far ? sum + across(far) : sum;
  }, 0);
  if (Math.abs(neighbourPull) > length * 1e-3) {
    if (neighbourPull > 0) normal = { x: -normal.x, z: -normal.z };
  } else if (closed && (middle.x - centre.x) * normal.x + (middle.z - centre.z) * normal.z < 0) normal = { x: -normal.x, z: -normal.z };
  const push = length * bulge;
  const slotHeld = (pointId: string, slot: "handleOut" | "handleIn") => next.segments.some((entry) =>
    entry.id !== segment.id && (entry.kind ?? "line") !== "line" && (slot === "handleOut" ? entry.startId === pointId : entry.endId === pointId));
  const forwardFree = !slotHeld(start.id, "handleOut") && !slotHeld(end.id, "handleIn");
  const reverseFree = !slotHeld(end.id, "handleOut") && !slotHeld(start.id, "handleIn");
  if (!forwardFree && !reverseFree) return null;
  const from = forwardFree ? start : end;
  const to = forwardFree ? end : start;
  const sign = forwardFree ? 1 : -1;
  if (!forwardFree) {
    segment.startId = end.id;
    segment.endId = start.id;
  }
  segment.kind = "bezier";
  from.handleOut = { x: from.x + (sign * dx) / 3 + normal.x * push, z: from.z + (sign * dz) / 3 + normal.z * push };
  to.handleIn = { x: to.x - (sign * dx) / 3 + normal.x * push, z: to.z - (sign * dz) / 3 + normal.z * push };
  for (const point of [from, to]) {
    if (point.mode !== "smooth" || !point.handleIn || !point.handleOut) continue;
    const inX = point.handleIn.x - point.x;
    const inZ = point.handleIn.z - point.z;
    const outX = point.handleOut.x - point.x;
    const outZ = point.handleOut.z - point.z;
    const inLine = Math.abs(inX * outZ - inZ * outX) <= 1e-6 * Math.max(1, Math.hypot(inX, inZ) * Math.hypot(outX, outZ)) && inX * outX + inZ * outZ <= 0;
    if (!inLine) point.mode = "split";
  }
  withoutSmoothSidesAt(next, new Set([from.id, to.id]));
  return next;
}

describe("Audit gp19-23: curveSketchSegment O(P+S) degree map", () => {
  it("matches the reference implementation bit-for-bit across 50 seeded random profiles", () => {
    let seed = 20261219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const modes = [undefined, "corner", "smooth", "split"] as const;
    for (let trial = 0; trial < 50; trial += 1) {
      const count = 2 + Math.floor(rand() * 10);
      const points = Array.from({ length: count }, (_, i) => ({
        id: `p${i}`,
        x: (rand() - 0.5) * 100,
        z: (rand() - 0.5) * 100,
        mode: modes[Math.floor(rand() * modes.length)],
      }));
      const segments: SketchProfile["segments"] = [];
      // Mix closed rings, open chains, disconnected components, self-loops, and pre-curved sides.
      const closed = trial % 2 === 0 && count >= 3;
      for (let i = 0; i < (closed ? count : count - 1); i += 1) {
        if (rand() < 0.1) continue;
        segments.push({
          id: `s${segments.length}`,
          startId: points[i].id,
          endId: points[(i + 1) % count].id,
          kind: rand() < 0.25 ? "bezier" : "line",
        });
      }
      if (trial % 5 === 0) {
        segments.push({ id: `loop`, startId: points[0].id, endId: points[0].id, kind: "line" });
      }
      const extra = Math.floor(rand() * 4);
      for (let e = 0; e < extra; e += 1) {
        const a = Math.floor(rand() * count);
        const b = Math.floor(rand() * count);
        segments.push({ id: `x${e}`, startId: points[a].id, endId: points[b].id, kind: rand() < 0.2 ? "bezier" : "line" });
      }
      const profile: SketchProfile = { points, segments };
      const bulge = trial % 3 === 0 ? -0.3 : CURVE_BULGE;
      for (const segment of segments) {
        expect(curveSketchSegment(profile, segment.id, bulge)).toEqual(referenceCurveSketchSegment(profile, segment.id, bulge));
      }
    }
  });

  it("curves all 500 segments of a 500-gon quickly", () => {
    const n = 500;
    let profile: SketchProfile = {
      points: Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return { id: `p-${i}`, x: 50 * Math.cos(a), z: 50 * Math.sin(a) };
      }),
      segments: Array.from({ length: n }, (_, i) => ({
        id: `s-${i}`,
        startId: `p-${i}`,
        endId: `p-${(i + 1) % n}`,
        kind: "line" as const,
      })),
    };
    const start = performance.now();
    for (let i = 0; i < n; i += 1) {
      profile = curveSketchSegment(profile, `s-${i}`) ?? profile;
    }
    const elapsedMs = performance.now() - start;
    expect(profile.segments.every((segment) => segment.kind === "bezier")).toBe(true);
    // Measured ~92 ms standalone (vs ~1,740 ms before), ~353 ms under 64 parallel workers.
    expect(elapsedMs).toBeLessThan(1000);
  });
});
