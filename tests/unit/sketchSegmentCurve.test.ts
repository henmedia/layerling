import { describe, expect, it } from "vitest";
import { changesLockedOutline } from "@/lib/sketchLock";
import { withSmoothSketchHandles } from "@/lib/sketchSmoothHandles";
import { curveSketchSegment, flipSketchSegmentCurve, isSegmentCurved, straightenSketchSegment } from "@/lib/sketchSegmentCurve";
import type { SketchProfile } from "@/types/layerling";

function rectangle(): SketchProfile {
  const points = [{ id: "a", x: 0, z: 0 }, { id: "b", x: 40, z: 0 }, { id: "c", x: 40, z: 20 }, { id: "d", x: 0, z: 20 }];
  return { points, segments: points.map((p, i) => ({ id: `s${i}`, kind: "line" as const, startId: p.id, endId: points[(i + 1) % 4].id })) };
}

describe("curving a straight side of a sketch (#171)", () => {
  it("bows the top side of a rectangle outwards, away from the middle", () => {
    const profile = rectangle();
    const curved = curveSketchSegment(profile, "s0")!;
    expect(curved.segments.find((s) => s.id === "s0")?.kind).toBe("bezier");
    expect(isSegmentCurved(curved, curved.segments[0])).toBe(true);
    const a = curved.points.find((p) => p.id === "a")!;
    const b = curved.points.find((p) => p.id === "b")!;
    // The top side runs along z = 0; the rectangle lies below it (larger z), so the bow goes up (smaller z).
    expect(a.handleOut!.z).toBeLessThan(0);
    expect(b.handleIn!.z).toBeLessThan(0);
    expect(a.handleOut!.x).toBeCloseTo(40 / 3, 9);
    expect(b.handleIn!.x).toBeCloseTo(40 - 40 / 3, 9);
    expect(Math.abs(a.handleOut!.z)).toBeCloseTo(10, 9);
    // The other sides stay straight, and the input is untouched.
    expect(curved.segments.filter((s) => s.kind === "line")).toHaveLength(3);
    expect(profile.points[0].handleOut).toBeUndefined();
  });

  it("bows the bottom side downwards, whichever way it was drawn", () => {
    const flipped = rectangle();
    flipped.segments[2] = { id: "s2", kind: "line", startId: "d", endId: "c" };
    const curved = curveSketchSegment(flipped, "s2")!;
    const d = curved.points.find((p) => p.id === "d")!;
    expect(d.handleOut!.z).toBeGreaterThan(20);
  });

  it("bows an open line to its left and refuses a point on itself", () => {
    const open: SketchProfile = { points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 20, z: 0 }], segments: [{ id: "s", kind: "line", startId: "a", endId: "b" }] };
    const curved = curveSketchSegment(open, "s")!;
    expect(isSegmentCurved(curved, curved.segments[0])).toBe(true);
    expect(curveSketchSegment(open, "missing")).toBeNull();
  });

  it("straightens it again and removes the handles it alone used", () => {
    const curved = curveSketchSegment(rectangle(), "s0")!;
    const straight = straightenSketchSegment(curved, "s0")!;
    expect(straight.segments.find((s) => s.id === "s0")?.kind).toBe("line");
    expect(straight.points.find((p) => p.id === "a")?.handleOut).toBeUndefined();
    expect(straight.points.find((p) => p.id === "b")?.handleIn).toBeUndefined();
    expect(straightenSketchSegment(straight, "s0")).toBeNull();
  });

  it("keeps a handle that another curve still needs", () => {
    // Two curved sides that both end at b: straightening one leaves the other's handle in place.
    const profile = rectangle();
    profile.segments[1] = { id: "s1", kind: "line", startId: "c", endId: "b" };
    const both = curveSketchSegment(curveSketchSegment(profile, "s0")!, "s1")!;
    const straight = straightenSketchSegment(both, "s0")!;
    expect(isSegmentCurved(straight, straight.segments.find((s) => s.id === "s1")!)).toBe(true);
    expect(straight.points.find((p) => p.id === "a")?.handleOut).toBeUndefined();
  });

  // Runde 17: a point has one handleOut and one handleIn. A second curve starting at a took the first one's
  // handleOut, so curving the left side bent the top side as well.
  it("lays a second curve from the same point the other way round instead of taking the first one's handle", () => {
    const profile = rectangle();
    profile.segments[3] = { id: "s3", kind: "line", startId: "a", endId: "d" };
    profile.points[0] = { ...profile.points[0], mode: "smooth" };
    const first = curveSketchSegment(profile, "s0")!;
    const handleOfTop = first.points.find((p) => p.id === "a")!.handleOut!;
    const both = curveSketchSegment(first, "s3")!;
    const s3 = both.segments.find((s) => s.id === "s3")!;
    expect([s3.startId, s3.endId]).toEqual(["d", "a"]);
    const a = both.points.find((p) => p.id === "a")!;
    expect(a.handleOut).toEqual(handleOfTop);
    // The left side x = 0 bows outwards, to the left.
    expect(a.handleIn!.x).toBeLessThan(0);
    expect(both.points.find((p) => p.id === "d")!.handleOut!.x).toBeLessThan(0);
    expect(isSegmentCurved(both, both.segments.find((s) => s.id === "s0")!)).toBe(true);
    expect(isSegmentCurved(both, s3)).toBe(true);
    // The two curves bow out at a in different directions: no longer one smooth line through it.
    expect(a.mode).toBe("split");
    // Straightening the top side now frees its handle and keeps the left side's.
    const straight = straightenSketchSegment(both, "s0")!;
    expect(straight.points.find((p) => p.id === "a")?.handleOut).toBeUndefined();
    expect(straight.points.find((p) => p.id === "a")?.handleIn).toEqual(a.handleIn);
    expect(isSegmentCurved(straight, straight.segments.find((s) => s.id === "s3")!)).toBe(true);
  });

  it("leaves a third curve at a point straight rather than bending another one", () => {
    const profile = rectangle();
    profile.points.push({ id: "e", x: -20, z: -20 });
    profile.segments.push({ id: "s4", kind: "line", startId: "a", endId: "e" });
    let next = curveSketchSegment(profile, "s0")!;
    next = curveSketchSegment(next, "s3")!;
    expect(curveSketchSegment(next, "s4")).toBeNull();
  });
});

