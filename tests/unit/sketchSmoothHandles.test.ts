import { describe, expect, it } from "vitest";
import { sketchPrimitiveGeometry } from "@/lib/sketchPrimitives";
import { alignedSmoothHandles, canSplitSketchPoint, orderedSketchPaths, sketchWithPointMode, sketchWithSplitPoints, withSegmentHandles, withSmoothHandlesAfterRemoval, withSmoothSketchHandles } from "@/lib/sketchSmoothHandles";
import { sketchProfileWithoutPoint } from "@/lib/sketchPointRemoval";
import type { SketchProfile } from "@/types/layerling";

let counter = 0;
const makeId = (prefix: string) => `${prefix}-${(counter += 1)}`;

describe("smooth sketch handles", () => {
  it("leaves a circle and a line alone when a smooth curve is added elsewhere", () => {
    const circle = sketchPrimitiveGeometry("circle", { x: 0, z: 0 }, makeId);
    const line: SketchProfile = {
      points: [
        { id: "l1", x: 50, z: 0, mode: "corner" },
        { id: "l2", x: 50, z: 30, mode: "corner" },
      ],
      segments: [{ id: "ls", startId: "l1", endId: "l2", kind: "line" }],
    };
    const smooth: SketchProfile = {
      points: [
        { id: "s1", x: -50, z: 0, mode: "smooth" },
        { id: "s2", x: -40, z: 20, mode: "smooth" },
        { id: "s3", x: -30, z: 0, mode: "smooth" },
      ],
      segments: [
        { id: "ss1", startId: "s1", endId: "s2", kind: "smooth" },
        { id: "ss2", startId: "s2", endId: "s3", kind: "smooth" },
      ],
    };
    const before: SketchProfile = {
      points: [...circle.points, ...line.points, ...smooth.points],
      segments: [...circle.segments, ...line.segments, ...smooth.segments],
    };
    const after = withSmoothSketchHandles(before);
    for (const point of [...circle.points, ...line.points]) {
      const next = after.points.find((entry) => entry.id === point.id);
      expect(next).toEqual(point);
    }
    const middle = after.points.find((entry) => entry.id === "s2");
    expect(middle?.handleIn).toBeDefined();
    expect(middle?.handleOut).toBeDefined();
    expect(middle!.handleIn!.x + middle!.handleOut!.x).toBeCloseTo(middle!.x * 2);
    expect(Math.abs(middle!.handleOut!.x - middle!.x)).toBeGreaterThan(0);
  });

  it("still smooths the curve that was drawn", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 10 },
        { id: "c", x: 20, z: 0 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "smooth" },
        { id: "s2", startId: "b", endId: "c", kind: "smooth" },
      ],
    };
    const after = withSmoothSketchHandles(profile);
    expect(after.points.every((point) => point.mode === "smooth" && point.handleIn && point.handleOut)).toBe(true);
  });
});

describe("the point button 'smooth' (#171)", () => {
  const square = (): SketchProfile => {
    const points = [{ id: "a", x: 0, z: 0 }, { id: "b", x: 40, z: 0 }, { id: "c", x: 40, z: 40 }, { id: "d", x: 0, z: 40 }];
    return { points, segments: points.map((p, i) => ({ id: `s${i}`, kind: "line" as const, startId: p.id, endId: points[(i + 1) % 4].id })) };
  };

  it("gives the chosen point its handles even though its lines are not smooth curves yet", () => {
    const profile = square();
    const next = withSmoothSketchHandles(profile, new Set(["b"]));
    const b = next.points.find((point) => point.id === "b")!;
    expect(b.handleIn && b.handleOut).toBeTruthy();
    expect(b.mode).toBe("smooth");
    // The others keep what they had.
    expect(next.points.find((point) => point.id === "a")).toEqual(profile.points[0]);
  });

  it("gives the curved segments around it the handles they lack at their other ends", () => {
    const profile = square();
    profile.segments = profile.segments.map((segment) => ({ ...segment, kind: segment.startId === "b" || segment.endId === "b" ? "bezier" as const : "line" as const }));
    const next = withSegmentHandles(withSmoothSketchHandles(profile, new Set(["b"])), new Set(["s0", "s1"]));
    const byId = (id: string) => next.points.find((point) => point.id === id)!;
    // s0 runs a -> b and s1 b -> c: a needs its out handle, c its in handle.
    expect(byId("a").handleOut).toEqual({ x: 40 / 3, z: 0 });
    expect(byId("c").handleIn).toEqual({ x: 40, z: 40 - 40 / 3 });
    // A handle that is there is not replaced, and a line segment is left alone.
    expect(byId("b").handleOut).toBeDefined();
    expect(byId("d").handleIn).toBeUndefined();
  });
});

