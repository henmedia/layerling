import { describe, expect, it } from "vitest";
import { cadSketchRegions, silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { outlineWithin } from "@/lib/sketchContainment";
import type { SketchProfile } from "@/types/layerling";

const ring = (id: string, corners: number[][]): SketchProfile => ({
  points: corners.map(([x, z], index) => ({ id: `${id}${index}`, x, z })),
  segments: corners.map((_, index) => ({ id: `${id}s${index}`, startId: `${id}${index}`, endId: `${id}${(index + 1) % corners.length}`, kind: "line" })),
});
const both = (...rings: SketchProfile[]): SketchProfile => ({ points: rings.flatMap((r) => r.points), segments: rings.flatMap((r) => r.segments) });
const holes = (profile: SketchProfile) => cadSketchRegions(profile).map((region) => region.holes.length);
const U = ring("u", [[0, 0], [30, 0], [30, 30], [20, 30], [20, 10], [10, 10], [10, 30], [0, 30]]);

describe("gp34-70: an outline laid across the opening of another", () => {
  it("is a body of its own, not a hole", () => {
    const bar = ring("b", [[5, 15], [25, 15], [25, 20], [5, 20]]);
    expect(holes(both(U, bar))).toEqual([0, 0]);
    // The silhouette leaves it out as before: that body was sound, and saved sketches are built from it.
    expect(silhouetteSketchProfile(both(U, bar)).segments).toHaveLength(8);
  });

  it("is a hole as before where it stays in, touches, or is crossed by a hair only", () => {
    expect(holes(both(U, ring("b", [[5, 2], [25, 2], [25, 8], [5, 8]])))).toEqual([1]);
    // A side along the bottom of the opening.
    expect(holes(both(U, ring("b", [[5, 5], [25, 5], [25, 10], [5, 10]])))).toEqual([1]);
    const slit = ring("q", [[0, 0], [30, 0], [30, 30], [15.001, 30], [15, 9.99], [14.999, 30], [0, 30]]);
    expect(holes(both(slit, ring("h", [[10, 5], [20, 5], [20, 10], [10, 10]])))).toEqual([1]);
  });

  it("does not take the straight steps of a curve for a way out", () => {
    const circle = (radius: number, steps: number, turn: number) => Array.from({ length: steps }, (_, index) => {
      const angle = ((index + turn) / steps) * Math.PI * 2;
      return { x: radius * Math.cos(angle), z: radius * Math.sin(angle) };
    });
    // A ring sector whose inner arc is followed closely by a hole.
    const sector = (inner: number, outer: number, steps: number, margin: number) => {
      const at = (radius: number, amount: number) => ({ x: radius * Math.cos(margin + amount * (Math.PI - 2 * margin)), z: radius * Math.sin(margin + amount * (Math.PI - 2 * margin)) });
      return [...Array.from({ length: steps + 1 }, (_, i) => at(outer, i / steps)), ...Array.from({ length: steps + 1 }, (_, i) => at(inner, 1 - i / steps))];
    };
    expect(outlineWithin(sector(103, 110, 32, 0.1), sector(100, 120, 32, 0))).toBe(true);
    expect(outlineWithin(circle(99, 64, 0.5), circle(100, 64, 0))).toBe(true);
  });
});