// A side that cuts a corner off bent against the corner, on an open line and on any sketch that was not
// closed all round (Discussion #1782): it now bows away from the sides it is joined to.
describe("curving a side that cuts a corner off (Discussion #1782)", () => {
  const corner = (reversed = false): SketchProfile => ({
    points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 70, z: 0 }, { id: "c", x: 100, z: -30 }, { id: "d", x: 100, z: -100 }],
    segments: [
      { id: "s0", kind: "line", startId: "a", endId: "b" },
      reversed ? { id: "s1", kind: "line", startId: "c", endId: "b" } : { id: "s1", kind: "line", startId: "b", endId: "c" },
      { id: "s2", kind: "line", startId: "c", endId: "d" },
    ],
  });

  it("rounds the corner on an open line, whichever way the side was drawn", () => {
    for (const reversed of [false, true]) {
      const curved = curveSketchSegment(corner(reversed), "s1")!;
      const b = curved.points.find((p) => p.id === "b")!;
      const c = curved.points.find((p) => p.id === "c")!;
      const handleAtB = reversed ? c.handleOut! && b.handleIn! : b.handleOut!;
      const handleAtC = reversed ? c.handleOut! : c.handleIn!;
      // The corner the side cuts off lies at (100, 0): towards it, x + z grows beyond the straight side's 70.
      expect(handleAtB.x + handleAtB.z).toBeGreaterThan(70);
      expect(handleAtC.x + handleAtC.z).toBeGreaterThan(70);
    }
  });

  it("still bows a side of a rectangle outwards", () => {
    const curved = curveSketchSegment(rectangle(), "s0")!;
    expect(curved.points.find((p) => p.id === "a")!.handleOut!.z).toBeLessThan(0);
  });
});

