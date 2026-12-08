import { describe, expect, it } from "vitest";
import { bezierClickPreviewPath, clickedHandles, displayedHandle, isDegenerateHandle, withBezierHandles, withBezierStartHandle } from "@/lib/sketchBezierHandles";
import { isSegmentCurved } from "@/lib/sketchSegmentCurve";
import type { SketchProfile } from "@/types/layerling";

const plain: SketchProfile = {
  points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 9, z: 0 }],
  segments: [],
  images: [],
};
const sideTo = (profile: SketchProfile, endId: string): SketchProfile => ({
  ...profile,
  segments: [{ id: "s", startId: "a", endId, kind: "bezier" }],
});

describe("Bezier handles on points that were there before (#635)", () => {
  it("does nothing for a plain click on the point a chain starts from", () => {
    expect(withBezierHandles(plain, "a", null, null)).toBeNull();
  });

  it("sets both handles of a start point that is dragged out, mirrored", () => {
    const next = withBezierHandles(plain, "a", { handleIn: { x: -3, z: 4 }, handleOut: { x: 3, z: -4 } }, null)!;
    expect(next.points[0]).toMatchObject({ handleIn: { x: -3, z: 4 }, handleOut: { x: 3, z: -4 }, mode: "smooth" });
  });

  it("curves the side that ends on an existing point, from a start point without handles", () => {
    const next = withBezierHandles(plain, "b", { handleIn: { x: 7, z: 2 }, handleOut: { x: 11, z: -2 } }, "a")!;
    expect(next.points[1].handleIn).toEqual({ x: 7, z: 2 });
    // The start pulls nothing when the end was dragged out, as in Tinkercad: its handle lies on the point.
    expect(next.points[0].handleOut).toEqual({ x: 0, z: 0 });
    expect(isSegmentCurved(sideTo(next, "b"), sideTo(next, "b").segments[0])).toBe(true);
  });

  it("curves it for a plain click on the end point as well, with the end's handle on the point (#636, as in Tinkercad)", () => {
    const next = withBezierHandles(plain, "b", null, "a")!;
    expect(next.points[1].handleIn).toEqual({ x: 9, z: 0 });
    expect(displayedHandle(sideTo(next, "b"), next.points[1], "in")).toEqual({ x: 6, z: 0 });
    // The start's handle lies on its point too, and is drawn a third of the way (round 19).
    expect(next.points[0].handleOut).toEqual({ x: 0, z: 0 });
    expect(displayedHandle(sideTo(next, "b"), next.points[0], "out")).toEqual({ x: 3, z: 0 });
    expect(isSegmentCurved(sideTo(next, "b"), sideTo(next, "b").segments[0])).toBe(true);
  });

  it("leaves the handles a point has already, and says so when nothing changes", () => {
    const curved: SketchProfile = { ...plain, points: [{ ...plain.points[0], handleOut: { x: 2, z: 2 } }, { ...plain.points[1], handleIn: { x: 8, z: 2 } }] };
    expect(withBezierHandles(curved, "b", null, "a")).toBeNull();
    const dragged = withBezierHandles(curved, "b", { handleIn: { x: 7, z: 5 }, handleOut: { x: 11, z: -5 } }, "a")!;
    expect(dragged.points[1].handleIn).toEqual({ x: 7, z: 5 });
    expect(dragged.points[1].handleOut).toEqual({ x: 11, z: -5 });
    expect(dragged.points[0].handleOut).toEqual({ x: 2, z: 2 });
  });

  it("keeps the other handle of an existing point when a drag sets the one that faces the new side", () => {
    const corner: SketchProfile = { ...plain, points: [plain.points[0], { ...plain.points[1], handleOut: { x: 12, z: 3 } }] };
    const next = withBezierHandles(corner, "b", { handleIn: { x: 7, z: 2 }, handleOut: { x: 11, z: -2 } }, "a")!;
    expect(next.points[1].handleOut).toEqual({ x: 12, z: 3 });
  });
});

describe("Bezier handles with no length of their own (#636)", () => {
  it("gives a clicked point a handle on the point itself, on the side that leads to it", () => {
    expect(clickedHandles({ x: 0, z: 0 }, { x: 9, z: 0 })).toEqual({ handleIn: { x: 9, z: 0 } });
    expect(clickedHandles(null, { x: 9, z: 0 })).toBeNull();
    expect(clickedHandles({ x: 9, z: 0 }, { x: 9, z: 0 })).toBeNull();
  });

  it("treats a handle on its own point as missing", () => {
    expect(isDegenerateHandle({ x: 1, z: 2 }, { x: 1, z: 2 })).toBe(true);
    expect(isDegenerateHandle({ x: 1, z: 2 }, undefined)).toBe(true);
    expect(isDegenerateHandle({ x: 1, z: 2 }, { x: 1, z: 3 })).toBe(false);
    const onPoint: SketchProfile = { ...plain, points: [{ ...plain.points[0], handleOut: { x: 0, z: 0 } }, plain.points[1]] };
    const next = withBezierHandles(onPoint, "b", null, "a")!;
    expect(next.points[0].handleOut).toEqual({ x: 0, z: 0 });
    expect(next.points[1].handleIn).toEqual({ x: 9, z: 0 });
  });

  it("fills the outgoing handle of the point a new side runs from, on the point itself, once", () => {
    const next = withBezierStartHandle(plain, "a");
    expect(next.points[0].handleOut).toEqual({ x: 0, z: 0 });
    expect(withBezierStartHandle(next, "a")).toBe(next);
    expect(withBezierStartHandle(plain, null)).toBe(plain);
  });

  it("draws a handle on its point a third of the way to its neighbour, and leaves a real one where it is", () => {
    const old: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0, handleIn: { x: 0, z: 0 }, handleOut: { x: 0, z: 0 } }, { id: "b", x: 9, z: 0, handleIn: { x: 0, z: 5 }, handleOut: { x: 9, z: 0 } }],
      segments: [{ id: "s", startId: "a", endId: "b", kind: "bezier" }],
      images: [],
    };
    expect(displayedHandle(old, old.points[0], "out")).toEqual({ x: 3, z: 0 });
    expect(displayedHandle(old, old.points[1], "in")).toEqual({ x: 0, z: 5 });
    expect(displayedHandle(old, old.points[0], "in")).toEqual({ x: 0, z: 0 });
  });
});

