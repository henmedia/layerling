import { describe, expect, it } from "vitest";
import { bezierClickPreviewPath, withBezierHandles, withBezierStartHandle } from "@/lib/sketchBezierHandles";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

type Pt = { x: number; z: number };
const cubic = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt => {
  const u = 1 - t;
  const f = (k: "x" | "z") => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
  return { x: f("x"), z: f("z") };
};
const parsePath = (d: string) => {
  const n = d.replace(/[MC]/g, " ").trim().split(/\s+/).map(Number);
  return [0, 2, 4, 6].map((i) => ({ x: n[i], z: n[i + 1] }));
};

/** Plain clicks with the Bezier tool, as LayerlingEditor.addSketchPlanePoint does them. */
function clickNew(profile: SketchProfile, activeId: string | null, id: string, at: Pt): SketchProfile {
  const point: SketchPoint = { id, ...at, ...(activeId ? { handleIn: { ...at } } : {}), mode: "corner" };
  const next: SketchProfile = { ...profile, points: [...profile.points, point] };
  if (activeId) next.segments = [...next.segments, { id: `${activeId}-${id}`, startId: activeId, endId: id, kind: "bezier" }];
  return withBezierStartHandle(next, activeId);
}

describe("Bezier: closing on a dragged start, and plain clicks (round 19)", () => {
  it("previews the closing side exactly as the click draws it, without a third-way kink", () => {
    let p: SketchProfile = { points: [{ id: "a", x: 0, z: 0, handleIn: { x: -10, z: -10 }, handleOut: { x: 10, z: 10 }, mode: "smooth" }], segments: [], images: [] };
    p = clickNew(p, "a", "b", { x: 20, z: 0 });
    p = clickNew(p, "b", "c", { x: 20, z: 20 });
    const c = p.points.find((x) => x.id === "c")!;
    const a = p.points.find((x) => x.id === "a")!;
    expect(c.handleOut).toBeUndefined();
    const preview = bezierClickPreviewPath(c, a, a.handleIn);
    expect(preview).not.toBeNull();
    const closed = withBezierHandles(p, "a", null, "c")!;
    const c2 = closed.points.find((x) => x.id === "c")!;
    const a2 = closed.points.find((x) => x.id === "a")!;
    expect(c2.handleOut).toEqual({ x: 20, z: 20 });
    expect(a2.handleIn).toEqual({ x: -10, z: -10 });
    const drawn = [c2, c2.handleOut!, a2.handleIn!, a2];
    const shown = parsePath(preview!);
    for (const t of [0.25, 0.5, 0.75]) {
      const d = cubic(drawn[0], drawn[1], drawn[2], drawn[3], t);
      const s = cubic(shown[0], shown[1], shown[2], shown[3], t);
      expect(Math.hypot(d.x - s.x, d.z - s.z)).toBeLessThan(1e-9);
    }
  });

  it("keeps a side of two plain clicks straight when its end is moved, and a new side from its start straight", () => {
    let p: SketchProfile = { points: [{ id: "a", x: 0, z: 0, mode: "corner" }], segments: [], images: [] };
    p = clickNew(p, "a", "b", { x: 20, z: 0 });
    const a = p.points.find((x) => x.id === "a")!;
    expect(a.handleOut).toEqual({ x: 0, z: 0 });
    // Move b to (20, 20) with its handle, as dragging a point does.
    const moved = p.points.map((x) => (x.id === "b" ? { ...x, x: 20, z: 20, handleIn: { x: 20, z: 20 } } : x));
    const b = moved.find((x) => x.id === "b")!;
    const mid = cubic(a, a.handleOut!, b.handleIn!, b, 0.5);
    // Distance of the middle from the straight line a-b.
    const off = Math.abs(mid.x * b.z - mid.z * b.x) / Math.hypot(b.x, b.z);
    expect(off).toBeLessThan(1e-9);
    // A new side from a to d (0, 20) after Escape stays straight.
    expect(bezierClickPreviewPath(a, { x: 0, z: 20 })).toBeNull();
  });
});