describe("flipping the bow of a curved side (Discussion #2566)", () => {
  it("lays the bow on the other side of the line between the ends and back again", () => {
    const curved = curveSketchSegment(rectangle(), "s0")!;
    const flipped = flipSketchSegmentCurve(curved, "s0")!;
    const a = flipped.points.find((p) => p.id === "a")!;
    const b = flipped.points.find((p) => p.id === "b")!;
    // The top side ran up (z < 0); now it bows down into the rectangle, by the same amount, with the same reach along the side.
    expect(a.handleOut!.z).toBeCloseTo(10, 9);
    expect(b.handleIn!.z).toBeCloseTo(10, 9);
    expect(a.handleOut!.x).toBeCloseTo(40 / 3, 9);
    expect(b.handleIn!.x).toBeCloseTo(40 - 40 / 3, 9);
    const back = flipSketchSegmentCurve(flipped, "s0")!;
    expect(back.points.find((p) => p.id === "a")!.handleOut!.z).toBeCloseTo(-10, 9);
    expect(back.points.find((p) => p.id === "b")!.handleIn!.z).toBeCloseTo(-10, 9);
    // The input is untouched.
    expect(curved.points.find((p) => p.id === "a")!.handleOut!.z).toBeCloseTo(-10, 9);
  });

  it("mirrors across a slanted chord, keeping each handle's distance from the chord", () => {
    const open: SketchProfile = { points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 30, z: 40 }], segments: [{ id: "s", kind: "line", startId: "a", endId: "b" }] };
    const curved = curveSketchSegment(open, "s")!;
    const flipped = flipSketchSegmentCurve(curved, "s")!;
    const side = (p: { x: number; z: number }) => (p.x * 40 - p.z * 30) / 50;
    const before = curved.points.find((p) => p.id === "a")!.handleOut!;
    const after = flipped.points.find((p) => p.id === "a")!.handleOut!;
    expect(side(after)).toBeCloseTo(-side(before), 9);
    expect(Math.hypot(after.x, after.z)).toBeCloseTo(Math.hypot(before.x, before.z), 9);
  });

  it("makes a smooth end point a split corner, and does nothing on a straight side", () => {
    const curved = curveSketchSegment(rectangle(), "s0")!;
    curved.points.find((p) => p.id === "a")!.mode = "smooth";
    curved.points.find((p) => p.id === "a")!.handleIn = { x: -5, z: 3 };
    expect(flipSketchSegmentCurve(curved, "s0")!.points.find((p) => p.id === "a")!.mode).toBe("split");
    expect(flipSketchSegmentCurve(rectangle(), "s0")).toBeNull();
  });

  it("turns the sides of a Smooth Curve into plain curves, so a later smoothing does not lay the flip away (Antigravity round 1)", () => {
    const points = [{ id: "a", x: 0, z: 0 }, { id: "b", x: 20, z: 15 }, { id: "c", x: 40, z: 0 }];
    const smooth: SketchProfile = { points, segments: [{ id: "s0", kind: "smooth", startId: "a", endId: "b" }, { id: "s1", kind: "smooth", startId: "b", endId: "c" }] };
    const laid = withSmoothSketchHandles(smooth);
    const flipped = flipSketchSegmentCurve(laid, "s1")!;
    expect(flipped.segments.map((s) => s.kind)).toEqual(["bezier", "bezier"]);
    const b = flipped.points.find((p) => p.id === "b")!;
    expect(withSmoothSketchHandles(flipped).points.find((p) => p.id === "b")!.handleOut).toEqual(b.handleOut);
  });

  it("returns null when both handles lie on the line between the ends, nothing to turn over", () => {
    const flat: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0, handleOut: { x: 10, z: 0 }, mode: "smooth", handleIn: { x: -10, z: 0 } }, { id: "b", x: 30, z: 0, handleIn: { x: 20, z: 0 } }],
      segments: [{ id: "s", kind: "bezier", startId: "a", endId: "b" }],
    };
    expect(flipSketchSegmentCurve(flat, "s")).toBeNull();
  });

  it("leaves the sides of a locked smooth outline alone (Antigravity round 2)", () => {
    const points = [{ id: "a", x: 0, z: 0, locked: true }, { id: "b", x: 20, z: 15, locked: true }, { id: "c", x: 40, z: 0, locked: true }, { id: "d", x: 20, z: 40 }];
    const profile = withSmoothSketchHandles({ points, segments: [{ id: "s0", kind: "smooth", startId: "a", endId: "b" }, { id: "s1", kind: "smooth", startId: "b", endId: "c" }, { id: "s2", kind: "bezier", startId: "b", endId: "d" }] });
    const b = profile.points.find((p) => p.id === "b")!;
    profile.points.find((p) => p.id === "d")!.handleIn = { x: 30, z: 30 };
    b.handleOut = { x: 20 + (20 - 20) / 3, z: 15 + (40 - 15) / 3 };
    const flipped = flipSketchSegmentCurve(profile, "s2");
    expect(flipped).not.toBeNull();
    expect(flipped!.segments.filter((s) => s.id !== "s2").map((s) => s.kind)).toEqual(["smooth", "smooth"]);
    expect(changesLockedOutline(profile, flipped!)).toBe(false);
  });

  it("curving a side next to a Smooth Curve keeps the split when it is smoothed again (Antigravity round 2)", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 20, z: 15 }, { id: "c", x: 40, z: 10 }],
      segments: [{ id: "s0", kind: "smooth", startId: "a", endId: "b" }, { id: "s1", kind: "line", startId: "b", endId: "c" }],
    };
    const curved = curveSketchSegment(withSmoothSketchHandles(profile), "s1")!;
    const b = curved.points.find((p) => p.id === "b")!;
    expect(b.mode).toBe("split");
    expect(curved.segments.find((s) => s.id === "s0")!.kind).toBe("bezier");
    expect(withSmoothSketchHandles(curved).points.find((p) => p.id === "b")!.handleOut).toEqual(b.handleOut);
  });

  it("curving next to a Smooth Curve also keeps the handle when the point stays in line (Antigravity round 3)", () => {
    const profile: SketchProfile = {
      points: [{ id: "a", x: -10, z: 30 }, { id: "b", x: 0, z: 0 }, { id: "c", x: 30, z: 0 }],
      segments: [{ id: "s0", kind: "smooth", startId: "a", endId: "b" }, { id: "s1", kind: "line", startId: "b", endId: "c" }],
    };
    const curved = curveSketchSegment(withSmoothSketchHandles(profile), "s1")!;
    expect(curved.segments.find((s) => s.id === "s0")!.kind).toBe("bezier");
    const b = curved.points.find((p) => p.id === "b")!;
    expect(withSmoothSketchHandles(curved).points.find((p) => p.id === "b")!.handleOut).toEqual(b.handleOut);
  });
});

