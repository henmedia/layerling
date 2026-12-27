import { describe, expect, it } from "vitest";
import { changesLockedOutline } from "@/lib/sketchLock";
import { sketchProfileWithoutPoint } from "@/lib/sketchPointRemoval";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

const K = 0.5522847498307936;

/** A circle of radius r about the origin, four Bezier quarters, as sketchPrimitives builds it. */
function circle(r: number): { points: SketchPoint[]; segments: SketchSegment[] } {
  const points: SketchPoint[] = [
    { id: "e", x: r, z: 0, handleIn: { x: r, z: -K * r }, handleOut: { x: r, z: K * r } },
    { id: "s", x: 0, z: r, handleIn: { x: K * r, z: r }, handleOut: { x: -K * r, z: r } },
    { id: "w", x: -r, z: 0, handleIn: { x: -r, z: K * r }, handleOut: { x: -r, z: -K * r } },
    { id: "n", x: 0, z: -r, handleIn: { x: -K * r, z: -r }, handleOut: { x: K * r, z: -r } },
  ];
  const segments: SketchSegment[] = [
    { id: "es", startId: "e", endId: "s", kind: "bezier" },
    { id: "sw", startId: "s", endId: "w", kind: "bezier" },
    { id: "wn", startId: "w", endId: "n", kind: "bezier" },
    { id: "ne", startId: "n", endId: "e", kind: "bezier" },
  ];
  return { points, segments };
}

function bezierPoint(p0: { x: number; z: number }, p1: { x: number; z: number }, p2: { x: number; z: number }, p3: { x: number; z: number }, t: number) {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    z: u * u * u * p0.z + 3 * u * u * t * p1.z + 3 * u * t * t * p2.z + t * t * t * p3.z,
  };
}

/** A curve as it is drawn, from its end nearer the left: start, out handle, in handle, end. The same read from either end. */
function drawn(profile: SketchProfile, id: string) {
  const { startId, endId } = profile.segments.find((segment) => segment.id === id)!;
  const start = profile.points.find((entry) => entry.id === startId)!;
  const end = profile.points.find((entry) => entry.id === endId)!;
  const read = [start, start.handleOut ?? start, end.handleIn ?? end, end].map(({ x, z }) => ({ x, z }));
  return start.x <= end.x ? read : read.reverse();
}

describe("sketchProfileWithoutPoint (#641)", () => {
  it("joins the arc halves and the line halves at a crossing, instead of dropping all four", () => {
    // A circle with a straight line across its east point, both cut there.
    const base = circle(10);
    const profile: SketchProfile = {
      points: [...base.points, { id: "l1", x: 5, z: 0 }, { id: "l2", x: 20, z: 0 }],
      segments: [...base.segments, { id: "a", startId: "l1", endId: "e", kind: "line" }, { id: "b", startId: "e", endId: "l2", kind: "line" }],
    };
    const next = sketchProfileWithoutPoint(profile, "e");
    const pairs = next.segments.map((segment) => [segment.startId, segment.endId, segment.kind].join(">"));
    expect(pairs).toContain("n>s>bezier");
    expect(pairs).toContain("l1>l2>line");
    expect(next.segments).toHaveLength(4);
    expect(next.points.some((point) => point.id === "e")).toBe(false);
  });

  it("keeps arc with arc where the line only touches the circle", () => {
    const base = circle(10);
    const profile: SketchProfile = {
      points: [...base.points, { id: "l1", x: 10, z: -20 }, { id: "l2", x: 10, z: 20 }],
      segments: [...base.segments, { id: "a", startId: "l1", endId: "e", kind: "line" }, { id: "b", startId: "e", endId: "l2", kind: "line" }],
    };
    const pairs = sketchProfileWithoutPoint(profile, "e").segments.map((segment) => [segment.startId, segment.endId, segment.kind].join(">"));
    expect(pairs).toContain("n>s>bezier");
    expect(pairs).toContain("l1>l2>line");
  });

  it("keeps the joined arc on the circle", () => {
    const base = circle(10);
    const next = sketchProfileWithoutPoint({ points: base.points, segments: base.segments }, "e");
    const n = next.points.find((point) => point.id === "n")!;
    const s = next.points.find((point) => point.id === "s")!;
    const mid = bezierPoint(n, n.handleOut!, s.handleIn!, s, 0.5);
    // The half circle's middle is where the removed point was; a cubic is within a few per cent.
    expect(Math.hypot(mid.x, mid.z)).toBeGreaterThan(9.5);
    expect(mid.x).toBeGreaterThan(9.5);
  });

  it("still bridges a point between two sides, and drops sides that turn away at a crossing", () => {
    const square: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 10, z: 10 }],
      segments: [{ id: "ab", startId: "a", endId: "b", kind: "line" }, { id: "bc", startId: "b", endId: "c", kind: "line" }],
    };
    const bridged = sketchProfileWithoutPoint(square, "b");
    expect(bridged.segments.map((segment) => [segment.startId, segment.endId])).toEqual([["a", "c"]]);

    // Four lines meeting like an X with one arm bent back: only the straight pair is joined.
    const star: SketchProfile = {
      points: [{ id: "m", x: 0, z: 0 }, { id: "l", x: -10, z: 0 }, { id: "r", x: 10, z: 0 }, { id: "u", x: 0, z: -10 }, { id: "d", x: -7, z: -7 }],
      segments: ["l", "r", "u", "d"].map((other) => ({ id: `m${other}`, startId: "m", endId: other, kind: "line" as const })),
    };
    const kept = sketchProfileWithoutPoint(star, "m").segments.map((segment) => [segment.startId, segment.endId].sort().join(""));
    expect(kept).toEqual(["lr"]);
  });
});

