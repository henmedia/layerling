import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { iconTagCopies } from "@/lib/editorTextTags";
import { switchedSketchBodyPlace } from "@/lib/editorSketchCad";
import { quaternionForShape } from "@/lib/geometryRotation";
import { movedWithEditedOutline, placedLikeExisting, placeKeepingSketchBase } from "@/lib/sketchPlacement";
import { shapeBedFootprint } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

/* Antigravity round 27, part C: the pure parts of #9 and #17. */

function body(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "sketch-extrusion-1",
    name: "Sketch extrusion",
    kind: "mesh",
    color: "#d41721",
    x: 3,
    z: -2,
    elevation: 0,
    size: 12,
    width: 12,
    depth: 8,
    height: 10,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 12,
      baseDepth: 8,
      baseHeight: 10,
      triangleCount: 1,
      sourceFormat: "json",
    },
    ...overrides,
  };
}

/** The middle of a body's base: its middle less half its height along its own up axis. */
function baseOf(shape: Pick<WorkplaneShape, "x" | "z" | "elevation" | "height" | "rotation" | "rotationX" | "rotationZ">) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape as WorkplaneShape));
  return new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).addScaledVector(up, -shape.height / 2);
}

describe("#9 icon tag copies on the tag's own plate", () => {
  it("are laid round the middle they are given", () => {
    const tag = body({ x: 220, z: 0 });
    const copies = iconTagCopies(tag, 4, { width: 200, depth: 200 }, { x: 220, z: 0 });
    expect(copies).toHaveLength(4);
    const boxes = copies.map((copy) => shapeBedFootprint(copy));
    const middleX = (Math.min(...boxes.map((box) => box.minX)) + Math.max(...boxes.map((box) => box.maxX))) / 2;
    const middleZ = (Math.min(...boxes.map((box) => box.minZ)) + Math.max(...boxes.map((box) => box.maxZ))) / 2;
    expect(middleX).toBeCloseTo(220, 3);
    expect(middleZ).toBeCloseTo(0, 3);
  });

  it("stay round the first plate's middle without one, as before", () => {
    const tag = body({ x: 30, z: 10 });
    const without = iconTagCopies(tag, 3, { width: 200, depth: 200 });
    const atOrigin = iconTagCopies(tag, 3, { width: 200, depth: 200 }, { x: 0, z: 0 });
    expect(without.map((copy) => [copy.x, copy.z])).toEqual(atOrigin.map((copy) => [copy.x, copy.z]));
    const boxes = without.map((copy) => shapeBedFootprint(copy));
    expect((Math.min(...boxes.map((box) => box.minX)) + Math.max(...boxes.map((box) => box.maxX))) / 2).toBeCloseTo(0, 3);
  });
});

describe("#17 a sketch body rebuilt at another height keeps its base", () => {
  it("on a tilted body: the base stays where it was", () => {
    const existing = body({ x: 20, z: 5, elevation: 7, rotationX: 90 });
    const rebuilt = placedLikeExisting(body({ x: 0, z: 0, height: 4 }), existing);
    const before = baseOf(existing);
    const after = baseOf(rebuilt);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
    expect(after.z).toBeCloseTo(before.z, 9);
    expect(rebuilt.rotationX).toBe(90);
  });

  it("on an upright body or one only turned about the vertical: x, z and elevation as they were", () => {
    for (const rotation of [0, 37]) {
      const existing = body({ x: 20, z: 5, elevation: 7, rotation });
      const rebuilt = placedLikeExisting(body({ height: 4 }), existing);
      expect([rebuilt.x, rebuilt.z, rebuilt.elevation]).toEqual([20, 5, 7]);
    }
  });

  it("at the same height or for a revolve: nothing moves", () => {
    const existing = body({ x: 20, z: 5, elevation: 7, rotationX: 90 });
    expect(placeKeepingSketchBase(existing, existing.height)).toEqual({ x: 20, z: 5, elevation: 7 });
    const revolve = body({ x: 20, z: 5, elevation: 7, rotationX: 90, sketchOperation: "revolve" });
    const rebuilt = placedLikeExisting(body({ height: 4, sketchOperation: "revolve" }), revolve);
    expect([rebuilt.x, rebuilt.z, rebuilt.elevation]).toEqual([20, 5, 7]);
  });

  it("moves an edited outline on from where the rebuilt body stands", () => {
    const existing = body({ x: 20, z: 5, elevation: 7, rotationX: 90 });
    const placed = placedLikeExisting(body({ height: 4 }), existing);
    const moved = movedWithEditedOutline(placed, existing, { x: 0, z: 0 }, { x: 2, z: 0 }, { x: [1, 0, 0], z: [0, 1, 0] });
    expect(moved.x).toBeCloseTo(placed.x + 2, 9);
    expect(moved.z).toBeCloseTo(placed.z, 9);
    expect(moved.elevation).toBeCloseTo(placed.elevation ?? 0, 9);
  });
});

