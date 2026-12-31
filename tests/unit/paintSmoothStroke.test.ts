import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  DEFAULT_PAINT_TOOL,
  normalizePaintStroke,
  normalizePaintStrokes,
  normalizePaintTool,
  paintStrokeCuts,
  PAINT_MAX_PATH_POINTS,
  PAINT_SMOOTH_DEFAULT_ANGLE,
  PAINT_SMOOTH_DEFAULT_STRENGTH,
  PAINT_SMOOTH_MAX_ANGLE,
  PAINT_SMOOTH_MAX_STRENGTH,
  PAINT_SMOOTH_MIN_ANGLE,
  PAINT_SMOOTH_MIN_STRENGTH,
  type PaintStroke,
} from "@/lib/paint";
import { withPaintColorReplaced } from "@/lib/paintColorReplace";
import {
  clearPaintedMeshCache,
  meshIsClosed,
  paintBaseMesh,
  paintBrushStroke,
  paintedBodyMesh,
  paintedWorldMesh,
  paintLassoStroke,
  paintMeshWithStrokes,
  paintSideLasso,
  paintSmoothPreview,
  paintSmoothStroke,
  paintStrokeAt,
  rebasePaintStrokes,
  type PaintedMesh,
} from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * "Smooth borders" as a stroke of the paint tool (paint.ts, paintMesh.ts; Discussion #3232): kept with the body like
 * any stroke, laid in its turn, on the paint laid before it. Here with the body's real mesh and the geometry kernel.
 */

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

beforeEach(() => clearPaintedMeshCache());

const RED = "#e03131";
const GREEN = "#2f9e44";

const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;

function body(kind: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const made = makeShapeFromAsset({ ...asset(kind), name: kind }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return { ...made, id: `paint-${kind}`, width: 20, depth: 20, height: 20, size: 20, color: "#4dabf7", ...patch } as WorkplaneShape;
}

function areaOf(painted: PaintedMesh, color: string | null) {
  let area = 0;
  const triangle = new THREE.Triangle();
  painted.faces.forEach(([i, j, k], face) => {
    if (painted.colors[face] !== color) return;
    triangle.a.fromArray(painted.vertices[i]);
    triangle.b.fromArray(painted.vertices[j]);
    triangle.c.fromArray(painted.vertices[k]);
    area += triangle.getArea();
  });
  return area;
}

/** How long the borders between the colours of a painted mesh are, in mm. */
function borderLength(painted: PaintedMesh) {
  const faceAt = new Map<string, number>();
  painted.faces.forEach(([a, b, c], face) => [[a, b], [b, c], [c, a]].forEach(([from, to]) => faceAt.set(`${from}_${to}`, face)));
  let length = 0;
  painted.faces.forEach(([a, b, c], face) => [[a, b], [b, c], [c, a]].forEach(([from, to]) => {
    const across = faceAt.get(`${to}_${from}`);
    if (across === undefined || across < face || painted.colors[across] === painted.colors[face]) return;
    length += Math.hypot(...painted.vertices[from].map((value, axis) => value - painted.vertices[to][axis]));
  }));
  return length;
}

const tool = (patch: object = {}) => normalizePaintTool({ ...DEFAULT_PAINT_TOOL, color: RED, ...patch });
const plate = () => body("box", { width: 60, depth: 40, height: 10 });
/** A line 2 mm wide across the plate's top drawn with a shaky hand: a wave some 30 mm long with one of 1.6 mm on it. */
const shakyLine = (shape: WorkplaneShape) => paintBrushStroke(shape, Array.from({ length: 90 }, (_, index) => ({
  point: new THREE.Vector3(-25 + index * 0.56, 10, Math.sin(index * 2.2) * 0.6 + Math.sin(index * 0.12) * 5),
  normal: new THREE.Vector3(0, 1, 0),
})), tool({ mode: "brush", diameter: 2 }))!;
const smoothOf = (shape: WorkplaneShape, patch: object = {}, path?: THREE.Vector3[]) => paintSmoothStroke(shape, tool(patch), path)!;

describe("the stroke that smooths the borders", () => {
  it("is kept as its strength and its angle, inside what the tool offers, and has no colour", () => {
    const stroke = normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], color: RED, strength: 3.14159, angle: 33.333 })!;
    expect(stroke).toEqual({ mode: "smooth", size: [10, 10, 10], strength: 3.142, angle: 33.33 });
    expect(paintStrokeCuts(stroke)).toBe(false);
    // Left out, both take what the tool starts with.
    expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10] })).toMatchObject({ strength: PAINT_SMOOTH_DEFAULT_STRENGTH, angle: PAINT_SMOOTH_DEFAULT_ANGLE });
    // The ends of the range are taken exactly, and what lies outside is brought to them.
    for (const [given, kept] of [[PAINT_SMOOTH_MIN_STRENGTH, PAINT_SMOOTH_MIN_STRENGTH], [PAINT_SMOOTH_MAX_STRENGTH, PAINT_SMOOTH_MAX_STRENGTH], [0, PAINT_SMOOTH_MIN_STRENGTH], [-3, PAINT_SMOOTH_MIN_STRENGTH], [1e9, PAINT_SMOOTH_MAX_STRENGTH]]) {
      expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], strength: given })!.strength).toBe(kept);
    }
    for (const [given, kept] of [[PAINT_SMOOTH_MIN_ANGLE, PAINT_SMOOTH_MIN_ANGLE], [PAINT_SMOOTH_MAX_ANGLE, PAINT_SMOOTH_MAX_ANGLE], [0, PAINT_SMOOTH_MIN_ANGLE], [181, PAINT_SMOOTH_MAX_ANGLE]]) {
      expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], angle: given })!.angle).toBe(kept);
    }
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, "2", null]) {
      expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], strength: bad, angle: bad })).toMatchObject({ strength: PAINT_SMOOTH_DEFAULT_STRENGTH, angle: PAINT_SMOOTH_DEFAULT_ANGLE });
    }
    // The tool's own settings the same way.
    expect(tool({ smoothStrength: 0, smoothAngle: 0 })).toMatchObject({ smoothStrength: PAINT_SMOOTH_MIN_STRENGTH, smoothAngle: PAINT_SMOOTH_MIN_ANGLE });
    expect(tool({ smoothStrength: 1e6, smoothAngle: 1e6 })).toMatchObject({ smoothStrength: PAINT_SMOOTH_MAX_STRENGTH, smoothAngle: PAINT_SMOOTH_MAX_ANGLE });
    expect(tool({ mode: "smooth" }).mode).toBe("smooth");
  });

  it("keeps where the brush went, thinned to what a stroke holds, and is no stroke with a path that names no point", () => {
    const stroke = normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], path: [[1, 2, 3.00004], [4, 5, 6]], diameter: 7 })!;
    expect(stroke).toMatchObject({ path: [[1, 2, 3], [4, 5, 6]], diameter: 7 });
    expect(stroke.normals).toBeUndefined();
    // Without a path there is no brush, so no width either.
    expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], diameter: 7 })!.diameter).toBeUndefined();
    // A path that holds nothing would turn "here" into "everywhere".
    expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], path: [] })).toBeNull();
    expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], path: [["a", 1, 2]] })).toBeNull();
    expect(normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], path: "here" })).toBeNull();
    const long = normalizePaintStroke({ mode: "smooth", size: [10, 10, 10], path: Array.from({ length: 2000 }, (_, index) => [index, 0, 0]) })!;
    expect(long.path).toHaveLength(PAINT_MAX_PATH_POINTS);
    expect(long.path![long.path!.length - 1]).toEqual([1999, 0, 0]);
    // It goes through a saved design and comes back the same.
    const kept = normalizePaintStrokes(JSON.parse(JSON.stringify([stroke, long])));
    expect(kept).toEqual([stroke, long]);
  });

  it("smooths the borders of the paint laid before it and leaves the body's mesh closed", () => {
    const shape = plate();
    const line = shakyLine(shape);
    const rough = paintedBodyMesh({ ...shape, paint: [line] })!;
    const smoothed = paintedBodyMesh({ ...shape, paint: [line, smoothOf(shape)] })!;
    expect(smoothed.skipped).toBe(0);
    expect(meshIsClosed(smoothed.faces)).toBe(true);
    expect(smoothed.cut).toBe(true);
    expect(borderLength(smoothed)).toBeLessThan(borderLength(rough) * 0.93);
    // The line keeps its size, and the body its surface.
    expect(areaOf(smoothed, RED) / areaOf(rough, RED)).toBeGreaterThan(0.97);
    expect(areaOf(smoothed, RED) / areaOf(rough, RED)).toBeLessThan(1.03);
    expect(areaOf(smoothed, RED) + areaOf(smoothed, null)).toBeCloseTo(areaOf(rough, RED) + areaOf(rough, null), 6);
    // No more faces than the line took before: the corners of its old outline went.
    expect(smoothed.faces.length).toBeLessThanOrEqual(rough.faces.length);
    // A stroke laid on afterwards is laid onto the smoothed mesh, and cut in as ever.
    const dot = paintStrokeAt(shape, { x: 20, y: 10, z: 12 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 6, color: GREEN }))!;
    const more = paintedBodyMesh({ ...shape, paint: [line, smoothOf(shape), dot] })!;
    expect(meshIsClosed(more.faces)).toBe(true);
    expect(areaOf(more, GREEN)).toBeCloseTo(Math.PI * 9, 0);
    expect(areaOf(more, RED)).toBeCloseTo(areaOf(smoothed, RED), 3);
  });

  it("counts as a stroke that found nothing where the borders are smooth already, or there is no paint", () => {
    const shape = plate();
    const fill = paintStrokeAt(shape, { x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 }, tool({ mode: "fill" }))!;
    // The top filled up to the box's edges: the border runs along edges of the body and stays on them.
    expect(paintedBodyMesh({ ...shape, paint: [fill, smoothOf(shape)] })!.skipped).toBe(1);
    const circle = paintStrokeAt(shape, { x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 16 }))!;
    const round = paintedBodyMesh({ ...shape, paint: [circle] })!;
    const again = paintedBodyMesh({ ...shape, paint: [circle, smoothOf(shape)] })!;
    expect(again.skipped).toBe(1);
    expect(again.faces).toEqual(round.faces);
    expect(paintMeshWithStrokes(kernel, paintBaseMesh(shape), [smoothOf(shape)], [60, 10, 40]).skipped).toBe(1);
  });

  it("makes a circle painted on whole triangles round again", () => {
    // Without the kernel a circle colours the triangles whose middles it holds: on a ball its edge runs in teeth.
    const ball = body("sphere", { width: 40, depth: 40, height: 40 });
    const base = paintBaseMesh(ball);
    const circle = paintStrokeAt(ball, { x: 0, y: 40, z: 0 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 18 }))!;
    const radii = (painted: PaintedMesh) => {
      const faceAt = new Map<string, number>();
      painted.faces.forEach(([a, b, c], face) => [[a, b], [b, c], [c, a]].forEach(([from, to]) => faceAt.set(`${from}_${to}`, face)));
      const found: number[] = [];
      painted.faces.forEach(([a, b, c], face) => [[a, b], [b, c], [c, a]].forEach(([from, to]) => {
        const across = faceAt.get(`${to}_${from}`);
        if (across !== undefined && painted.colors[across] !== painted.colors[face]) found.push(Math.hypot(painted.vertices[from][0], painted.vertices[from][2]));
      }));
      return [Math.min(...found), Math.max(...found)];
    };
    const rough = paintMeshWithStrokes(null, base, [circle], [40, 40, 40]);
    expect(rough.cut).toBe(false);
    const [low, high] = radii(rough);
    expect(high - low).toBeGreaterThan(2);
    const smoothed = paintMeshWithStrokes(null, base, [circle, smoothOf(ball)], [40, 40, 40]);
    const [smoothLow, smoothHigh] = radii(smoothed);
    expect(smoothHigh - smoothLow).toBeLessThan(0.3);
    expect(smoothLow).toBeGreaterThan(low);
    expect(smoothHigh).toBeLessThan(high);
    expect(meshIsClosed(smoothed.faces)).toBe(true);
    expect(areaOf(smoothed, RED) / areaOf(rough, RED)).toBeGreaterThan(0.95);
    expect(areaOf(smoothed, RED) / areaOf(rough, RED)).toBeLessThan(1.05);
  });

  it("smooths the sides of a star drawn with a shaky hand, and keeps its points however sharp they are", () => {
    // Five points 36° wide: beside each, the two sides lie closer together than the hand shook.
    const shape = body("box", { width: 60, depth: 40, height: 6 });
    const corners = Array.from({ length: 10 }, (_, index) => {
      const angle = (index / 10) * Math.PI * 2 - Math.PI / 2;
      const reach = index % 2 ? 4.5 : 11;
      return [16 + Math.cos(angle) * reach, Math.sin(angle) * reach];
    });
    const outline: [number, number][] = [];
    corners.forEach(([x1, y1], corner) => {
      const [x2, y2] = corners[(corner + 1) % corners.length];
      const length = Math.hypot(x2 - x1, y2 - y1);
      for (let step = 0; step < 8; step += 1) {
        const shake = step ? Math.sin((corner * 8 + step) * 2.7) * 0.3 : 0;
        outline.push([x1 + ((x2 - x1) * step) / 8 - ((y2 - y1) / length) * shake, y1 + ((y2 - y1) * step) / 8 + ((x2 - x1) / length) * shake]);
      }
    });
    const lasso = paintSideLasso("top", outline);
    const star = paintLassoStroke(shape, lasso.view, lasso.outline, tool({ mode: "lasso", color: GREEN }))!;
    const rough = paintedBodyMesh({ ...shape, paint: [star] })!;
    const smoothed = paintedBodyMesh({ ...shape, paint: [star, smoothOf({ ...shape, paint: [star] })] })!;
    expect(smoothed.skipped).toBe(0);
    expect(meshIsClosed(smoothed.faces)).toBe(true);
    // Ten straight sides of 7.82 mm are 78.2 mm round; the shaky ones were longer.
    expect(borderLength(rough)).toBeGreaterThan(83);
    expect(borderLength(smoothed)).toBeLessThan(81.5);
    expect(borderLength(smoothed)).toBeGreaterThan(78);
    expect(areaOf(smoothed, GREEN) / areaOf(rough, GREEN)).toBeGreaterThan(0.99);
    expect(areaOf(smoothed, GREEN) / areaOf(rough, GREEN)).toBeLessThan(1.01);
    // Every point of the star is still there: green reaches to within half a millimetre of where it was drawn to.
    const green = new Set<number>();
    smoothed.faces.forEach((face, index) => { if (smoothed.colors[index] === GREEN) face.forEach((corner) => green.add(corner)); });
    for (const [x, z] of corners.filter((_, index) => index % 2 === 0)) {
      const nearest = Math.min(...[...green].map((corner) => Math.hypot(smoothed.vertices[corner][0] - x, smoothed.vertices[corner][2] - z)));
      expect(nearest, `${x} ${z}`).toBeLessThan(0.5);
    }
  });

  it("counts the strokes that stopped at the most triangles one may add, each for itself", () => {
    // A ball of 47,524 triangles in stripes thinner than its triangles: borders nearly everywhere, more than one pass lays.
    const [rings, segments, radius] = [110, 218, 20];
    const vertices: [number, number, number][] = [[0, radius, 0]];
    for (let ring = 1; ring < rings; ring += 1) {
      for (let segment = 0; segment < segments; segment += 1) {
        const [polar, turn] = [(ring / rings) * Math.PI, (segment / segments) * Math.PI * 2];
        vertices.push([radius * Math.sin(polar) * Math.cos(turn), radius * Math.cos(polar), radius * Math.sin(polar) * Math.sin(turn)]);
      }
    }
    vertices.push([0, -radius, 0]);
    const at = (ring: number, segment: number) => 1 + (ring - 1) * segments + (segment % segments);
    const faces: [number, number, number][] = [];
    for (let segment = 0; segment < segments; segment += 1) faces.push([0, at(1, segment + 1), at(1, segment)]);
    for (let ring = 1; ring < rings - 1; ring += 1) {
      for (let segment = 0; segment < segments; segment += 1) faces.push([at(ring, segment), at(ring + 1, segment + 1), at(ring + 1, segment)], [at(ring, segment), at(ring, segment + 1), at(ring + 1, segment + 1)]);
    }
    for (let segment = 0; segment < segments; segment += 1) faces.push([vertices.length - 1, at(rings - 1, segment), at(rings - 1, segment + 1)]);
    const colors = faces.map((face) => {
      const middle = [0, 1, 2].map((axis) => (vertices[face[0]][axis] + vertices[face[1]][axis] + vertices[face[2]][axis]) / 3);
      return [RED, GREEN, null][((Math.floor((middle[0] * 0.4 + middle[1] * 0.8 + middle[2] * 0.3) / 0.5) % 3) + 3) % 3];
    });
    const smooth = normalizePaintStroke({ mode: "smooth", size: [40, 40, 40] })!;
    const laid = (strokes: PaintStroke[]) => paintMeshWithStrokes(kernel, { name: "ball", vertices, faces }, strokes, [40, 40, 40], colors);
    const one = laid([smooth]);
    expect(one.skipped).toBe(0);
    expect(one.smoothLimited).toBe(1);
    expect(one.faces.length).toBeGreaterThan(faces.length * 1.5);
    // The next stroke goes on where that one stopped and comes to its end: it is not counted, so the editor and the
    // assistant can tell that it was not this stroke that stopped at the limit.
    const two = laid([smooth, smooth]);
    expect(two.skipped).toBe(0);
    expect(two.smoothLimited).toBe(1);
    expect(meshIsClosed(two.faces)).toBe(true);
  });

  it("smooths only along its path when it has one", () => {
    const shape = plate();
    const line = shakyLine(shape);
    const rough = paintedBodyMesh({ ...shape, paint: [line] })!;
    // The brush over the left end of the line only.
    const here = paintedBodyMesh({ ...shape, paint: [line, smoothOf(shape, { diameter: 14 }, [new THREE.Vector3(-22, 10, 0), new THREE.Vector3(-16, 10, 3)])] })!;
    expect(here.skipped).toBe(0);
    const everywhere = paintedBodyMesh({ ...shape, paint: [line, smoothOf(shape)] })!;
    expect(borderLength(here)).toBeLessThan(borderLength(rough));
    expect(borderLength(here)).toBeGreaterThan(borderLength(everywhere));
    // A brush beside every border finds nothing.
    expect(paintedBodyMesh({ ...shape, paint: [line, smoothOf(shape, { diameter: 4 }, [new THREE.Vector3(25, 10, -17)])] })!.skipped).toBe(1);
  });

  it("grows with the body: resized, a body's borders are smoothed as much as its paint grew", () => {
    const shape = plate();
    const line = shakyLine(shape);
    const smooth = smoothOf(shape);
    const small = paintedBodyMesh({ ...shape, paint: [line, smooth] })!;
    const doubled = { ...shape, width: 120, depth: 80, height: 20 };
    const large = paintedBodyMesh({ ...doubled, paint: [line, smooth] })!;
    expect(large.skipped).toBe(0);
    // Everything twice as large: four times the paint, twice the border.
    expect(areaOf(large, RED) / areaOf(small, RED)).toBeCloseTo(4, 1);
    expect(borderLength(large) / borderLength(small)).toBeCloseTo(2, 1);
    // Taken over to a body built anew at that size, the stroke keeps its lengths and says what leads back to its own size.
    const anew = { ...doubled, id: "anew" };
    const taken = rebasePaintStrokes([line, smooth], doubled, anew);
    expect(taken[1]).toEqual({ mode: "smooth", size: [120, 20, 80], strength: PAINT_SMOOTH_DEFAULT_STRENGTH, angle: PAINT_SMOOTH_DEFAULT_ANGLE, metric: [0.5, 0, 0, 0, 0.5, 0, 0, 0, 0.5] });
    const rebuilt = paintedBodyMesh({ ...anew, paint: taken })!;
    expect(rebuilt.skipped).toBe(0);
    expect(borderLength(rebuilt) / borderLength(large)).toBeCloseTo(1, 2);
    const local = smoothOf(shape, { diameter: 6 }, [new THREE.Vector3(10, 10, 0)]);
    expect(rebasePaintStrokes([local], doubled, anew)[0]).toMatchObject({ diameter: 6, path: [[20, 20, 0]], metric: [0.5, 0, 0, 0, 0.5, 0, 0, 0, 0.5] });
    // It goes through a saved design as it is; a metric that changes nothing, or is none, is not kept.
    expect(normalizePaintStrokes(JSON.parse(JSON.stringify(taken)))).toEqual(taken);
    expect(normalizePaintStroke({ ...taken[1], metric: [1, 0, 0, 0, 1, 0, 0, 0, 1] })!.metric).toBeUndefined();
    for (const bad of [[1, 2, 3], [0, 0, 0, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 1, 0, 0, 0, Number.NaN], "wide"]) expect(normalizePaintStroke({ ...taken[1], metric: bad })!.metric).toBeUndefined();
  });

  it("stays as smooth when the body is made longer one way alone: the smoothed border is stretched with it", () => {
    // A disc 18 mm across drawn round with a shaky hand, on a plate that is then made twice as wide.
    const shape = body("box", { width: 60, depth: 40, height: 6 });
    const outline = Array.from({ length: 90 }, (_, index): [number, number] => {
      const turn = (index / 90) * Math.PI * 2;
      const reach = 9 + Math.sin(index * 2.3) * 0.45 + Math.cos(index * 3.1) * 0.3;
      return [-10 + Math.cos(turn) * reach, Math.sin(turn) * reach];
    });
    const lasso = paintSideLasso("top", outline);
    const disc = paintLassoStroke(shape, lasso.view, lasso.outline, tool({ mode: "lasso" }))!;
    const smooth = smoothOf({ ...shape, paint: [disc] });
    const wide = { ...shape, width: 120 };
    const rough = paintedBodyMesh({ ...wide, paint: [disc] })!;
    const small = paintedBodyMesh({ ...shape, paint: [disc, smooth] })!;
    const large = paintedBodyMesh({ ...wide, paint: [disc, smooth] })!;
    expect(large.skipped).toBe(0);
    expect(meshIsClosed(large.faces)).toBe(true);
    // The disc is an oval 36 by 18 mm now, 87.2 mm round; drawn shakily it was much longer.
    expect(borderLength(rough)).toBeGreaterThan(105);
    expect(borderLength(large)).toBeGreaterThan(86.5);
    expect(borderLength(large)).toBeLessThan(89);
    expect(areaOf(large, RED) / areaOf(small, RED)).toBeCloseTo(2, 2);
    // Every corner of its border lies on the oval, as near as the smoothed disc's lay on its circle before.
    const offCircle = (painted: PaintedMesh, stretch: number) => {
      const red = new Set<number>();
      const other = new Set<number>();
      painted.faces.forEach((face, index) => face.forEach((corner) => (painted.colors[index] === RED ? red : other).add(corner)));
      const border = [...red].filter((corner) => other.has(corner));
      expect(border.length).toBeGreaterThan(20);
      return Math.max(...border.map((corner) => Math.abs(Math.hypot(painted.vertices[corner][0] / stretch + 10, painted.vertices[corner][2]) - 9)));
    };
    expect(offCircle(small, 1)).toBeLessThan(0.35);
    expect(offCircle(large, 2)).toBeLessThan(0.35);
    expect(offCircle(rough, 2)).toBeGreaterThan(0.6);
    // Built anew at that size, as a fillet, a hollow or a group built again does it, the border is as smooth: the
    // stroke is smoothed in the frame it was made in, not by a length that fits neither way of the stretched body.
    const anew = { ...wide, id: "anew" };
    const taken = rebasePaintStrokes([disc, smooth], wide, anew);
    expect(taken[1]).toMatchObject({ mode: "smooth", size: [120, 6, 40], strength: PAINT_SMOOTH_DEFAULT_STRENGTH, metric: [0.5, 0, 0, 0, 1, 0, 0, 0, 1] });
    const rebuilt = paintedBodyMesh({ ...anew, paint: taken })!;
    expect(rebuilt.skipped).toBe(0);
    expect(offCircle(rebuilt, 2)).toBeLessThan(0.35);
    // Resized again after that, and built anew once more: still the disc as it was smoothed, stretched.
    const wider = { ...anew, width: 180, depth: 80 };
    const again = rebasePaintStrokes(taken, wider, { ...wider, id: "once more" });
    expect(again[1].metric!.map((entry) => Math.round(entry * 1e4) / 1e4)).toEqual([0.3333, 0, 0, 0, 1, 0, 0, 0, 0.5]);
    const last = paintedBodyMesh({ ...wider, id: "once more", paint: again })!;
    expect(areaOf(last, RED) / areaOf(small, RED)).toBeCloseTo(6, 1);
  });

  it("goes with the body however it is turned and mirrored, and into the mesh that is exported", () => {
    const shape = { ...plate(), x: 30, z: -12, elevation: 5, rotation: 37, rotationX: 20, mirrorX: true };
    const flat = plate();
    const line = shakyLine(flat);
    // The body's own frame does not know where the body stands: the painted mesh is the same.
    const turned = paintedBodyMesh({ ...shape, paint: [line, smoothOf(flat)] })!;
    const straight = paintedBodyMesh({ ...flat, paint: [line, smoothOf(flat)] })!;
    expect(turned.faces.length).toBe(straight.faces.length);
    expect(areaOf(turned, RED)).toBeCloseTo(areaOf(straight, RED), 6);
    const world = paintedWorldMesh({ ...shape, paint: [line, smoothOf(flat)] })!;
    expect(world.faceColors.filter((color) => color === RED).length).toBe(turned.colors.filter((color) => color === RED).length);
    expect(meshIsClosed(world.mesh.faces)).toBe(true);
  });

  it("is laid again when a colour it parted is replaced by the one beside it", () => {
    const shape = plate();
    const line = shakyLine(shape);
    const green = paintStrokeAt(shape, { x: 0, y: 10, z: 5 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 12, color: GREEN }))!;
    const before = { ...shape, paint: [line, green, smoothOf(shape)] };
    const [after] = withPaintColorReplaced([before], [shape.id], GREEN, RED);
    const relaid = paintedBodyMesh(after)!;
    // What the two colours shared as a border is none any more: the mesh shows one red area, as laying the strokes anew gives it.
    clearPaintedMeshCache();
    const fresh = paintedBodyMesh(after)!;
    expect(relaid.faces.length).toBe(fresh.faces.length);
    expect(areaOf(relaid, RED)).toBeCloseTo(areaOf(fresh, RED), 6);
    expect(areaOf(relaid, GREEN)).toBe(0);
  });

  it("shows the lines it would lay before it is laid, and none where nothing would move", () => {
    const shape = plate();
    const line = shakyLine(shape);
    const painted = { ...shape, paint: [line] };
    const lines = paintSmoothPreview(painted, tool())!;
    expect(lines.lines.length).toBeGreaterThan(0);
    expect(lines.moved).toBeGreaterThan(50);
    // The same lines for the same setting, not worked out again.
    expect(paintSmoothPreview(painted, tool())).toBe(lines);
    expect(paintSmoothPreview(painted, tool({ smoothStrength: 0.1 }))).not.toBe(lines);
    // They lie on the plate's top, where the border is.
    for (let index = 1; index < lines.lines.length; index += 3) expect(lines.lines[index]).toBeCloseTo(10, 4);
    expect(paintSmoothPreview(shape, tool())).toBeNull();
    // Once it is laid, less is left to move; a circle the kernel cut in has nothing to move at all.
    expect(paintSmoothPreview({ ...painted, paint: [line, smoothOf(shape)] }, tool())?.moved ?? 0).toBeLessThan(lines.moved);
    const circle = paintStrokeAt(shape, { x: 0, y: 10, z: 0 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 16 }))!;
    expect(paintSmoothPreview({ ...shape, paint: [circle] }, tool())).toBeNull();
  });

  it("stays out of a mesh that is only cut for another's sake, and is told apart from strokes that paint", () => {
    const shape = plate();
    const line = shakyLine(shape);
    const cutsOnly = paintMeshWithStrokes(kernel, paintBaseMesh(shape), [line, smoothOf(shape)], [60, 10, 40], undefined, { cutsOnly: true });
    const lineOnly = paintMeshWithStrokes(kernel, paintBaseMesh(shape), [line], [60, 10, 40], undefined, { cutsOnly: true });
    expect(cutsOnly.faces.length).toBe(lineOnly.faces.length);
    const strokes: PaintStroke[] = [line, smoothOf(shape)];
    expect(strokes.map(paintStrokeCuts)).toEqual([true, false]);
  });
});