describe("a corner with two handles made smooth (#347)", () => {
  it("lines both handles up through the point, each keeping its length", () => {
    // A corner: the in handle up and to the left, the out handle straight to the right.
    const aligned = alignedSmoothHandles({ x: 0, z: 0, handleIn: { x: -3, z: 4 }, handleOut: { x: 10, z: 0 } });

    expect(aligned).not.toBeNull();
    const { handleIn, handleOut } = aligned!;
    expect(Math.hypot(handleIn.x, handleIn.z)).toBeCloseTo(5, 9);
    expect(Math.hypot(handleOut.x, handleOut.z)).toBeCloseTo(10, 9);
    // On one line through the point, on opposite sides.
    expect(handleIn.x * handleOut.z - handleIn.z * handleOut.x).toBeCloseTo(0, 9);
    expect(handleIn.x * handleOut.x + handleIn.z * handleOut.z).toBeLessThan(0);
    // Along the direction from the in handle to the out handle.
    const len = Math.hypot(13, -4);
    expect(handleOut.x / 10).toBeCloseTo(13 / len, 9);
    expect(handleOut.z / 10).toBeCloseTo(-4 / len, 9);
  });

  it("leaves a point without a usable direction to the editor's own smoothing", () => {
    expect(alignedSmoothHandles({ x: 0, z: 0, handleOut: { x: 1, z: 0 } })).toBeNull();
    expect(alignedSmoothHandles({ x: 1, z: 1, handleIn: { x: 1, z: 1 }, handleOut: { x: 2, z: 1 } })).toBeNull();
  });
});

describe("deleting a point of a smooth outline (forum, 621213)", () => {
  it("lays the handles of its two neighbours again and leaves every other point as it was", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const spots = [[0, 0], [20, -5], [40, 0], [45, 20], [20, 30], [-5, 20]];
    const drawn = withSmoothSketchHandles({
      points: ids.map((id, index) => ({ id, x: spots[index][0], z: spots[index][1], mode: "smooth" as const })),
      segments: ids.map((id, index) => ({ id: `s${index}`, startId: id, endId: ids[(index + 1) % ids.length], kind: "smooth" as const })),
    });
    // A handle dragged by hand, far from the point that goes.
    const dragged = { ...drawn, points: drawn.points.map((point) => point.id === "e" ? { ...point, handleIn: { x: 30, z: 40 }, handleOut: { x: 10, z: 20 } } : point) };
    const after = withSmoothHandlesAfterRemoval(dragged, sketchProfileWithoutPoint(dragged, "b"), "b");
    const of = (profile: SketchProfile, id: string) => profile.points.find((point) => point.id === id);
    for (const id of ["d", "e", "f"]) expect(of(after, id)).toEqual(of(dragged, id));
    expect(of(after, "a")?.handleOut).not.toEqual(of(dragged, "a")?.handleOut);
    expect(of(after, "c")?.handleIn).not.toEqual(of(dragged, "c")?.handleIn);
  });
});

