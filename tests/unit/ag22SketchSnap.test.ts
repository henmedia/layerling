import { describe, expect, it } from "vitest";
import { constructionCrossings, crossingOfPieces, isConstructionSegment } from "@/lib/sketchConstruction";
import { sketchSnapPoints } from "@/lib/sketchSnapPoints";
import { openEndPoints } from "@/lib/sketchPointJoin";
import { movingPointSnap, movingPointSnapTargets } from "@/lib/sketchMovingPointSnap";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

type Plane = { x: number; z: number };

/** constructionCrossings as it was before round 22: every crossing against every point and every crossing found. */
function crossingsBefore(profile: SketchProfile): Plane[] {
  const pointById = new Map(profile.points.map((point) => [point.id, point]));
  const straight = profile.segments.flatMap((segment) => {
    if ((segment.kind ?? "line") !== "line") return [];
    const start = pointById.get(segment.startId);
    const end = pointById.get(segment.endId);
    return start && end ? [{ segment, start, end }] : [];
  });
  const crossings: Plane[] = [];
  const known = (point: Plane) => crossings.some((entry) => Math.hypot(entry.x - point.x, entry.z - point.z) < 1e-6)
    || profile.points.some((entry) => Math.hypot(entry.x - point.x, entry.z - point.z) < 1e-6);
  straight.forEach((first, index) => {
    if (!isConstructionSegment(first.segment)) return;
    straight.forEach((second, otherIndex) => {
      if (otherIndex === index || (isConstructionSegment(second.segment) && otherIndex < index)) return;
      const crossing = crossingOfPieces([first.start, first.end], [second.start, second.end]);
      if (crossing && !known(crossing)) crossings.push(crossing);
    });
  });
  return crossings;
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/**
 * Lines on a coarse grid, many through the same spots, some shifted by less or a little more than 1e-6 and some right
 * at the edge of a 2e-6 cell, so crossings fall together, nearly together, and onto points.
 */
function randomSketch(seed: number, lines: number): SketchProfile {
  const next = random(seed);
  const jitter = () => {
    const pick = next();
    if (pick < 0.5) return 0;
    if (pick < 0.65) return (next() - 0.5) * 1.8e-6;
    if (pick < 0.8) return (next() < 0.5 ? -1 : 1) * (0.9e-6 + next() * 0.2e-6);
    return Math.round(next() * 4) * 2e-6 - 1e-12 * (next() < 0.5 ? 1 : 0);
  };
  const coordinate = () => Math.round((next() - 0.5) * 8) * 5 + jitter();
  const points: SketchPoint[] = [];
  const segments: SketchSegment[] = [];
  for (let index = 0; index < lines; index += 1) {
    const start = { id: `a${index}`, x: coordinate(), z: coordinate() } as SketchPoint;
    const end = { id: `b${index}`, x: coordinate(), z: coordinate() } as SketchPoint;
    points.push(start, end);
    segments.push({ id: `s${index}`, startId: start.id, endId: end.id, ...(next() < 0.5 ? { construction: true } : {}) } as SketchSegment);
  }
  // Points lying on some crossings already.
  const found = crossingsBefore({ points, segments } as SketchProfile);
  found.slice(0, Math.floor(found.length / 4)).forEach((crossing, index) => {
    points.push({ id: `c${index}`, x: crossing.x + (next() - 0.5) * 2.4e-6, z: crossing.z } as SketchPoint);
  });
  return { points, segments } as SketchProfile;
}

describe("constructionCrossings over cells (Antigravity, round 22)", () => {
  it("finds the same crossings in the same order as going through every point", () => {
    let compared = 0;
    for (let seed = 1; seed <= 400; seed += 1) {
      const sketch = randomSketch(seed, 6 + (seed % 30));
      const before = crossingsBefore(sketch);
      expect(constructionCrossings(sketch)).toEqual(before);
      compared += before.length;
    }
    expect(compared).toBeGreaterThan(1000);
  });

  it("counts a crossing within 1e-6 of a point as that point, also across a cell's edge", () => {
    const sketch = {
      points: [
        { id: "a", x: -10, z: 0 }, { id: "b", x: 10, z: 0 },
        { id: "c", x: 0, z: -10 }, { id: "d", x: 0, z: 10 },
        // 0.9e-6 off the crossing at (0, 0), on the other side of the cell edge at 0.
        { id: "e", x: -0.9e-6, z: 0 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", construction: true },
        { id: "s2", startId: "c", endId: "d" },
      ],
    } as unknown as SketchProfile;
    expect(crossingsBefore(sketch)).toEqual([]);
    expect(constructionCrossings(sketch)).toEqual([]);
  });
});

describe("snap targets of a dragged point, worked out as the drag starts (Antigravity, round 22)", () => {
  it("are those of the sketch with the point where it is now", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const next = random(seed * 7);
      const sketch = randomSketch(seed, 4 + (seed % 12));
      // Some curves, so circle centres come in too.
      const segments = sketch.segments.map((segment, index) => index % 5 === 0 ? { ...segment, kind: "bezier" } as SketchSegment : segment);
      const points = sketch.points.map((point, index) => index % 3 === 0
        ? { ...point, handleOut: { x: point.x + 3, z: point.z + 1 }, handleIn: { x: point.x - 1, z: point.z + 3 }, ...(index % 9 === 0 ? { locked: true } : {}) }
        : point);
      const profile = { ...sketch, points, segments } as SketchProfile;
      const dragged = points[Math.floor(next() * points.length)];
      const snap = movingPointSnap(profile, dragged.id);
      // Moves, among them onto the middle of another line, so that middle drops out.
      const middles = sketchSnapPoints(profile, dragged.id);
      const spots = [{ x: dragged.x, z: dragged.z }, { x: next() * 40 - 20, z: next() * 40 - 20 }, ...middles.slice(0, 3)];
      spots.forEach((spot) => {
        const shown = { ...profile, points: profile.points.map((point) => point.id === dragged.id ? { ...point, ...spot } : point) };
        const expected = [...sketchSnapPoints(shown, dragged.id), ...openEndPoints(shown, dragged.id)];
        expect(movingPointSnapTargets(snap, shown, dragged.id)).toEqual(expected);
      });
      // Unmoved, the profile itself.
      expect(movingPointSnapTargets(snap, profile, dragged.id)).toEqual([...sketchSnapPoints(profile, dragged.id), ...openEndPoints(profile, dragged.id)]);
      // Something else changed too: worked out afresh.
      const other = points.find((point) => point.id !== dragged.id)!;
      const changed = { ...profile, points: profile.points.map((point) => point.id === other.id ? { ...point, x: point.x + 1 } : point) };
      expect(movingPointSnapTargets(snap, changed, dragged.id)).toEqual([...sketchSnapPoints(changed, dragged.id), ...openEndPoints(changed, dragged.id)]);
    }
  });
});