describe("deleting a point where construction lines meet the outline", () => {
  const l = (): SketchProfile => {
    const spots = [[0, 0], [40, 0], [40, 20], [20, 20], [20, 40], [0, 40]];
    const points = spots.map(([x, z], index) => ({ id: `p${index}`, x, z }));
    return { points, segments: points.map((point, index) => ({ id: `s${index}`, kind: "line" as const, startId: point.id, endId: points[(index + 1) % points.length].id })) };
  };
  const drawn = (profile: SketchProfile) => profile.segments.map((segment) => `${segment.startId}>${segment.endId}${segment.construction ? " c" : ""}`);

  it("keeps the outline closed when the corner had a construction line", () => {
    const base = l();
    const helped: SketchProfile = {
      points: [...base.points, { id: "c", x: 30, z: 30 }],
      segments: [...base.segments, { id: "cs", kind: "line", startId: "p3", endId: "c", construction: true }],
    };
    // The same sides as without the construction line; the line itself goes with its end.
    expect(drawn(sketchProfileWithoutPoint(helped, "p3"))).toEqual(drawn(sketchProfileWithoutPoint(base, "p3")));
    expect(drawn(sketchProfileWithoutPoint(helped, "p3"))).toEqual(["p0>p1", "p1>p2", "p4>p5", "p5>p0", "p2>p4"]);
  });

  it("does not join a side of the outline and a construction line into one side", () => {
    const mixed: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 20, z: 5 }],
      segments: [{ id: "ab", kind: "line", startId: "a", endId: "b" }, { id: "bc", kind: "line", startId: "b", endId: "c", construction: true }],
    };
    expect(sketchProfileWithoutPoint(mixed, "b").segments).toEqual([]);
  });

  it("bridges two construction lines as a construction line, and the outline through the same point as outline", () => {
    const base = l();
    const crossed: SketchProfile = {
      points: [...base.points, { id: "c", x: 30, z: 30 }, { id: "d", x: 10, z: 10 }],
      segments: [
        ...base.segments,
        { id: "c1", kind: "line", startId: "c", endId: "p3", construction: true },
        { id: "c2", kind: "line", startId: "p3", endId: "d", construction: true },
      ],
    };
    expect(drawn(sketchProfileWithoutPoint(crossed, "p3"))).toEqual(["p0>p1", "p1>p2", "p4>p5", "p5>p0", "p2>p4", "c>d c"]);
  });

  it("lays the bridge beside a construction line between the same two points", () => {
    const triangle: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 10 }, { id: "c", x: 20, z: 0 }, { id: "d", x: 10, z: -10 }],
      segments: [
        { id: "ab", kind: "line", startId: "a", endId: "b" },
        { id: "bc", kind: "line", startId: "b", endId: "c" },
        { id: "cd", kind: "line", startId: "c", endId: "d" },
        { id: "da", kind: "line", startId: "d", endId: "a" },
        { id: "help", kind: "line", startId: "a", endId: "c", construction: true },
      ],
    };
    expect(drawn(sketchProfileWithoutPoint(triangle, "b"))).toEqual(["c>d", "d>a", "a>c c", "a>c"]);
  });
});