describe("construction lines beside the outline", () => {
  const l = (): SketchProfile => {
    const spots = [[0, 0], [40, 0], [40, 20], [20, 20], [20, 40], [0, 40]];
    const points = spots.map(([x, z], index) => ({ id: `p${index}`, x, z }));
    return { points, segments: points.map((point, index) => ({ id: `s${index}`, kind: "line" as const, startId: point.id, endId: points[(index + 1) % points.length].id })) };
  };
  const helped = (): SketchProfile => {
    const base = l();
    return {
      points: [...base.points, { id: "c", x: 30, z: 30 }],
      segments: [...base.segments, { id: "cs", kind: "line", startId: "p3", endId: "c", construction: true }],
    };
  };
  const walked = (profile: SketchProfile) => orderedSketchPaths(profile).map((path) => ({ closed: path.closed, steps: path.steps.map((step) => step.segment.id).join(",") }));

  it("walks the outline closed with a construction line at one of its corners, and the line as a path of its own", () => {
    expect(walked(helped())).toEqual([{ closed: true, steps: "s0,s1,s2,s3,s4,s5" }, { closed: false, steps: "cs" }]);
    // Without a construction line nothing is walked differently.
    expect(walked(l())).toEqual([{ closed: true, steps: "s0,s1,s2,s3,s4,s5" }]);
  });

  it("still walks a closed loop of construction lines as closed", () => {
    const loop = l();
    loop.segments = loop.segments.map((segment) => ({ ...segment, construction: true }));
    expect(walked(loop)).toEqual([{ closed: true, steps: "s0,s1,s2,s3,s4,s5" }]);
  });

  it("makes a corner smooth along the outline and leaves the construction line straight", () => {
    const next = sketchWithPointMode(helped(), "p3", "smooth")!;
    const plain = sketchWithPointMode(l(), "p3", "smooth")!;
    expect(next.segments.find((segment) => segment.id === "cs")).toEqual({ id: "cs", kind: "line", startId: "p3", endId: "c", construction: true });
    expect(next.points.find((point) => point.id === "c")).toEqual({ id: "c", x: 30, z: 30 });
    // The corner gets the handles it gets without the construction line: along its two neighbours on the outline.
    expect(next.points.filter((point) => point.id !== "c")).toEqual(plain.points);
    expect(next.segments.filter((segment) => segment.id !== "cs")).toEqual(plain.segments);
    // And back to a corner.
    const corner = sketchWithPointMode(next, "p3", "corner")!;
    expect(corner.segments.filter((segment) => segment.startId === "p3" || segment.endId === "p3").every((segment) => segment.kind === "line")).toBe(true);
  });

  it("still smooths a curved path of construction lines, and its points still take a mode", () => {
    const path: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 20, z: 20 }, { id: "c", x: 40, z: 0 }],
      segments: [
        { id: "ab", kind: "smooth", startId: "a", endId: "b", construction: true },
        { id: "bc", kind: "smooth", startId: "b", endId: "c", construction: true },
      ],
    };
    const solid: SketchProfile = { ...path, segments: path.segments.map(({ construction: _c, ...segment }) => segment) };
    expect(withSmoothSketchHandles(path).points).toEqual(withSmoothSketchHandles(solid).points);
    const straight: SketchProfile = { ...path, segments: path.segments.map((segment) => ({ ...segment, kind: "line" as const })) };
    const smooth = sketchWithPointMode(straight, "b", "smooth")!;
    expect(smooth.segments.map((segment) => segment.kind)).toEqual(["bezier", "bezier"]);
    expect(smooth.segments.every((segment) => segment.construction)).toBe(true);
    expect(smooth.points.find((point) => point.id === "b")).toMatchObject({ mode: "smooth", handleIn: { x: 20 - 40 / 6, z: 20 }, handleOut: { x: 20 + 40 / 6, z: 20 } });
  });

  it("does not let a smooth construction curve lay the handles of an outline curve again", () => {
    // A smooth outline, and a smooth construction curve that starts at one of its points.
    const ids = ["a", "b", "c", "d"];
    const spots = [[0, 0], [30, 0], [30, 30], [0, 30]];
    const outline = withSmoothSketchHandles({
      points: ids.map((id, index) => ({ id, x: spots[index][0], z: spots[index][1] })),
      segments: ids.map((id, index) => ({ id: `s${index}`, startId: id, endId: ids[(index + 1) % 4], kind: "smooth" as const })),
    });
    const next = withSmoothSketchHandles({
      points: [...outline.points, { id: "e", x: 60, z: 10 }, { id: "f", x: 80, z: -10 }],
      segments: [
        ...outline.segments,
        { id: "be", startId: "b", endId: "e", kind: "smooth", construction: true },
        { id: "ef", startId: "e", endId: "f", kind: "smooth", construction: true },
      ],
    });
    expect(next.points.slice(0, 4)).toEqual(outline.points);
    expect(next.points.find((point) => point.id === "e")).toMatchObject({ mode: "smooth" });
    expect(next.points.find((point) => point.id === "e")?.handleOut).toBeDefined();
  });
});

