import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { liftHeightSnapFor, moveSnapTargets, shapeFrameSnap, shapeSnapBox, unionSnapBox } from "@/components/WorkplaneViewport";
import { projectShapeExtent, quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { heightResizeLandedFaceY, resizeSelectionFromHandle, resizeShapeAlongFrameNormal, resizeSignsForHandle, selectionWorldYBounds, type TransformDragState } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { boundsForShapes, meshAabb } from "@/lib/editorMeshCore";
import { boxEdgeTargets, objectSnapOffset, shiftSnapBox } from "@/lib/objectSnap";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { faceWorkplaneCenteringShift, workplaneCenteringOffset, workplaneFootprintBounds } from "@/lib/workplaneCentering";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** A body of 20 x 20 x 20 mm at the middle of the plate unless told otherwise. */
const body = (id: string, over: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "cylinder", x: 0, z: 0, elevation: 0, width: 20, depth: 20, size: 20, height: 20, rotation: 0, color: "#cc0000", ...over,
} as WorkplaneShape);
const plate = horizontalPlacementWorkplane();

/** Where a body dragged by `dx`, `dz` comes to rest, as the drag works it out. */
function dragged(scene: WorkplaneShape[], id: string, dx: number, dz: number, threshold = 1) {
  const moving = unionSnapBox(scene.filter((shape) => shape.id === id).map((shape) => shapeSnapBox(shape)))!;
  const targets = moveSnapTargets(scene, new Set([id]), [], plate, DEFAULT_WORKPLANE_WORKSPACE);
  const pull = objectSnapOffset(shiftSnapBox(moving, dx, dz), targets, threshold);
  const shape = scene.find((entry) => entry.id === id)!;
  return { shape: { ...shape, x: shape.x + dx + (pull.dx ?? 0), z: shape.z + dz + (pull.dz ?? 0) }, pull };
}