describe("Bezier as in Tinkercad (mail from Making Layers after 1.189.0)", () => {
  it("leaves the start handle on its point when the new point was dragged out, so the side has no kink at its start", () => {
    const next = withBezierStartHandle(plain, "a");
    expect(next.points[0].handleOut).toEqual({ x: 0, z: 0 });
    // Still a curve, and the handle is drawn a third of the way so it can be taken.
    const side = sideTo({ ...next, points: [next.points[0], { ...next.points[1], handleIn: { x: 0, z: -9 } }] }, "b");
    expect(isSegmentCurved(side, side.segments[0])).toBe(true);
    expect(displayedHandle(side, side.points[0], "out")).toEqual({ x: 3, z: 0 });
    expect(withBezierStartHandle(next, "a")).toBe(next);
  });

  it("keeps a real start handle when the new point is dragged out", () => {
    const real: SketchProfile = { ...plain, points: [{ ...plain.points[0], handleOut: { x: 2, z: 2 } }, plain.points[1]] };
    expect(withBezierStartHandle(real, "a")).toBe(real);
  });

  it("previews the next side bent when the last point has a handle, and straight when it has none", () => {
    expect(bezierClickPreviewPath({ x: 10, z: 0, handleOut: { x: 20, z: 10 } }, { x: 20, z: -10 })).toBe("M 10 0 C 20 10 20 -10 20 -10");
    expect(bezierClickPreviewPath({ x: 10, z: 0, handleOut: { x: 20, z: 10 } }, { x: 20, z: -10 }, { x: 25, z: -10 })).toBe("M 10 0 C 20 10 25 -10 20 -10");
    expect(bezierClickPreviewPath({ x: 10, z: 0 }, { x: 20, z: -10 })).toBeNull();
    expect(bezierClickPreviewPath({ x: 10, z: 0, handleOut: { x: 10, z: 0 } }, { x: 20, z: -10 })).toBeNull();
    expect(bezierClickPreviewPath({ x: 10, z: 0 }, { x: 20, z: -10 }, { x: 20, z: -10 })).toBeNull();
    expect(bezierClickPreviewPath({ x: 10, z: 0, handleOut: { x: 20, z: 10 } }, { x: 10, z: 0 })).toBeNull();
  });
});

describe("Split Bezier handles mode (#2530)", () => {
  it("marks a dragged existing start point as split while keeping symmetric handles", () => {
    const next = withBezierHandles(plain, "a", { handleIn: { x: -3, z: 4 }, handleOut: { x: 3, z: -4 } }, null, "split")!;
    expect(next.points[0]).toMatchObject({ handleIn: { x: -3, z: 4 }, handleOut: { x: 3, z: -4 }, mode: "split" });
  });

  it("marks a dragged existing end point as split without changing an existing start point's mode", () => {
    const startSmooth: SketchProfile = { ...plain, points: [{ ...plain.points[0], mode: "smooth", handleOut: { x: 2, z: 2 } }, plain.points[1]] };
    const next = withBezierHandles(startSmooth, "b", { handleIn: { x: 7, z: 2 }, handleOut: { x: 11, z: -2 } }, "a", "split")!;
    expect(next.points[1]).toMatchObject({ handleIn: { x: 7, z: 2 }, handleOut: { x: 11, z: -2 }, mode: "split" });
    expect(next.points[0].mode).toBe("smooth");
  });

  it("does not overwrite an existing point's mode when it already had handles", () => {
    const existingSmooth: SketchProfile = {
      ...plain,
      points: [plain.points[0], { ...plain.points[1], mode: "smooth", handleOut: { x: 12, z: 3 } }],
    };
    const next = withBezierHandles(existingSmooth, "b", { handleIn: { x: 7, z: 2 }, handleOut: { x: 11, z: -2 } }, "a", "split")!;
    expect(next.points[1].mode).toBe("smooth");
  });

  it("keeps a plain click on an existing end point as a corner even in split mode", () => {
    const next = withBezierHandles(plain, "b", null, "a", "split")!;
    expect(next.points[1].mode).toBeUndefined();
    expect(next.points[1].handleIn).toEqual({ x: 9, z: 0 });
  });
});