describe("#17 a sketch body made again as another operation", () => {
  it("keeps its tilt and base between an extrusion and a sweep", () => {
    const existing = body({ x: 20, z: 5, elevation: 7, rotation: 15, rotationX: 90, rotationZ: 10, sketchOperation: "extrude" });
    const place = switchedSketchBodyPlace(existing, "sweep", 10);
    expect(place).toMatchObject({ x: 20, z: 5, elevation: 7, rotation: 15, rotationX: 90, rotationZ: 10 });
    const lower = switchedSketchBodyPlace(existing, "extrude", 4);
    const after = baseOf({ ...existing, ...lower, height: 4 });
    const before = baseOf(existing);
    expect(after.distanceTo(before)).toBeLessThan(1e-9);
  });

  it("keeps a tilted body on its workplane to and from a revolve: same turn, same foot", () => {
    const existing = body({ x: 20, z: 5, elevation: 7, rotation: 15, rotationX: 90, rotationZ: 10, sketchOperation: "extrude" });
    const revolvedPlace = switchedSketchBodyPlace(existing, "revolve", 30);
    expect(revolvedPlace).toMatchObject({ rotation: 15, rotationX: 90, rotationZ: 10 });
    const revolved = body({ ...revolvedPlace, height: 30, sketchOperation: "revolve" });
    // The sketch's workplane is the body's foot (Edit sketch opens an extrusion and a revolve there alike): its middle,
    // its normal (the body's up) and its X stay.
    expect(baseOf(revolved).distanceTo(baseOf(existing))).toBeLessThan(1e-9);
    const turn = (shape: WorkplaneShape) => quaternionForShape(shape);
    expect(Math.abs(turn(revolved).dot(turn(existing)))).toBeCloseTo(1, 12);
    // And back: the extrusion stands as it did.
    const back = switchedSketchBodyPlace(revolved, "extrude", 10);
    expect(back.x).toBeCloseTo(20, 9);
    expect(back.z).toBeCloseTo(5, 9);
    expect(back.elevation).toBeCloseTo(7, 9);
    expect(back).toMatchObject({ rotation: 15, rotationX: 90, rotationZ: 10 });
  });

  it("leaves an upright body standing as before, also to and from a revolve", () => {
    const existing = body({ x: 20, z: 5, elevation: 7, rotation: 15, sketchOperation: "extrude" });
    expect(switchedSketchBodyPlace(existing, "revolve", 30)).toEqual({ x: 20, z: 5, elevation: 7, rotation: 15, rotationX: 0, rotationZ: 0 });
    const revolved = body({ x: 20, z: 5, elevation: 7, rotation: 15, height: 30, sketchOperation: "revolve" });
    expect(switchedSketchBodyPlace(revolved, "extrude", 10)).toEqual({ x: 20, z: 5, elevation: 7, rotation: 15, rotationX: 0, rotationZ: 0 });
  });
});