describe("a turned body snaps where it really ends", () => {
  const wall = body("wall", { kind: "box", x: 60, z: 40 });

  it("lays a turned post against its neighbour, dragged or stood still, without a gap", () => {
    for (const turn of [{ rotation: 45 }, { rotation: 30 }, { rotationX: 90, rotation: 20 }, { kind: "sphere", rotation: 45, rotationX: 30 }] as Partial<WorkplaneShape>[]) {
      const post = body("post", { ...turn, z: 40 });
      const reach = meshAabb(post);
      // Half a millimetre before the box at x = 50 on.
      const { shape, pull } = dragged([post, wall], "post", 50 - reach.maxX - 0.5, 0);
      expect(pull.dx).not.toBeNull();
      expect(Math.abs(meshAabb(shape).maxX - 50)).toBeLessThan(0.01);
      expect(pull.guides.some((guide) => guide.axis === "x" && guide.face)).toBe(true);
      // The other way round: the box comes from the right.
      const back = dragged([post, wall], "wall", reach.maxX - 50 + 0.5, 0);
      expect(Math.abs(meshAabb(back.shape).minX - reach.maxX)).toBeLessThan(0.01);
    }
  });

  it("no longer stops where only the corner of the post's box was", () => {
    const post = body("post", { rotation: 45, z: 40 });
    const { pull } = dragged([post, wall], "post", 50 - 10 * Math.SQRT2 - 0.3, 3.3);
    expect(pull.dx).toBeNull();
  });

  it("gives a side handle the same line to stop at", () => {
    const post = body("post", { rotation: 45, x: 30 });
    const sides = boxEdgeTargets(moveSnapTargets([post, wall], new Set(["wall"]), [], plate, DEFAULT_WORKPLANE_WORKSPACE), "x");
    expect(sides.filter((side) => !side.middle).map((side) => side.value)).toEqual([expect.closeTo(20, 2), expect.closeTo(40, 2)]);
  });

  it("keeps the axis of a turned star, slice and wedge as the line of its middle", () => {
    for (const over of [{ kind: "star", rotation: 20 }, { cylinderAngle: 90 }, { kind: "roof", rotation: 30, rotationX: 40 }, { kind: "polygon", sides: 3, rotation: 40 }] as Partial<WorkplaneShape>[]) {
      const shape = body("odd", { ...over, x: 7, z: -3 });
      const { min, max } = projectShapeExtent(shape, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3());
      const box = shapeSnapBox(shape);
      expect(box.midX ?? (box.minX + box.maxX) / 2).toBeCloseTo((min.x + max.x) / 2, 2);
      expect(box.midZ ?? (box.minZ + box.maxZ) / 2).toBeCloseTo((min.z + max.z) / 2, 2);
      // Dragged near the middle of the plate it lies there with its axis.
      const { shape: laid } = dragged([shape], "odd", -7.2, 3.1, 0.4);
      expect(laid.x).toBeCloseTo(shape.x - (min.x + max.x) / 2, 2);
      expect(laid.z).toBeCloseTo(shape.z - (min.z + max.z) / 2, 2);
    }
  });

  it("leaves bodies that stand straight and turned boxes as they were", () => {
    for (const over of [{}, { rotation: 90 }, { kind: "box", rotation: 33 }, { kind: "box", rotation: 20, rotationX: 35 }, { kind: "gear" }, { kind: "torus" }, { kind: "cone", rotationZ: 90 }] as Partial<WorkplaneShape>[]) {
      const shape = body("same", { ...over, x: 4 });
      const { min, max } = projectShapeExtent(shape, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3());
      const box = shapeSnapBox(shape);
      [[box.minX, min.x], [box.maxX, max.x], [box.minZ, min.z], [box.maxZ, max.z]].forEach(([now, before]) => expect(now).toBeCloseTo(before, 9));
      expect(box.midX).toBeUndefined();
    }
  });

  it("goes by the box of a turned text whose font is not there yet, instead of failing the drag", () => {
    const text = body("text", { kind: "text", text: "Hi", rotation: 30 });
    const { min } = projectShapeExtent(text, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3());
    expect(shapeSnapBox(text).minX).toBeCloseTo(min.x, 9);
  });

  it("measures a second body dragged along a shape's own axes by itself too", () => {
    const lead = body("lead", { kind: "box", rotation: 30 });
    const post = body("post", { x: 40, rotation: 75 });
    const along: PlacementWorkplane = { ...plate, xAxis: { x: Math.cos(Math.PI / 6), y: 0, z: -Math.sin(Math.PI / 6) }, zAxis: { x: Math.sin(Math.PI / 6), y: 0, z: Math.cos(Math.PI / 6) } };
    const snap = shapeFrameSnap(along, lead, [lead, post], new Set(["lead", "post"]), [{ x: 90, y: 0, z: 0 }])!;
    // The post's middle lies 40 cos 30 along the lead's own width, and the post reaches 10 mm on.
    expect(snap.moving.maxX).toBeCloseTo(40 * Math.cos(Math.PI / 6) + 10, 2);
  });
});

