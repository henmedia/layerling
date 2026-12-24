import { readFileSync } from "node:fs";
import path from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { cloneAsGroupChild, restoreGroupedChildren } from "@/lib/editorBooleans";
import { sketchOutlineBounds } from "@/lib/sketchKeyring";
import { sketchLoftPair } from "@/lib/sketchLoft";
import { sketchBodyStretch, stretchedSketchProfile } from "@/lib/sketchResize";
import { strokedSketchProfile } from "@/lib/sketchStroke";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { SketchProfile, SketchStroke, WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const path2 = (corners: number[][], closed: boolean): SketchProfile => ({
  points: corners.map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: corners.slice(closed ? 0 : 1).map((_, index) => ({ id: `s${index}`, kind: "line" as const, startId: `p${index}`, endId: `p${(index + 1) % corners.length}` })),
});
const box = [[0, 0], [10, 0], [10, 10], [0, 10]];
const stroke = (align: SketchStroke["align"], width = 5): SketchStroke => ({ width, align, join: "miter", cap: "square" } as SketchStroke);
/** How wide and deep a stroked sketch is built. */
function built(profile: SketchProfile) {
  const bounds = sketchOutlineBounds(strokedSketchProfile(runtime, profile)!)!;
  return { width: bounds.maxX - bounds.minX, depth: bounds.maxZ - bounds.minZ };
}
function resized(profile: SketchProfile, size: { width: number; depth: number }) {
  const frame = { ...built(profile), height: 4, x: 0, z: 0, elevation: 0 };
  const shape = { id: "b", kind: "mesh", x: 0, z: 0, height: 4, ...size, sketchProfile: profile, sketchOperation: "extrude", cadBrep: "exact", cadBrepFrame: frame } as unknown as WorkplaneShape;
  const stretch = sketchBodyStretch(shape)!;
  return built(stretchedSketchProfile(profile, stretch.x, stretch.z));
}

describe("a sketch built as a line, resized (gp34-69)", () => {
  it.each(["outside", "center", "inside", "shrink"] as const)("takes the size that was asked for, %s", (align) => {
    for (const size of [{ width: 40, depth: 30 }, { width: 22, depth: 60 }, { width: 14, depth: 14 }]) {
      const got = resized({ ...path2(box, true), stroke: stroke(align, 3) }, size);
      expect(got.width).toBeCloseTo(size.width, 3);
      expect(got.depth).toBeCloseTo(size.depth, 3);
    }
  });

  it("the layers of an icon pulled together stay in register: a widened area is stretched as before", () => {
    // Two parts of an icon; the layer below is the same area, 3 mm wider. Both pulled to twice their size.
    const icon: SketchProfile = { points: [...path2(box, true).points, ...path2(box, true).points.map((point) => ({ ...point, id: `q${point.id}`, x: point.x + 90 }))], segments: [...path2(box, true).segments, ...path2(box, true).segments.map((segment) => ({ ...segment, id: `q${segment.id}`, startId: `q${segment.startId}`, endId: `q${segment.endId}` }))] };
    const pulled = (profile: SketchProfile, frame: { width: number; depth: number }) => sketchBodyStretch({ id: "b", kind: "mesh", x: 0, z: 0, height: 4, width: frame.width * 2, depth: frame.depth * 2, sketchProfile: profile, sketchOperation: "extrude", cadBrep: "e", cadBrepFrame: { x: 0, z: 0, elevation: 0, height: 4, ...frame } } as unknown as WorkplaneShape)!;
    const below = { ...icon, stroke: stroke("grow", 3) };
    expect(pulled(icon, { width: 100, depth: 10 }).x).toBeCloseTo(2, 9);
    expect(pulled(below, built(below)).x).toBeCloseTo(2, 9);
    expect(pulled(below, built(below)).z).toBeCloseTo(2, 9);
  });

  it("a face tool's sketch, built set in, is measured as before, with a line too", () => {
    const shape = (patch: Partial<SketchProfile>) => ({ id: "b", kind: "mesh", x: 0, z: 0, width: 40, depth: 40, height: 4, sketchProfile: { ...path2(box, true), inset: 1, ...patch }, sketchOperation: "extrude", cadBrep: "e", cadBrepFrame: { x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 4 } }) as unknown as WorkplaneShape;
    expect(sketchBodyStretch(shape({ stroke: stroke("outside") }))!.x).toBeCloseTo(2, 9);
  });

  it("an open line too", () => {
    const got = resized({ ...path2([[0, 0], [20, 0], [20, 12]], false), stroke: stroke("center", 2) }, { width: 50, depth: 30 });
    expect(got.width).toBeCloseTo(50, 3);
    expect(got.depth).toBeCloseTo(30, 3);
  });

  it("asked for less than the line is wide, or along a line without length, it is stretched as before", () => {
    const small = sketchBodyStretch({ id: "b", kind: "mesh", x: 0, z: 0, width: 8, depth: 20, height: 4, sketchProfile: { ...path2(box, true), stroke: stroke("outside") }, sketchOperation: "extrude", cadBrep: "e", cadBrepFrame: { x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 4 } } as unknown as WorkplaneShape)!;
    expect(small.x).toBeCloseTo(0.4, 9);
    expect(small.z).toBeCloseTo(1, 9);
    const straight = resized({ ...path2([[0, 0], [20, 0]], false), stroke: stroke("center", 2) }, { width: 42, depth: 6 });
    expect(straight.width).toBeCloseTo(42, 3);
    expect(straight.depth).toBeCloseTo(2, 3);
  });
});

describe("a loft that is a hole, opened with Edit group (gp34-69)", () => {
  it("is built again from its sketches", () => {
    const sketch = (id: string, elevation: number) => canonicalizeShape({ id, name: id, kind: "mesh", color: "#888", x: 0, z: 0, elevation, size: 10, width: 10, depth: 10, height: 2, rotation: 0, sketchProfile: path2(box, true), sketchOperation: "extrude" } as WorkplaneShape);
    const loft = withHoleMode(canonicalizeShape({
      id: "loft", name: "Loft", kind: "mesh", color: "#888", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 30, rotation: 0,
      groupOperation: "loft", groupedBaseWidth: 10, groupedBaseDepth: 10, groupedBaseHeight: 30,
      groupedShapes: [sketch("a", 0), sketch("b", 28)].map((part) => cloneAsGroupChild(part, 0, 0, 0)),
    } as WorkplaneShape), true);
    const opened = restoreGroupedChildren(loft);
    expect(opened.map((part) => part.hole)).toEqual([true, true]);
    expect(sketchLoftPair(opened).ok).toBe(false);
    expect(sketchLoftPair(opened.map((part) => withHoleMode(part, false))).ok).toBe(true);
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("buildSketchLoftFromSelection(original.hole ? parts.map((part) => withHoleMode(part, false)) : parts)");
  });
});
