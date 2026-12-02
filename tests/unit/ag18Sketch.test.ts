import { describe, expect, it } from "vitest";
import { resizeSketchPoints, resizeSketchPointsToSize } from "@/lib/sketchSelectionResize";
import { rotateSketchPoints, selectedClosedSketchPoints, sketchPointsPivot } from "@/lib/sketchRotation";
import { orderedPaths, pathEdges } from "@/lib/sketchPaths";
import { sampledPath } from "@/lib/sketchStroke";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { walkClosesRing } from "@/lib/sketchRingClosed";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

const boundsOf = (points: SketchPoint[]) => {
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
};
const spans = (points: SketchPoint[]) => {
  const b = boundsOf(points);
  return [b.width, b.depth];
};

describe("Runde 18: a sketch selection narrower than 0.5 mm resizes to the size asked", () => {
  const tiny: SketchPoint[] = [{ id: "a", x: 0, z: 0 }, { id: "b", x: 0.2, z: 0 }, { id: "c", x: 0.2, z: 10 }, { id: "d", x: 0, z: 10 }];

  it("types 10 mm onto a 0.2 mm wide selection (was 4 mm)", () => {
    const [width, depth] = spans(resizeSketchPointsToSize(tiny, boundsOf(tiny), "x", 10));
    expect(width).toBeCloseTo(10, 9);
    expect(depth).toBeCloseTo(10, 9);
  });

  it("keeps the proportions while doing so (was 4 x 200)", () => {
    const [width, depth] = spans(resizeSketchPointsToSize(tiny, boundsOf(tiny), "x", 10, true));
    expect(width).toBeCloseTo(10, 9);
    expect(depth).toBeCloseTo(500, 6);
  });

  it("does not jump when a handle is only touched, from either side", () => {
    expect(spans(resizeSketchPoints(tiny, boundsOf(tiny), "e", { x: 0.2, z: 5 }))[0]).toBeCloseTo(0.2, 9);
    expect(spans(resizeSketchPoints(tiny, boundsOf(tiny), "w", { x: 0, z: 5 }))[0]).toBeCloseTo(0.2, 9);
  });

  it("still treats points under a micrometre apart as one line", () => {
    const noisy: SketchPoint[] = [{ id: "a", x: 0, z: 0 }, { id: "b", x: 1e-7, z: 10 }];
    expect(spans(resizeSketchPoints(noisy, boundsOf(noisy), "e", { x: 5, z: 5 }))[0]).toBeLessThan(1e-5);
  });
});

describe("Runde 18: a selection turns about the middle of its frame, curves included", () => {
  const k = (4 / 3) * 10;
  const d: SketchPoint[] = [{ id: "p", x: 0, z: 0, handleOut: { x: k, z: 0 } }, { id: "q", x: 0, z: 20, handleIn: { x: k, z: 20 } }];
  const segments: SketchSegment[] = [{ id: "s1", startId: "p", endId: "q", kind: "bezier" }, { id: "s2", startId: "q", endId: "p", kind: "line" }];

  it("a D shape turns about its middle, not about its straight side", () => {
    expect(sketchPointsPivot(d, segments)).toEqual({ x: 5, z: 10 });
    expect(rotateSketchPoints(d, 180, segments)[0].x).toBeCloseTo(10, 9);
  });

  it("without segments it stays the middle of the points", () => {
    expect(sketchPointsPivot(d)).toEqual({ x: 0, z: 10 });
  });
});

describe("Runde 18: a side without a kind is a line everywhere, as the body takes it", () => {
  const rect = {
    points: [
      { id: "a", x: 0, z: 0, handleOut: { x: 5, z: -20 } }, { id: "b", x: 20, z: 0, handleIn: { x: 15, z: -20 } },
      { id: "c", x: 20, z: 10 }, { id: "d", x: 0, z: 10 },
    ],
    segments: [
      { id: "s1", startId: "a", endId: "b" },
      { id: "s2", startId: "b", endId: "c", kind: "line" }, { id: "s3", startId: "c", endId: "d", kind: "line" }, { id: "s4", startId: "d", endId: "a", kind: "line" },
    ],
  } as SketchProfile;

  it("the drawn outline does not bow out (was down to z = -15)", () => {
    const edges = pathEdges(orderedPaths(rect));
    expect(Math.min(...edges.flatMap((edge) => [edge.from.z, edge.to.z]))).toBeCloseTo(0, 9);
  });

  it("the stroke samples it straight", () => {
    const [path] = orderedCadSketchPaths(rect);
    expect(Math.min(...sampledPath(path).map((point) => point.z))).toBeCloseTo(0, 9);
  });

  it("a bezier side with the same handles still bows", () => {
    const curved = { ...rect, segments: rect.segments.map((s) => (s.id === "s1" ? { ...s, kind: "bezier" as const } : s)) };
    const edges = pathEdges(orderedPaths(curved));
    expect(Math.min(...edges.flatMap((edge) => [edge.from.z, edge.to.z]))).toBeLessThan(-14);
  });

  it("two kind-less sides between two points lie on each other and close no ring", () => {
    const pair = {
      points: [{ id: "a", x: 0, z: 0, handleOut: { x: 3, z: -5 }, handleIn: { x: 3, z: 5 } }, { id: "b", x: 10, z: 0, handleIn: { x: 7, z: -5 }, handleOut: { x: 7, z: 5 } }],
      segments: [{ id: "s1", startId: "a", endId: "b" }, { id: "s2", startId: "b", endId: "a" }],
    } as SketchProfile;
    expect(selectedClosedSketchPoints(pair, { pointIds: ["a", "b"], segmentIds: ["s1", "s2"] })).toBeNull();
    const [a, b] = pair.points;
    expect(walkClosesRing([{ segment: pair.segments[0], from: a, to: b }, { segment: pair.segments[1], from: b, to: a }])).toBe(false);
  });
});