describe("centring on a face", () => {
  /** A workplane that lies like the plate but counts as a face, and one that stands. */
  const faces: PlacementWorkplane[] = [
    { ...plate, origin: { x: 12, y: 5, z: -8 } },
    { ...plate, origin: { x: 12, y: 5, z: -8 }, normal: { x: 0, y: 0, z: 1 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: -1, z: 0 } },
  ];
  const middleOn = (shapes: WorkplaneShape[], face: PlacementWorkplane) => {
    const bounds = workplaneFootprintBounds(shapes, face);
    return [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];
  };
  const wedge = body("wedge", { kind: "roof", rotation: 30, rotationX: 40, x: 3 });
  const post = body("post", { rotation: 45, x: 30, z: 6 });

  it("puts the bodies themselves in the middle, as centring on the plate does", () => {
    const shift = faceWorkplaneCenteringShift(workplaneFootprintBounds([wedge, post], faces[0]), faces[0].xAxis, faces[0].zAxis)!;
    const onPlate = workplaneCenteringOffset(boundsForShapes([wedge, post]), { x: 12, z: -8 })!;
    expect(shift.x).toBeCloseTo(onPlate.x, 6);
    expect(shift.z).toBeCloseTo(onPlate.z, 6);
    expect(shift.y).toBeCloseTo(0, 9);
  });

  it("counts a bundle's hole that sticks out, as the plate does, and centres a text whose font is not there yet by its box", () => {
    const bundle = { ...body("bundle", { kind: "group" as WorkplaneShape["kind"], width: 40 }), groupOperation: "bundle", groupedShapes: [body("solid", { kind: "box", x: -10 }), body("hole", { kind: "box", x: 10, hole: true })] } as WorkplaneShape;
    const shift = faceWorkplaneCenteringShift(workplaneFootprintBounds([bundle], faces[0]), faces[0].xAxis, faces[0].zAxis)!;
    const onPlate = workplaneCenteringOffset(boundsForShapes([bundle]), { x: 12, z: -8 })!;
    expect([shift.x, shift.z]).toEqual([expect.closeTo(onPlate.x, 6), expect.closeTo(onPlate.z, 6)]);
    const text = body("text", { kind: "text", text: "Hi", rotation: 30, x: 5, z: 3 });
    expect(middleOn([text], faces[0])).toEqual([expect.closeTo(5 - 12, 6), expect.closeTo(3 + 8, 6)]);
  });

  it("does so on a face that stands, and for a turned group", () => {
    const group = canonicalizeShape({ ...body("group", { kind: "group" as WorkplaneShape["kind"], rotation: 25, rotationX: 15 }), groupedShapes: [body("a", { kind: "roof" }), body("b", { x: 15, height: 8 })], width: 35, depth: 20, height: 20 } as WorkplaneShape);
    for (const shapes of [[wedge], [post, wedge], [group]]) {
      const face = faces[1];
      const shift = faceWorkplaneCenteringShift(workplaneFootprintBounds(shapes, face), face.xAxis, face.zAxis)!;
      const laid = shapes.map((shape) => ({ ...shape, x: shape.x + shift.x, z: shape.z + shift.z, elevation: (shape.elevation ?? 0) + shift.y }));
      const box = boundsForShapes(laid);
      expect((box.minX + box.maxX) / 2).toBeCloseTo(12, 6);
      expect((box.minY + box.maxY) / 2).toBeCloseTo(5, 6);
      expect(middleOn(laid, face)).toEqual([expect.closeTo(0, 6), expect.closeTo(0, 6)]);
    }
  });
});