describe("straightening a side shows in the kind of its points (Discussion #2625)", () => {
  it("a point left without handles is a corner again, a smooth point left with one handle is split", () => {
    const base = rectangle();
    base.points.forEach((p) => { p.mode = "smooth"; });
    const both = curveSketchSegment(curveSketchSegment(base, "s0")!, "s1")!;
    const one = straightenSketchSegment(both, "s0")!;
    expect(one.points.find((p) => p.id === "a")!.mode).toBe("corner");
    expect(one.points.find((p) => p.id === "b")!.mode).toBe("split");
    const none = straightenSketchSegment(one, "s1")!;
    expect(none.points.find((p) => p.id === "b")!.mode).toBe("corner");
    expect(none.points.find((p) => p.id === "c")!.mode).toBe("corner");
  });

  it("an open smooth curve straightened side by side ends as a polyline of corners, with no handle left over", () => {
    const points = [{ id: "a", x: 0, z: 0, mode: "smooth" as const }, { id: "b", x: 20, z: 10, mode: "smooth" as const }, { id: "c", x: 40, z: 0, mode: "smooth" as const }];
    const open: SketchProfile = { points, segments: [{ id: "s0", kind: "smooth", startId: "a", endId: "b" }, { id: "s1", kind: "smooth", startId: "b", endId: "c" }] };
    const laid = withSmoothSketchHandles(open, new Set(["a", "b", "c"]));
    const half = straightenSketchSegment(laid, "s0")!;
    // The other smooth side becomes a plain curve, so a later smooth curve does not lay its handles anew.
    expect(half.segments.find((s) => s.id === "s1")?.kind).toBe("bezier");
    const straight = straightenSketchSegment(half, "s1")!;
    for (const point of straight.points) {
      expect(point.mode).toBe("corner");
      expect(point.handleIn).toBeUndefined();
      expect(point.handleOut).toBeUndefined();
    }
  });
});
