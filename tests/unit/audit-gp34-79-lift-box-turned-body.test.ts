import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { liftHeightSnapFor, measuredHeightBox, originFrameForShapes } from "@/components/WorkplaneViewport";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { meshAabb } from "@/lib/editorMeshCore";
import { groundFootprintForFrame, liftGeometryForFrame, type SelectionFrame } from "@/lib/liftGeometry";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The box at the lift arrow says how high a selection stands over the workplane, and a height typed there moves it by the
 * difference. For a turned body that height was the one of a corner of the box round it, where nothing of the body is: a
 * post turned about two axes and typed to 0 hung 2.07 mm over the plate, a ball 5.73.
 */

const plate = horizontalPlacementWorkplane();
const body = (id: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "cylinder", color: "#d41721", x: 0, z: 0, elevation: 15, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...more,
} as WorkplaneShape);
const lift = (...shapes: WorkplaneShape[]) => liftGeometryForFrame(selectionFrameForShapes(shapes, shapes.map((shape) => shape.id), plate)!, plate);

/** An imported pyramid on a square of 20 mm, 20 mm high, its tip over the middle. */
const pyramid = (more: Partial<WorkplaneShape>) => {
  const [a, b, c, d, tip] = [[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10], [0, 20, 0]];
  const positions = [a, b, c, a, c, d, a, tip, b, b, tip, c, c, tip, d, d, tip, a].flat();
  return body("pyramid", { kind: "mesh", importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: 6 }, ...more } as Partial<WorkplaneShape>);
};

describe("the height at the lift arrow", () => {
  it.each([
    ["a post turned about two axes", body("post", { rotationX: 30, rotation: 45 })],
    ["a ball turned over", body("ball", { kind: "sphere", rotationX: 30, rotation: 45 })],
    ["a cone on its side, turned", body("cone", { kind: "cone", rotationX: 70, rotation: 20, rotationZ: 15 })],
    ["an imported pyramid, tip down", pyramid({ rotationX: 150, rotation: 10 })],
  ])("is where %s begins", (_what, shape) => {
    const real = meshAabb(shape);
    const shown = lift(shape);
    expect(shown.elevation).toBeCloseTo(real.minY, 4);
    expect(shown.high).toBeCloseTo(real.maxY, 4);
    // Typed to 0 it moves by the difference (commitDimensionEdit) and stands on the plate.
    const typed = { ...shape, elevation: shape.elevation! - shown.elevation };
    expect(meshAabb(typed).minY).toBeCloseTo(0, 4);
    expect(originFrameForShapes([typed], plate, 2).distanceHeight).toBeNull();
    // The arrow's foot stands at that height over the plate.
    expect(shown.pointAt(shown.elevation).y).toBeCloseTo(real.minY, 4);
  });

  it("is the lowest of several bodies", () => {
    const post = body("post", { rotationX: 30, rotation: 45 });
    const ball = body("ball", { kind: "sphere", x: 40, elevation: 17, rotationX: 30, rotation: 45 });
    expect(lift(post, ball).elevation).toBeCloseTo(Math.min(meshAabb(post).minY, meshAabb(ball).minY), 4);
  });

  it("throws the footprint of a turned body that floats less than its box reaches down", () => {
    const post = body("post", { rotationX: 30, rotation: 45, elevation: 5 });
    expect(meshAabb(post).minY).toBeGreaterThan(1);
    expect(groundFootprintForFrame(selectionFrameForShapes([post], ["post"], plate)!, plate)).not.toBeNull();
  });

  it("snaps the lifted body itself to others, while the height handle goes on resizing the box", () => {
    const post = body("post", { rotationX: 30, rotation: 45 });
    const ball = body("ball", { kind: "sphere", x: 40, elevation: 0, rotationX: 30, rotation: 45 });
    const lifted = liftHeightSnapFor([post, ball], ["post"], [post], measuredHeightBox)!;
    expect(lifted.moving.minY).toBeCloseTo(lift(post).elevation, 9);
    expect(lifted.targets[0].minY).toBeCloseTo(0, 4);
    const resized = liftHeightSnapFor([post, ball], ["post"], [post])!;
    expect(resized.moving.minY).toBeCloseTo(liftGeometryForFrame({ ...selectionFrameForShapes([post], ["post"], plate)! }, plate).low, 9);
  });

  it("stays as it was for upright bodies, turned boxes and frames that are no longer the body's", () => {
    const byBox = (frame: SelectionFrame) => liftGeometryForFrame({ ...frame }, plate);
    for (const shape of [body("up"), body("yaw", { rotation: 33 }), body("lying", { rotationX: 90 }), body("star", { kind: "star" }), body("box", { kind: "box", rotationX: 20, rotation: 35 })]) {
      const frame = selectionFrameForShapes([shape], [shape.id], plate)!;
      const [now, before] = [liftGeometryForFrame(frame, plate), byBox(frame)];
      expect(now.low).toBeCloseTo(before.low, 6);
      expect(now.high).toBeCloseTo(before.high, 6);
    }
    expect(new THREE.Vector3(0, 1, 0).dot(lift(body("up")).axis)).toBe(1);
  });
});