describe("deleting the point two curves both end at, or both start at", () => {
  // Two quarter arcs of radius 20 that both end at m, on top of the half circle from p to q.
  const head = (): SketchProfile => ({
    points: [
      { id: "p", x: 0, z: 0, handleOut: { x: 0, z: K * 20 } },
      { id: "m", x: 20, z: 20, handleIn: { x: 20 - K * 20, z: 20 } },
      { id: "q", x: 40, z: 0, handleOut: { x: 40, z: K * 20 } },
    ],
    segments: [{ id: "pm", kind: "bezier", startId: "p", endId: "m" }, { id: "qm", kind: "bezier", startId: "q", endId: "m" }],
  });
  const point = (profile: SketchProfile, id: string) => profile.points.find((entry) => entry.id === id)!;
  /** The joined curve at its middle, read as it is drawn: out handle at its start, in handle at its end. */
  const middle = (profile: SketchProfile) => {
    const segment = profile.segments[profile.segments.length - 1];
    const start = point(profile, segment.startId);
    const end = point(profile, segment.endId);
    return start.handleOut && end.handleIn ? bezierPoint(start, start.handleOut, end.handleIn, end, 0.5) : null;
  };

  it("hands the handle over to the slot the joined curve reads, so the arc stays an arc", () => {
    const next = sketchProfileWithoutPoint(head(), "m");
    expect(next.segments.map((segment) => `${segment.startId}>${segment.endId}`)).toEqual(["p>q"]);
    expect(point(next, "q").handleOut).toBeUndefined();
    const mid = middle(next)!;
    // The half circle about (20, 0) passes (20, 20), where the removed point was.
    expect(mid.x).toBeCloseTo(20, 6);
    expect(mid.z).toBeCloseTo(20, 1);
  });

  it("does the same for two curves that both start at the point", () => {
    const tail: SketchProfile = {
      points: [
        { id: "p", x: 0, z: 0, handleIn: { x: 0, z: K * 20 } },
        { id: "m", x: 20, z: 20, handleOut: { x: 20 - K * 20, z: 20 } },
        { id: "q", x: 40, z: 0, handleIn: { x: 40, z: K * 20 } },
      ],
      segments: [{ id: "mp", kind: "bezier", startId: "m", endId: "p" }, { id: "mq", kind: "bezier", startId: "m", endId: "q" }],
    };
    const mid = middle(sketchProfileWithoutPoint(tail, "m"))!;
    expect(mid.x).toBeCloseTo(20, 6);
    expect(mid.z).toBeCloseTo(20, 1);
  });

  it("keeps both curves and the drawn direction where another curve bends by the slot", () => {
    // A curve r -> q ends at q and bends by q's in handle, which the joined curve would need too: both are turned round.
    const profile = head();
    profile.points.push({ id: "r", x: 60, z: 20, handleOut: { x: 60, z: 10 } });
    profile.points[2] = { ...profile.points[2], handleIn: { x: 50, z: 0 } };
    profile.segments.push({ id: "rq", kind: "bezier", startId: "r", endId: "q" });
    const next = sketchProfileWithoutPoint(profile, "m");
    expect(next.segments.map((segment) => `${segment.startId}>${segment.endId}`)).toEqual(["q>r", "p>q"]);
    expect(drawn(next, "rq")).toEqual(drawn(profile, "rq"));
    expect(middle(next)!.z).toBeCloseTo(20, 1);
  });

  it("leaves a locked point as it is and turns the curve round instead", () => {
    const profile = head();
    profile.points[2] = { ...profile.points[2], locked: true };
    const next = sketchProfileWithoutPoint(profile, "m");
    expect(next.segments.map((segment) => `${segment.startId}>${segment.endId}`)).toEqual(["q>p"]);
    expect(point(next, "q")).toEqual(point(profile, "q"));
    expect(point(next, "p").handleIn).toEqual({ x: 0, z: K * 20 });
    // Both locked: nothing can be handed over, and neither point changes.
    const both = head();
    both.points = both.points.map((entry) => entry.id === "m" ? entry : { ...entry, locked: true });
    const kept = sketchProfileWithoutPoint(both, "m");
    expect(point(kept, "p")).toEqual(point(both, "p"));
    expect(point(kept, "q")).toEqual(point(both, "q"));
  });

  it("keeps a smooth point smooth: its two handles change places", () => {
    const profile = head();
    profile.points[2] = { ...profile.points[2], mode: "smooth", handleIn: { x: 40, z: -K * 20 } };
    const q = point(sketchProfileWithoutPoint(profile, "m"), "q");
    expect(q.mode).toBe("smooth");
    expect(q.handleOut).toEqual({ x: 40, z: -K * 20 });
    expect(q.handleIn!.x).toBeCloseTo(40, 9);
    expect(q.handleIn!.z).toBeGreaterThan(0);
  });

  it("leaves a chain that runs one way exactly as before", () => {
    const base = circle(10);
    const next = sketchProfileWithoutPoint({ points: base.points, segments: base.segments }, "e");
    expect(next.segments.map((segment) => `${segment.startId}>${segment.endId}`)).toEqual(["sw", "wn", "ns"].map((pair) => `${pair[0]}>${pair[1]}`));
    expect(next.points.find((entry) => entry.id === "w")).toEqual(base.points.find((entry) => entry.id === "w"));
  });
});

describe("deleting a point of an arc beside a locked point (round 15)", () => {
  it("leaves the locked point's handles alone in a chain that runs one way, so the deletion is not refused", () => {
    const base = circle(10);
    const locked = { points: base.points.map((entry) => (entry.id === "s" ? { ...entry, locked: true } : entry)), segments: base.segments };
    const next = sketchProfileWithoutPoint(locked, "e");
    expect(next.points.find((entry) => entry.id === "s")).toEqual(locked.points.find((entry) => entry.id === "s"));
    expect(changesLockedOutline(locked, next)).toBe(false);
    expect(next.segments.map((segment) => `${segment.startId}>${segment.endId}`)).toContain("n>s");
    // Without the lock the two quarters are still rounded out to one half circle.
    const free = sketchProfileWithoutPoint({ points: base.points, segments: base.segments }, "e");
    expect(free.points.find((entry) => entry.id === "s")!.handleIn!.x).toBeCloseTo((4 / 3) * 10);
  });
});