describe("Multi-point split handles (#2530)", () => {
  it("splits all smooth points with handles in one step without moving any handle", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "smooth", handleIn: { x: -5, z: 0 }, handleOut: { x: 5, z: 0 } },
        { id: "b", x: 20, z: 10, mode: "smooth", handleIn: { x: 15, z: 10 }, handleOut: { x: 25, z: 10 } },
        { id: "c", x: 40, z: 0, mode: "smooth", handleIn: { x: 35, z: 0 }, handleOut: { x: 45, z: 0 } },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "smooth" },
        { id: "s2", startId: "b", endId: "c", kind: "bezier" },
      ],
    };
    const next = sketchWithSplitPoints(profile, ["a", "b"])!;
    expect(next.points[0]).toEqual({ ...profile.points[0], mode: "split" });
    expect(next.points[1]).toEqual({ ...profile.points[1], mode: "split" });
    expect(next.points[2]).toEqual(profile.points[2]);
    // Adjacent smooth segment becomes bezier so later edits do not re-smooth split handles.
    expect(next.segments.map((segment) => segment.kind)).toEqual(["bezier", "bezier"]);
    // Calling again on already-split points is a no-op.
    expect(sketchWithSplitPoints(next, ["a", "b"])).toBeNull();
  });

  it("skips sharp corners without handles and plain-clicked degenerate handles in a mixed selection", () => {
    const profile: SketchProfile = {
      points: [
        { id: "corner", x: 0, z: 0, mode: "corner" },
        { id: "clicked", x: 10, z: 0, mode: "corner", handleIn: { x: 10, z: 0 } },
        { id: "curved", x: 20, z: 10, mode: "smooth", handleIn: { x: 15, z: 10 }, handleOut: { x: 25, z: 10 } },
        { id: "outside", x: 30, z: 0, mode: "corner" },
      ],
      segments: [
        { id: "s1", startId: "corner", endId: "clicked", kind: "line" },
        { id: "s2", startId: "clicked", endId: "curved", kind: "bezier" },
        { id: "s3", startId: "curved", endId: "outside", kind: "line" },
      ],
    };
    expect(canSplitSketchPoint(profile.points[0])).toBe(false);
    expect(canSplitSketchPoint(profile.points[1])).toBe(false);
    expect(canSplitSketchPoint(profile.points[2])).toBe(true);

    const next = sketchWithSplitPoints(profile, ["corner", "clicked", "curved"])!;
    expect(next.points[0]).toEqual(profile.points[0]);
    expect(next.points[1]).toEqual(profile.points[1]);
    expect(next.points[2]).toEqual({ ...profile.points[2], mode: "split" });
    expect(next.points[3]).toEqual(profile.points[3]);
    expect(next.segments).toEqual(profile.segments);
    expect(sketchWithSplitPoints(profile, ["corner", "clicked"])).toBeNull();
  });

  it("respects locked points and leaves them untouched", () => {
    const profile: SketchProfile = {
      points: [
        { id: "locked", x: 0, z: 0, mode: "smooth", locked: true, handleIn: { x: -4, z: 0 }, handleOut: { x: 4, z: 0 } },
        { id: "free", x: 20, z: 0, mode: "smooth", handleIn: { x: 16, z: 0 }, handleOut: { x: 24, z: 0 } },
      ],
      segments: [{ id: "s1", startId: "locked", endId: "free", kind: "bezier" }],
    };
    expect(canSplitSketchPoint(profile.points[0])).toBe(false);
    expect(sketchWithSplitPoints(profile, ["locked"])).toBeNull();
    const next = sketchWithSplitPoints(profile, ["locked", "free"])!;
    expect(next.points[0]).toEqual(profile.points[0]);
    expect(next.points[1]).toEqual({ ...profile.points[1], mode: "split" });
  });
});
