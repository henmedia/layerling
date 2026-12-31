import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL, normalizePaintStroke, normalizePaintTool, paintMirrorAxes, type PaintMirrorAxis, type PaintStroke } from "@/lib/paint";
import {
  clearPaintedMeshCache,
  meshIsClosed,
  paintBodyMatrix,
  paintBrushStroke,
  paintedBodyMesh,
  paintLassoStroke,
  paintSideLasso,
  paintSmoothStroke,
  paintStrokeAt,
  type PaintedMesh,
} from "@/lib/paintMesh";
import { mirroredPaintStrokes, normalizePaintMirror, PAINT_MIRROR_REACH, PAINT_MIRROR_SHARE, paintMirrorPlanes, paintMirrorPoints, paintMirrorSets } from "@/lib/paintMirror";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Mirrored painting (paintMirror.ts, Discussion #3232): a stroke is laid on the other side of the body too, across the
 * middle of the body's box along its own axes. The mirrored strokes are strokes like any; here they are laid onto the
 * body's real mesh, and what they paint is measured.
 */

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

beforeEach(() => clearPaintedMeshCache());

const RED = "#e03131";

const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;

function body(kind: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const made = makeShapeFromAsset({ ...asset(kind), name: kind }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return { ...made, id: `mirror-${kind}`, width: 20, depth: 20, height: 20, size: 20, color: "#4dabf7", ...patch } as WorkplaneShape;
}

const tool = (patch: object = {}) => normalizePaintTool({ ...DEFAULT_PAINT_TOOL, color: RED, ...patch });
const box = (patch: Partial<WorkplaneShape> = {}) => body("box", { width: 40, depth: 30, height: 20, ...patch });

/** The middles of the painted faces, weighed by their size: where the paint lies, and how much of it. */
function paintAt(painted: PaintedMesh, which: (middle: THREE.Vector3) => boolean = () => true) {
  const triangle = new THREE.Triangle();
  const middle = new THREE.Vector3();
  const centre = new THREE.Vector3();
  let area = 0;
  painted.faces.forEach(([i, j, k], face) => {
    if (!painted.colors[face]) return;
    triangle.a.fromArray(painted.vertices[i]);
    triangle.b.fromArray(painted.vertices[j]);
    triangle.c.fromArray(painted.vertices[k]);
    triangle.getMidpoint(middle);
    if (!which(middle)) return;
    const size = triangle.getArea();
    area += size;
    centre.addScaledVector(middle, size);
  });
  return { area, centre: area > 0 ? centre.divideScalar(area) : centre };
}

const lay = (shape: WorkplaneShape, strokes: Array<PaintStroke | null>) => paintedBodyMesh({ ...shape, paint: strokes.filter((stroke): stroke is PaintStroke => stroke !== null) })!;
const withMirror = (shape: WorkplaneShape, stroke: PaintStroke | null, axes: PaintMirrorAxis[]) => [stroke, ...mirroredPaintStrokes(shape, stroke, axes)];

describe("the mirrors of the paint tool", () => {
  it("are each axis alone and every combination of them, in the order x, y, z", () => {
    expect(paintMirrorSets([])).toEqual([]);
    expect(paintMirrorSets(["x"])).toEqual([["x"]]);
    expect(paintMirrorSets(["z", "x"])).toEqual([["x"], ["z"], ["x", "z"]]);
    expect(paintMirrorSets(["x", "y", "z"])).toHaveLength(7);
    expect(paintMirrorSets(["x", "x"])).toEqual([["x"]]);
    expect(normalizePaintMirror(["z", "w", "x", "x", 3])).toEqual(["x", "z"]);
    expect(normalizePaintMirror("x")).toEqual([]);
    expect(normalizePaintMirror(undefined)).toEqual([]);
    expect(paintMirrorAxes(tool({ mirrorX: true, mirrorZ: true }))).toEqual(["x", "z"]);
    expect(paintMirrorAxes(tool())).toEqual([]);
    // Anything but true is off, as a saved setting may hold anything.
    expect(tool({ mirrorX: "yes", mirrorY: 1 })).toMatchObject({ mirrorX: false, mirrorY: false, mirrorZ: false });
  });
});

describe("a stroke laid across the mirror", () => {
  it("fills the face on the other side of a box", () => {
    const shape = box();
    const fill = paintStrokeAt(shape, { x: 20, y: 12, z: 3 }, { x: 1, y: 0, z: 0 }, tool({ mode: "fill" }));
    const one = lay(shape, [fill]);
    expect(paintAt(one).area).toBeCloseTo(30 * 20, 6);
    const both = lay(shape, withMirror(shape, fill, ["x"]));
    expect(paintAt(both).area).toBeCloseTo(2 * 30 * 20, 6);
    expect(paintAt(both, (middle) => middle.x < 0).area).toBeCloseTo(30 * 20, 6);
    // Across the depth the right face is its own mirror image: the stroke comes back as itself and is not laid twice.
    expect(mirroredPaintStrokes(shape, fill, ["z"])).toHaveLength(1);
    expect(paintAt(lay(shape, withMirror(shape, fill, ["z"]))).area).toBeCloseTo(30 * 20, 6);
  });

  it("lays a circle at each mirrored place, with two axes on three more", () => {
    const shape = box();
    const circle = paintStrokeAt(shape, { x: 11, y: 20, z: 7 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 6 }));
    const strokes = withMirror(shape, circle, ["x", "z"]);
    expect(strokes).toHaveLength(4);
    expect(strokes.slice(1).map((stroke) => stroke!.point)).toEqual([[-11, 20, 7], [11, 20, -7], [-11, 20, -7]]);
    const painted = lay(shape, strokes);
    expect(meshIsClosed(painted.faces)).toBe(true);
    expect(paintAt(painted).area).toBeCloseTo(4 * Math.PI * 9, 0);
    for (const [signX, signZ] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const patch = paintAt(painted, (middle) => middle.x * signX > 0 && middle.z * signZ > 0);
      expect(patch.area).toBeCloseTo(Math.PI * 9, 0);
      expect(patch.centre.x).toBeCloseTo(11 * signX, 1);
      expect(patch.centre.z).toBeCloseTo(7 * signZ, 1);
    }
    // Top to bottom, the circle lands on the underside, facing down.
    const [under] = mirroredPaintStrokes(shape, circle, ["y"]);
    expect(under).toMatchObject({ point: [11, 0, 7], normal: [0, -1, 0] });
    // All three axes: seven more, here four of them on the underside.
    expect(mirroredPaintStrokes(shape, circle, ["x", "y", "z"])).toHaveLength(7);
    // A circle on the mirror itself is its own image.
    const middle = paintStrokeAt(shape, { x: 0, y: 20, z: 7 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 6 }));
    expect(mirroredPaintStrokes(shape, middle, ["x"])).toEqual([]);
    expect(mirroredPaintStrokes(shape, middle, ["x", "z"])).toHaveLength(1);
  });

  it("paints a brush line and the eraser's line on the other side", () => {
    const shape = box();
    const samples = [[4, 20, 2], [8, 20, 6], [14, 20, 6]].map(([x, y, z]) => ({ point: new THREE.Vector3(x, y, z), normal: new THREE.Vector3(0, 1, 0) }));
    const line = paintBrushStroke(shape, samples, tool({ mode: "brush", diameter: 3 }));
    const [mirrored] = mirroredPaintStrokes(shape, line, ["x"]);
    expect(mirrored).toMatchObject({ mode: "brush", color: RED, diameter: 3, path: [[-4, 20, 2], [-8, 20, 6], [-14, 20, 6]], normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0]] });
    const painted = lay(shape, [line, mirrored]);
    const right = paintAt(painted, (middle) => middle.x > 0);
    const left = paintAt(painted, (middle) => middle.x < 0);
    expect(left.area).toBeCloseTo(right.area, 1);
    expect(left.centre.x).toBeCloseTo(-right.centre.x, 1);
    expect(left.centre.z).toBeCloseTo(right.centre.z, 1);
    // The eraser takes the paint off on both sides.
    const eraser = paintBrushStroke(shape, samples, tool({ mode: "brush", diameter: 5, erase: true }));
    const [eraserMirrored] = mirroredPaintStrokes(shape, eraser, ["x"]);
    expect(eraserMirrored.color).toBeUndefined();
    expect(paintAt(lay(shape, [line, mirrored, eraser, eraserMirrored])).area).toBe(0);
    // A pen's widths go with their points.
    const pressed = paintBrushStroke(shape, samples.map((sample, index) => ({ ...sample, pressure: index / 2 })), tool({ mode: "brush", diameter: 4 }));
    expect(mirroredPaintStrokes(shape, pressed, ["x"])[0].diameters).toEqual(pressed!.diameters);
  });

  it("draws a lasso as its mirror image, seen from the other side", () => {
    const shape = box();
    // A triangle on the right face, its point towards the front and the top.
    const lasso = paintSideLasso("right", [[-10, 4], [-2, 4], [10, 16]]);
    const stroke = paintLassoStroke(shape, lasso.view, lasso.outline, tool({ mode: "lasso" }));
    const [mirrored] = mirroredPaintStrokes(shape, stroke, ["x"]);
    const painted = lay(shape, [stroke, mirrored]);
    const right = paintAt(painted, (middle) => middle.x > 19.9);
    const left = paintAt(painted, (middle) => middle.x < -19.9);
    expect(right.area).toBeCloseTo(48, 0);
    expect(left.area).toBeCloseTo(right.area, 1);
    // The same shape at the same place along the depth and the height: not turned round the body, but mirrored.
    expect(left.centre.z).toBeCloseTo(right.centre.z, 1);
    expect(left.centre.y).toBeCloseTo(right.centre.y, 1);
    expect(paintAt(painted).area).toBeCloseTo(right.area + left.area, 3);
    // Front to back, the right face's triangle is laid on the right face again, pointing to the back.
    const [back] = mirroredPaintStrokes(shape, stroke, ["z"]);
    const flipped = lay(shape, [back]);
    expect(paintAt(flipped, (middle) => middle.x > 19.9).area).toBeCloseTo(48, 0);
    expect(paintAt(flipped).centre.z).toBeCloseTo(-right.centre.z, 1);
  });

  it("lays a band at the mirrored height, and not twice where the mirror leaves it where it is", () => {
    const shape = box();
    const band = paintStrokeAt(shape, { x: 20, y: 15, z: 0 }, { x: 1, y: 0, z: 0 }, tool({ mode: "height", band: 4 }));
    expect(mirroredPaintStrokes(shape, band, ["x"])).toEqual([]);
    expect(mirroredPaintStrokes(shape, band, ["x", "z"])).toEqual([]);
    const [low] = mirroredPaintStrokes(shape, band, ["y"]);
    expect(low.point![1]).toBeCloseTo(5, 6);
    const painted = lay(shape, [band, low]);
    expect(paintAt(painted, (middle) => middle.y > 10).area).toBeCloseTo(140 * 4, 0);
    expect(paintAt(painted, (middle) => middle.y < 10).area).toBeCloseTo(140 * 4, 0);
    // With every axis on, the band still has only its one image.
    expect(mirroredPaintStrokes(shape, band, ["x", "y", "z"])).toHaveLength(1);
  });

  it("mirrors the brush that smooths, and leaves alone what names no place", () => {
    const shape = box();
    const smooth = paintSmoothStroke(shape, tool({ diameter: 6 }), [new THREE.Vector3(5, 20, 3), new THREE.Vector3(9, 20, 3)]);
    expect(mirroredPaintStrokes(shape, smooth, ["x"])).toEqual([{ ...smooth!, path: [[-5, 20, 3], [-9, 20, 3]] }]);
    expect(mirroredPaintStrokes(shape, paintSmoothStroke(shape, tool()), ["x", "y", "z"])).toEqual([]);
    expect(mirroredPaintStrokes(shape, normalizePaintStroke({ mode: "gaps", size: [40, 20, 30], area: 4 }), ["x"])).toEqual([]);
    expect(mirroredPaintStrokes(shape, normalizePaintStroke({ mode: "faces", size: [40, 20, 30], faces: [0, 2], faceCount: 12 }), ["x"])).toEqual([]);
    expect(mirroredPaintStrokes(shape, null, ["x"])).toEqual([]);
    expect(mirroredPaintStrokes(shape, smooth, [])).toEqual([]);
  });
});