describe("the frame round several bodies", () => {
  const post = body("post", { rotation: 45 });
  const box = body("box", { kind: "box", x: 40, z: 10 });
  const both = [post, box];
  const drag = (shapes: WorkplaneShape[], handle: string, point: THREE.Vector3) => {
    const selectionFrame = selectionFrameForShapes(shapes, shapes.map((shape) => shape.id), plate)!;
    const items = shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: quaternionForShape(shape) }));
    return { selectionFrame, items, scaleStartPoint: new THREE.Vector3(), scaleSigns: resizeSignsForHandle(handle), point } as unknown as TransformDragState & { point: THREE.Vector3 };
  };
  const applied = (shapes: WorkplaneShape[], patches: { id: string; patch: Partial<WorkplaneShape> }[]) =>
    shapes.map((shape) => canonicalizeShape({ ...shape, ...patches.find((entry) => entry.id === shape.id)?.patch } as WorkplaneShape));

  it("lies on the bodies, as their size together says, not 4 mm beside a turned post", () => {
    const frame = selectionFrameForShapes(both, ["post", "box"], plate)!;
    const real = boundsForShapes(both);
    expect(frame.width).toBeCloseTo(real.maxX - real.minX, 6);
    expect(frame.depth).toBeCloseTo(real.maxZ - real.minZ, 6);
    expect(frame.center.x).toBeCloseTo((real.minX + real.maxX) / 2, 6);
    expect(frame.width).toBeCloseTo(60, 2);
  });

  it("stays the body's own box round one body, whose sides the handles set", () => {
    for (const shape of [post, body("tilted", { rotationX: 30, rotation: 45 }), body("star", { kind: "star", rotation: 20 }), body("lean", { kind: "box", extrudeTopOffsetX: 5 })]) {
      const frame = selectionFrameForShapes([shape], [shape.id], plate)!;
      const { min, max } = projectShapeExtent(shape, frame.xAxis, frame.yAxis, frame.zAxis, shapeCenter(shape));
      expect(frame.width).toBeCloseTo(max.x - min.x, 9);
      expect(frame.height).toBeCloseTo(max.y - min.y, 9);
      expect(frame.depth).toBeCloseTo(max.z - min.z, 9);
    }
  });

  it("scales to the size asked for with Shift on a corner, the corner across and the plate held", () => {
    const tilted = body("tilted", { rotationX: 30, rotation: 45 });
    const standing = { ...tilted, elevation: (tilted.elevation ?? 0) - meshAabb(tilted).minY };
    for (const shapes of [both, [standing, box]]) {
      const transform = drag(shapes, "corner-right-far", new THREE.Vector3());
      const { selectionFrame: frame } = transform;
      const [sx, sz] = [transform.scaleSigns!.x, transform.scaleSigns!.z];
      const pull = new THREE.Vector3(sx * frame.width * 0.5, 0, sz * frame.depth * 0.5);
      const before = boundsForShapes(shapes);
      const after = boundsForShapes(applied(shapes, resizeSelectionFromHandle(transform, pull, "corner-right-far", true, false, 0, 1000)));
      expect(after.maxX - after.minX).toBeCloseTo((before.maxX - before.minX) * 1.5, 2);
      expect(after.maxZ - after.minZ).toBeCloseTo((before.maxZ - before.minZ) * 1.5, 2);
      expect(sx > 0 ? after.minX : after.maxX).toBeCloseTo(sx > 0 ? before.minX : before.maxX, 2);
      expect(sz > 0 ? after.minZ : after.maxZ).toBeCloseTo(sz > 0 ? before.minZ : before.maxZ, 2);
      expect(after.minY).toBeCloseTo(before.minY, 2);
    }
  });

  it("holds the side across better than the boxes did when one side is pulled", () => {
    const tilted = body("tilted", { rotationX: 30, rotation: 45 });
    for (const shapes of [both, [tilted, box]]) {
      for (const [handle, x, z] of [["right-mid", 12, 0], ["left-mid", -12, 0], ["near-mid", 0, 12], ["far-mid", 0, -12]] as const) {
        const transform = drag(shapes, handle, new THREE.Vector3());
        const before = boundsForShapes(shapes);
        const after = boundsForShapes(applied(shapes, resizeSelectionFromHandle(transform, new THREE.Vector3(x, 0, z), handle, false, false, 0, 1000)));
        const [held, was, moved, start] = x
          ? x > 0 ? [after.minX, before.minX, after.maxX, before.maxX] : [after.maxX, before.maxX, after.minX, before.minX]
          : z > 0 ? [after.minZ, before.minZ, after.maxZ, before.maxZ] : [after.maxZ, before.maxZ, after.minZ, before.minZ];
        // A turned body cannot be stretched askew, so what is left over shows on its own side: by the boxes up to 1.67 mm in
        // width and 3.97 mm in depth. Where the box standing straight is the side held or pulled, that side is exact.
        const off = Math.abs(held - was) + Math.abs(moved - start - x - z);
        expect(off).toBeLessThan(x ? 1 : shapes[0] === post ? 1.9 : 3.2);
      }
    }
  });

  it("lands the height handle on a neighbour and says so, with a tilted body in the selection", () => {
    const tilted = body("tilted", { rotationX: 30, rotation: 45 });
    const tall = body("tall", { kind: "box", x: 60, height: 40 });
    const shapes = [tilted, tall];
    const ball = body("ball", { kind: "sphere", x: -50, rotationX: 30, rotation: 45, elevation: 30 });
    const snap = liftHeightSnapFor([...shapes, ball], ["tilted", "tall"], shapes)!;
    const frame = selectionFrameForShapes(shapes, ["tilted", "tall"], plate)!;
    expect(snap.moving.minY).toBeCloseTo(selectionWorldYBounds(frame).min, 6);
    expect(snap.moving.maxY).toBeCloseTo(selectionWorldYBounds(frame).max, 6);
    // The ball's own top, 50 mm up, not its box's.
    expect(Math.abs(snap.targets[0].maxY - 50)).toBeLessThan(0.03);
    const items = shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: quaternionForShape(shape) }));
    const height = 50 - selectionWorldYBounds(frame).min;
    const patches = items.map((item) => ({ id: item.id, patch: resizeShapeAlongFrameNormal(item.startShape, frame, height, false) }));
    const landed = heightResizeLandedFaceY(items, patches, height, false)!;
    expect(landed).toBeCloseTo(boundsForShapes(applied(shapes, patches)).maxY, 2);
    expect(landed).toBeCloseTo(50, 2);
  });
});
