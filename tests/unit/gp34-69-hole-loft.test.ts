import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cloneAsGroupChild, restoreGroupedChildren } from "@/lib/editorBooleans";
import { sketchLoftParts } from "@/lib/sketchLoft";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

const square: SketchProfile = {
  points: [[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, kind: "line" as const, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
};

describe("a loft that is a hole, opened with Edit group (gp34-69)", () => {
  it("is built again from its sketches", () => {
    const sketch = (id: string, elevation: number) => canonicalizeShape({ id, name: id, kind: "mesh", color: "#888", x: 0, z: 0, elevation, size: 10, width: 10, depth: 10, height: 2, rotation: 0, sketchProfile: square, sketchOperation: "extrude" } as WorkplaneShape);
    const loft = withHoleMode(canonicalizeShape({
      id: "loft", name: "Loft", kind: "mesh", color: "#888", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 30, rotation: 0,
      groupOperation: "loft", groupedBaseWidth: 10, groupedBaseDepth: 10, groupedBaseHeight: 30,
      groupedShapes: [sketch("a", 0), sketch("b", 28)].map((part) => cloneAsGroupChild(part, 0, 0, 0)),
    } as WorkplaneShape), true);
    const opened = restoreGroupedChildren(loft);
    expect(opened.map((part) => part.hole)).toEqual([true, true]);
    expect(sketchLoftParts(opened).ok).toBe(false);
    expect(sketchLoftParts(opened.map((part) => withHoleMode(part, false))).ok).toBe(true);
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("buildSketchLoftFromSelection(original.hole ? parts.map((part) => withHoleMode(part, false)) : parts, { smooth: original.sketchLoftSmooth })");
  });
});