describe("the mirror on a body that is turned, mirrored, scaled or not the same on both sides", () => {
  it("is the body's own: turned and mirrored, the body is painted across the same middle of itself", () => {
    const flat = box();
    const turned = box({ x: 30, z: -12, elevation: 5, rotation: 40, rotationX: 25, rotationZ: -10, mirrorY: true });
    // The same place on the body, given in the world as the view gives it.
    const local = new THREE.Vector3(11, 20, 7);
    const world = local.clone().applyMatrix4(paintBodyMatrix(turned));
    const up = new THREE.Vector3(0, 1, 0).transformDirection(paintBodyMatrix(turned));
    const circle = paintStrokeAt(turned, world, up, tool({ mode: "circle", diameter: 6 }));
    const reference = paintStrokeAt(flat, local, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 6 }));
    const mirrored = mirroredPaintStrokes(turned, circle, ["x", "z"]);
    expect(mirrored).toHaveLength(3);
    mirroredPaintStrokes(flat, reference, ["x", "z"]).forEach((stroke, index) => {
      stroke.point!.forEach((value, axis) => expect(mirrored[index].point![axis]).toBeCloseTo(value, 3));
    });
    // The second pointers stand where those strokes land, in the world.
    const pointers = paintMirrorPoints(turned, world, up, ["x", "z"]);
    expect(pointers).toHaveLength(3);
    const back = paintBodyMatrix(turned).clone().invert();
    expect(pointers.map((point) => point.clone().applyMatrix4(back).toArray().map((value) => Math.round(value * 1000) / 1000))).toEqual([[-11, 20, 7], [11, 20, -7], [-11, 20, -7]]);
    // A scaled body is mirrored across its own middle at its size now.
    const wide = box({ width: 80 });
    const far = paintStrokeAt(wide, { x: 31, y: 20, z: 7 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 6 }));
    expect(mirroredPaintStrokes(wide, far, ["x"])[0].point).toEqual([-31, 20, 7]);
  });

  it("draws its mirrors through the body's middle, turned as the body is", () => {
    const turned = box({ x: 30, z: -12, elevation: 5, rotation: 90 });
    const planes = paintMirrorPlanes(turned, ["z", "x"]);
    expect(planes.map((plane) => plane.axis)).toEqual(["x", "z"]);
    const middle = new THREE.Vector3(0, 10, 0).applyMatrix4(paintBodyMatrix(turned));
    for (const plane of planes) {
      expect(new THREE.Vector3().setFromMatrixPosition(plane.matrix).distanceTo(middle)).toBeLessThan(1e-9);
      // The mirror stands across the body's own axis, wherever that points in the world now.
      const normal = new THREE.Vector3().setFromMatrixColumn(plane.matrix, 2).normalize();
      const own = new THREE.Vector3(plane.axis === "x" ? 1 : 0, 0, plane.axis === "z" ? 1 : 0).transformDirection(paintBodyMatrix(turned));
      expect(Math.abs(normal.dot(own))).toBeCloseTo(1, 9);
    }
    // A little larger than the body's side it cuts through: the x mirror spans the depth (30) and the height (20).
    const xPlane = planes[0].matrix;
    expect(new THREE.Vector3().setFromMatrixColumn(xPlane, 0).length()).toBeCloseTo(30 * 1.12, 6);
    expect(new THREE.Vector3().setFromMatrixColumn(xPlane, 1).length()).toBeCloseTo(20 * 1.12, 6);
    expect(paintMirrorPlanes(turned, [])).toEqual([]);
    expect(paintMirrorPoints(turned, middle, { x: 0, y: 1, z: 0 }, [])).toEqual([]);
  });

  it("mirrors a lasso as its view is: it paints what is seen inside the mirrored outline, at whatever height that lies", () => {
    // A ramp seen from above, a square drawn round a patch of its slope on one side.
    const ramp = body("wedge", { width: 40, depth: 30, height: 20 });
    const lasso = paintSideLasso("top", [[8, -6], [16, -6], [16, 6], [8, 6]]);
    const stroke = paintLassoStroke(ramp, lasso.view, lasso.outline, tool({ mode: "lasso" }))!;
    const drawn = paintAt(lay(ramp, [stroke]));
    expect(drawn.centre.x).toBeCloseTo(12, 0);
    const images = mirroredPaintStrokes(ramp, stroke, ["x"]);
    expect(images).toHaveLength(1);
    const other = paintAt(lay(ramp, [stroke, ...images]), (middle) => middle.x < 0);
    // The same square on the other side of the middle, where the slope is some 12 mm higher or lower: a lasso asks for
    // no surface like the one it was drawn on, unlike a fill, a circle or a brush line (the test below).
    expect(other.centre.x).toBeCloseTo(-12, 0);
    expect(other.area).toBeGreaterThan(80);
    expect(Math.abs(other.centre.y - drawn.centre.y)).toBeGreaterThan(8);
  });

  it("paints the nearest surface that faces the mirrored way, and nothing where the other side has none", () => {
    // A ramp: its slope rises along the width, so left and right are not alike; front and back are.
    const ramp = body("wedge", { width: 40, depth: 30, height: 20 });
    const base = paintedBodyMesh({ ...ramp, paint: [paintStrokeAt(ramp, { x: 0, y: 10, z: 15 }, { x: 0, y: 0, z: 1 }, tool({ mode: "fill" }))!] })!;
    const front = paintAt(base);
    expect(front.area).toBeGreaterThan(100);
    // The slope: where is it? The surface that faces up and to one side.
    const slope = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const triangle = new THREE.Triangle();
    let found = false;
    base.faces.forEach(([i, j, k]) => {
      triangle.set(new THREE.Vector3(...base.vertices[i]), new THREE.Vector3(...base.vertices[j]), new THREE.Vector3(...base.vertices[k]));
      triangle.getNormal(normal);
      if (found || Math.abs(normal.x) < 0.2 || normal.y < 0.2) return;
      triangle.getMidpoint(slope);
      found = true;
    });
    expect(found).toBe(true);
    const onSlope = paintStrokeAt(ramp, slope, normal, tool({ mode: "circle", diameter: 4 }));
    // Left to right there is no slope facing the other way: nothing is painted there.
    expect(mirroredPaintStrokes(ramp, onSlope, ["x"])).toEqual([]);
    // Front to back the slope is its own image: the circle is laid on it once more, at the mirrored place.
    const across = mirroredPaintStrokes(ramp, onSlope, ["z"]);
    expect(across).toHaveLength(Math.abs(slope.z) > 1e-6 ? 1 : 0);
    if (across.length) {
      expect(across[0].point![2]).toBeCloseTo(-slope.z, 3);
      expect(lay(ramp, [onSlope, ...across]).skipped).toBe(0);
    }
    // A point a little off the other side's surface is put onto it: no further than the reach, a share of the body's size.
    const shape = box();
    const reach = PAINT_MIRROR_REACH + PAINT_MIRROR_SHARE * Math.hypot(40, 20, 30);
    const fill = paintStrokeAt(shape, { x: 20, y: 12, z: 3 }, { x: 1, y: 0, z: 0 }, tool({ mode: "fill" }))!;
    const near = mirroredPaintStrokes(shape, { ...fill, point: [20 - reach * 0.9, 12, 3] }, ["x"]);
    expect(near).toHaveLength(1);
    expect(near[0].point).toEqual([-20, 12, 3]);
    expect(mirroredPaintStrokes(shape, { ...fill, point: [20 - reach * 1.1, 12, 3] }, ["x"])).toEqual([]);
    // A brush line that leaves the other side's surface is laid in the stretches that find it.
    const samples = [[-6, 20, 0], [-2, 20, 0], [2, 20, 0], [6, 20, 0]].map(([x, y, z]) => ({ point: new THREE.Vector3(x, y, z), normal: new THREE.Vector3(0, 1, 0) }));
    const line = paintBrushStroke(shape, samples, tool({ mode: "brush", diameter: 2 }))!;
    const broken = { ...line, path: line.path!.map((point, index) => (index === 1 || index === 2 ? [point[0], point[1] + 9, point[2]] as [number, number, number] : point)) };
    const parts = mirroredPaintStrokes(shape, broken, ["z"]);
    expect(parts.map((stroke) => stroke.path!.length)).toEqual([1, 1]);
  });
});
