import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { moveSnapTargets, shapeFrameSnap, shapeSnapBox, unionSnapBox } from "@/components/WorkplaneViewport";
import { projectShapeExtent } from "@/components/workplane/ViewportOverlays";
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
