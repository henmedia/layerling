import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { rotatedGeometryShapePatch } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import type { WorkplaneShape } from "@/lib/workplaneShapes";

/* The setting that keeps the rotation arrows with the plate: their frame is the box along the workplane's axes. */

const plate = horizontalPlacementWorkplane();
const box = (patch: Partial<WorkplaneShape> = {}) => ({ id: "box", name: "Box", kind: "box", color: "#c00", x: 5, z: -3, elevation: 0, size: 30, width: 30, depth: 10, height: 20, rotation: 0, rotationX: 30, rotationZ: 15, ...patch }) as WorkplaneShape;

const axes = (workplane: PlacementWorkplane, shape = box()) => {
  const frame = selectionFrameForShapes([shape], [shape.id], workplane, true)!;
  return { frame, x: frame.xAxis, y: frame.yAxis, z: frame.zAxis };
};

describe("rotation arrows that stay with the plate", () => {
  it("is off unless set, and is kept", () => {
    expect(DEFAULT_WORKPLANE_WORKSPACE.rotationArrowsOnPlate).toBe(false);
    expect(normalizeWorkspaceSettings({ rotationArrowsOnPlate: true }).rotationArrowsOnPlate).toBe(true);
  });

  it("turns about the plate's axes whatever way the body is tilted, round its box", () => {
    const { frame, x, y, z } = axes(plate);
    expect(x.toArray()).toEqual([1, 0, 0]);
    expect(y.toArray()).toEqual([0, 1, 0]);
    expect(z.toArray()).toEqual([0, 0, 1]);
    const world = worldBoxOfShapes([box()])!;
    expect(frame.width).toBeCloseTo(world.max.x - world.min.x, 3);
    expect(frame.height).toBeCloseTo(world.max.y - world.min.y, 3);
    // The size handles' frame stays the body's own.
    expect(selectionFrameForShapes([box()], ["box"], plate)!.yAxis.y).toBeLessThan(0.99);
  });

  it("follows a placed workplane", () => {
    const wall: PlacementWorkplane = { origin: { x: 0, y: 10, z: 0 }, normal: { x: 1, y: 0, z: 0 }, xAxis: { x: 0, y: 0, z: -1 }, zAxis: { x: 0, y: -1, z: 0 } };
    const { y, x } = axes(wall);
    expect(y.x).toBeCloseTo(1);
    expect(x.z).toBeCloseTo(-1);
  });

  it("keeps up up: a turn about the upright leaves every height of a tilted body as it was", () => {
    const delta = new THREE.Quaternion().setFromAxisAngle(axes(plate).y, THREE.MathUtils.degToRad(70));
    const before = worldBoxOfShapes([box()])!;
    const after = worldBoxOfShapes([box(rotatedGeometryShapePatch(box(), delta, null))])!;
    expect(after.max.y - after.min.y).toBeCloseTo(before.max.y - before.min.y, 3);
    expect(after.min.y).toBeCloseTo(before.min.y, 3);
  });
});
