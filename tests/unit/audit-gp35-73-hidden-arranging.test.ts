import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { distributedShapesForSelection, distributionState } from "@/lib/alignDistribute";
import { alignedShapesForSelection, middleOnSideAlignmentState } from "@/lib/alignMiddleOnSide";
import { alignBounds, sizeAlignmentState, sizedShapesForSelection } from "@/lib/alignSize";
import { groupedShape } from "@/lib/editorBooleans";
import { madeToKeep } from "@/lib/manifoldHandle";
import { effectiveMirrorAnchorId, mirrorPivotCoordinate, mirroredShapesForSelection } from "@/lib/mirrorPivot";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#2563eb",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...extra,
  });
}

describe("Audit gp35-73: hidden top-level shapes are neither moved nor used as reference", () => {
  it("align ignores hidden top-level shapes as movers and as reference", () => {
    const a = makeBox("a", { x: 0 });
    const b = makeBox("b", { x: 30 });
    const hid = makeBox("hid", { x: 250, hidden: true });
    const res = alignedShapesForSelection([a, b, hid], ["a", "b", "hid"], [a, b, hid], null, "x", "max");
    expect(res.nextShapes[2].x).toBe(250);
    // Visible selection maxX is b's maxX = 40, so a moves to x = 30 (NOT 250!).
    expect(res.nextShapes[0].x).toBeCloseTo(30, 5);
    expect(res.nextShapes[1].x).toBeCloseTo(30, 5);
    const state = middleOnSideAlignmentState([a, b, hid], null, "x", "max");
    expect(state.aligned).toBe(false);
  });

  it("distribute ignores hidden top-level shapes as movers and as row/frame members", () => {
    const s1 = makeBox("s1", { x: -40 });
    const s2 = makeBox("s2", { x: 0 });
    const s3 = makeBox("s3", { x: 60 });
    const hid = makeBox("hid", { x: 10, hidden: true });
    const res = distributedShapesForSelection([s1, s2, s3, hid], [s1, s2, s3, hid], null, "x", null, null);
    expect(res.nextShapes[3].x).toBe(10);
    // s2 moves to midpoint between s1 (-40) and s3 (60) -> x = 10
    expect(res.nextShapes[1].x).toBeCloseTo(10, 5);
    const state = distributionState([res.nextShapes[0], res.nextShapes[1], res.nextShapes[2], hid], null, "x", null);
    expect(state.equal).toBe(true);
  });

  it("align by size ignores hidden top-level shapes", () => {
    const a = makeBox("a", { x: 0, width: 40 });
    const b = makeBox("b", { x: 50, width: 15 });
    const hid = makeBox("hid", { x: 100, width: 120, hidden: true });
    const res = sizedShapesForSelection([a, b, hid], ["a", "b", "hid"], [a, b, hid], null, "x", "center", null);
    expect(res.nextShapes[2].width).toBe(120);
    // Visible largest is a (width 40), not hid (width 120).
    expect(res.nextShapes[0].width).toBeCloseTo(40, 4);
    expect(res.nextShapes[1].width).toBeCloseTo(40, 4);
    const state = sizeAlignmentState([res.nextShapes[0], res.nextShapes[1], hid], null, "x", "center", null);
    expect(state.aligned).toBe(true);
  });

  it("mirror ignores hidden top-level shapes for movement, pivot, and locked anchor", () => {
    const a = makeBox("a", { x: 10 });
    const b = makeBox("b", { x: 30 });
    const hid = makeBox("hid", { x: 200, hidden: true, locked: true });
    expect(effectiveMirrorAnchorId([a, b, hid], null)).toBeNull();
    expect(mirrorPivotCoordinate([a, b, hid], "x", null)).toBeCloseTo(20, 5);
    const res = mirroredShapesForSelection([a, b, hid], ["a", "b", "hid"], [a, b, hid], "x", null);
    expect(res.nextShapes[2].x).toBe(200);
    expect(res.nextShapes[2].mirrorX).toBeFalsy();
    expect(res.nextShapes[0].x).toBeCloseTo(30, 5);
    expect(res.nextShapes[1].x).toBeCloseTo(10, 5);
  });

  it("still counts a hidden part INSIDE a visible group when aligning the group (guide rule)", () => {
    const vis = makeBox("vis", { x: 0, width: 20 });
    const innerHidden = makeBox("innerHidden", { x: 50, width: 20, hidden: true });
    const group = madeToKeep(() => groupedShape([vis, innerHidden]))!;
    const bounds = alignBounds(group, null);
    expect(bounds.maxX).toBeCloseTo(60, 2);
  });

  it("guards LayerlingEditor arranging helpers against hidden shapes", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const slice = (start: string, len: number) => {
      const at = editor.indexOf(start);
      expect(at).toBeGreaterThan(-1);
      return editor.slice(at, at + len);
    };
    expect(slice("function arrayFitBodyFor(", 600)).toContain("shape.hidden");
    expect(slice("function laidFlatShapes(", 600)).toContain("!shape.hidden");
    expect(slice("function effectiveAlignmentAnchorId(", 500)).toContain("!shape.hidden");
    expect(slice("const dropSelectedToWorkplane = useCallback(", 1200)).toContain("!shape.hidden");
    expect(slice("const centerSelectionOnWorkplane = useCallback(", 800)).toContain("!shape.hidden");
  });
});
