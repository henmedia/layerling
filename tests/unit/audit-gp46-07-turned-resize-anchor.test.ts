import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  patchWithResizeAnchor,
  resizeAnchorPointForFrame,
  resizeSignsForHandle,
  selectionWorldYBounds,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { groupedShape } from "@/lib/editorBooleans";
import { canonicalizeShape, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 10,
    z: -5,
    elevation: 20,
    width: 30,
    depth: 20,
    height: 15,
    size: 30,
    rotation: 0,
    ...extra,
  });
}

describe("Audit gp46-07: patchWithResizeAnchor preserves anchored face on turned bodies and groups", () => {
  it("keeps the opposite face anchored in 3D when typing width or depth on a tilted box or group", () => {
    const tilted = box("tilted-1", { rotationX: 35, rotation: 40, rotationZ: 55, mirrorX: true });
    const gRaw = groupedShape([box("c1", { x: 0 }), box("c2", { x: 25, elevation: 5 })])!;
    const tiltedGroup = canonicalizeShape({
      ...gRaw,
      elevation: 20,
      rotationX: 25,
      rotation: 30,
      rotationZ: 75,
      mirrorZ: true,
    });

    for (const shape of [tilted, tiltedGroup]) {
      for (const hk of ["left", "right", "near", "far"] as const) {
        const signs = resizeSignsForHandle(hk);
        const axis = signs.x ? "width" : "depth";
        const frameBefore = selectionFrameForShapes([shape], [shape.id])!;
        const anchorBefore = resizeAnchorPointForFrame(frameBefore, signs);
        const nextVal = axis === "width" ? shapeWidth(shape) + 25 : (shape.depth ?? shape.size) + 25;
        const patch = patchWithResizeAnchor(
          shape,
          axis === "width" ? { width: nextVal } : { depth: nextVal },
          axis,
          { shapeId: shape.id, handleKey: hk, signs, pressedY: null },
        );
        const after = canonicalizeShape({ ...shape, ...patch });
        const frameAfter = selectionFrameForShapes([after], [after.id])!;
        const anchorAfter = resizeAnchorPointForFrame(frameAfter, signs);
        const draggedAxis = signs.x ? frameBefore.xAxis : frameBefore.zAxis;
        expect(Math.abs(anchorAfter.clone().sub(anchorBefore).dot(draggedAxis))).toBeLessThan(0.002);
        // Must also stay on its own base plane (no world-Y-only jump off a sloped workplane).
        const baseOffset = frameAfter.center.clone().sub(frameBefore.center).dot(frameBefore.yAxis);
        expect(Math.abs(baseOffset)).toBeLessThan(0.002);
      }
    }
  });

  it("keeps a round body that lies on the plate or on a level workplane on it as its diameter grows", () => {
    for (const rest of [0, 12]) {
      for (const hk of ["left", "right", "near", "far"] as const) {
        const lying = canonicalizeShape({ id: "lying", kind: "cylinder", name: "c", x: 0, z: 0, elevation: rest - 5, width: 20, depth: 20, size: 20, height: 30, rotation: 0, rotationX: 90, rotationZ: 0, color: "#888" } as never);
        const bottom = (body: typeof lying) => selectionWorldYBounds(selectionFrameForShapes([body], [body.id])!).min;
        expect(bottom(lying)).toBeCloseTo(rest, 3);
        const signs = resizeSignsForHandle(hk);
        const patch = patchWithResizeAnchor(lying, { width: 40, depth: 40, size: 40 }, signs.x ? "width" : "depth", { shapeId: "lying", handleKey: hk, signs, pressedY: null }, [0, rest]);
        expect(bottom(canonicalizeShape({ ...lying, ...patch }))).toBeCloseTo(rest, 3);
      }
    }
  });

  it("still preserves world bottom when no handle anchor is active or when the body is upright", () => {
    const tilted = box("tilted-no-anchor", { rotationX: 45, rotationZ: 30 });
    const minYBefore = selectionWorldYBounds(selectionFrameForShapes([tilted], [tilted.id])!).min;
    const noAnchorPatch = patchWithResizeAnchor(tilted, { width: 55 }, "width", null);
    const afterNoAnchor = canonicalizeShape({ ...tilted, ...noAnchorPatch });
    expect(selectionWorldYBounds(selectionFrameForShapes([afterNoAnchor], [afterNoAnchor.id])!).min).toBeCloseTo(minYBefore, 3);

    const upright = box("upright", { rotation: 35, elevation: 0 });
    const upSigns = resizeSignsForHandle("right");
    const upBefore = selectionFrameForShapes([upright], [upright.id])!;
    const upAnchor = resizeAnchorPointForFrame(upBefore, upSigns);
    const upAfter = canonicalizeShape({
      ...upright,
      ...patchWithResizeAnchor(upright, { width: 50 }, "width", { shapeId: upright.id, handleKey: "right", signs: upSigns, pressedY: null }),
    });
    const upFrameAfter = selectionFrameForShapes([upAfter], [upAfter.id])!;
    expect(selectionWorldYBounds(upFrameAfter).min).toBeCloseTo(0, 4);
    expect(Math.abs(resizeAnchorPointForFrame(upFrameAfter, upSigns).clone().sub(upAnchor).dot(upBefore.xAxis))).toBeLessThan(0.002);
  });
});
