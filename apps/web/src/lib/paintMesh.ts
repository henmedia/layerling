/**
 * Laying a body's paint strokes (paint.ts) onto its mesh: which faces of the surface take which colour.
 *
 * A fill needs no cut: it spreads over whole faces, from the one clicked, across every edge flatter than
 * its angle. A circle and a lasso have edges of their own that run through the faces, and a circle on a
 * box face of two triangles would come out as a few coloured triangles. So the mesh is cut along them
 * first: the body is split by the stroke's volume with the geometry kernel (a cylinder along the normal
 * for a circle, short ones along the line joined for a brush, the drawn shape drawn out along the line of
 * sight for a lasso), and of each half only the
 * faces that come from the body's own surface are kept, the cut faces dropped. Put back together, the
 * two halves are the body's surface as it was, with the region's edge as edges of the mesh; their
 * corners along the cut are welded, and where the kernel tidied a corner away on one side only, the face
 * on the other side is split at it, so the result is a closed mesh again. Each face remembers which face
 * of the mesh before it came from (the kernel's face ids), so it keeps the colour that face had.
 *
 * Of the faces inside the volume, a circle paints those it reaches from the point clicked without going
 * over a face turned away from it by more than 80° (the cylinder goes through the whole body, and the
 * back of it or a side face it grazes keeps its colour), a brush the same from its points, each face held
 * to the normal of the point nearest to it; a lasso paints those the eye saw: turned towards
 * it and with nothing of the body between them and the eye.
 *
 * Without the kernel (not loaded yet) or for a mesh it cannot take (an open import), the same regions are
 * found on whole faces, by their middles: the edges then follow the triangles.
 */
import * as THREE from "three";
import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import { MeshBVH } from "three-mesh-bvh";
import { meshForShape, sameShapeApartFromPlacement, twistedFaceSources, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { normalizeHexColor } from "@/lib/coloredImport";
import { DirectedEdgeTable, sortedEdges } from "@/lib/edgeTable";
import { cutAlongFacePaint, facetRises, PAINT_CUT_PREVIEW_TIME, PAINT_CUT_TIME, type FacetRises, type PaintCutMesh } from "@/lib/facePaintCut";
import { closeSeams } from "@/lib/meshSeams";
import { loadedManifoldRuntime, manifoldBrokeOn, manifoldGaveUpOn, manifoldRevision, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { canPaintShape, DEFAULT_PAINT_TOOL, normalizePaintStroke, paintColors, PAINT_MAX_PATH_POINTS, paintStrokeCuts, pressureDiameter, type PaintStroke, type PaintToolSettings, type PaintVec3 } from "@/lib/paint";
import { isNonSolidShape, mirroredAxisCount, mirrorSign, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { gridfinityLabelTextGiven } from "@/lib/gridfinityGeometry";
import { isKeepShapeZone } from "@/lib/keepShapeZone";
import { paintSmoothLines, smoothPaintBorders, type FaceNeighbours, type PaintSmoothLines, type PaintSmoothOptions, type PaintSmoothResult } from "@/lib/paintSmooth";
import { paintFaceRuns } from "@/lib/slicerPaint";
import { customFontRevision, fontChangeCount, textFontsLoaded } from "@/lib/textFonts";
import { drawnMeshVolume, sameVolume } from "@/lib/touchingShells";
import type { WorkplaneShape } from "@/types/layerling";

export { closeSeams, meshIsClosed, PAINT_WELD } from "@/lib/meshSeams";

/** A body's mesh with its paint: the faces cut along the strokes' edges, and the colour of each face. */
export type PaintedMesh = {
  vertices: Vec3[];
  faces: [number, number, number][];
  /** The colour of each face, or null where it keeps the body's own. */
  colors: (string | null)[];
  /** How many strokes found nothing on the body as it is now: an edit took their place away. They are kept, not laid. */
  skipped: number;
  /** Whether the circles and lassos were cut into the mesh; false when whole faces were coloured instead. */
  cut: boolean;
  /** Whether every stroke that needed a cut got one (true when none needed it): what a stroke laid on later carries on from. */
  cutOk?: boolean;
  /** How many strokes were cut into the mesh by the kernel (not those that coloured whole faces instead). */
  cuts?: number;
  /**
   * How many of the strokes that smooth the borders reached the most faces one may add, so that some borders kept their
   * course. A count, not a mark on the body: the stroke laid last is told apart from one that stopped there before it.
   */
  smoothLimited?: number;
};

/** Faces turned away from a circle's normal by more than this many degrees stop it: the back of a thin wall, a side face it grazes. */
export const PAINT_CIRCLE_TURN = 80;
/** A stroke's point must lie this close to the surface (mm, and a share of the body's size) to find its face again. */
const PAINT_SEED_REACH = 0.05;
const PAINT_SEED_SHARE = 0.02;
/** A circle is cut as a polygon of sides about this long (mm), with at least 32 and at most 256 of them. */
const PAINT_CIRCLE_SIDE = 0.4;
/** A brush's patches are cut as polygons of sides about this long (mm), with 12 to 64 of them: there are many. */
const PAINT_BRUSH_SIDE = 0.5;
/** Two points of a brush line whose normals differ by less than this many degrees are joined by one solid (their hull). */
const PAINT_BRUSH_JOIN = 30;
/** A brush line painted as a ball is made of at most this many balls. */
const PAINT_BALL_POINTS = 150;
/** A face is part of a brush line when its middle lies within this many half widths of it (the surface bends away under a patch). */
const PAINT_BRUSH_REACH = 1.15;
/** ... and its corners within this many times as far (a corner on the rim of a patch on a strongly bent surface lies further off). */
const PAINT_BRUSH_CORNER_REACH = 1.4;
/** A brush line is looked for on the body from at most this many of its points. */
const PAINT_BRUSH_SEEDS = 16;
/** Above this many faces the mesh is coloured in whole faces: a cut per stroke would take seconds. */
export const PAINT_CUT_TRIANGLE_LIMIT = 400_000;

type WorkMesh = { positions: number[]; faces: number[]; colors: (string | null)[] };

function size3(shape: WorkplaneShape): PaintVec3 {
  return [Math.max(1e-6, shapeWidth(shape)), Math.max(1e-6, shape.height), Math.max(1e-6, shapeDepth(shape))];
}

/**
 * From the body's own frame to the world: as the 3D view places the body's object, turned by its own
 * yaw (also a round body's, whose mesh does not show it), mirrored, standing at its place.
 */
export function paintBodyMatrix(shape: WorkplaneShape) {
  const degrees = THREE.MathUtils.degToRad;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(degrees(shape.rotationX ?? 0), degrees(shape.rotation), degrees(shape.rotationZ ?? 0), "XYZ")),
    new THREE.Vector3(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)),
  ).multiply(new THREE.Matrix4().makeTranslation(0, -shape.height / 2, 0));
}

/** The body's mesh in its own frame: as meshForShape builds it, before it is placed, taper and twist included. */
export function paintBaseMesh(shape: WorkplaneShape): MeshData {
  return meshForShape({
    ...shape,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    mirrorX: false,
    mirrorY: false,
    mirrorZ: false,
  });
}

/** A stroke made by a click on the body at `point` with the surface's `normal` there, both in the world. */
export function paintStrokeAt(shape: WorkplaneShape, point: THREE.Vector3Like, normal: THREE.Vector3Like, settings: PaintToolSettings): PaintStroke | null {
  const inverse = paintBodyMatrix(shape).invert();
  const local = new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(inverse);
  const direction = new THREE.Vector3(normal.x, normal.y, normal.z).transformDirection(inverse);
  const mode = settings.mode === "circle" || settings.mode === "height" ? settings.mode : "fill";
  // A band runs level round the body as it is printed: across the world's up, whatever the face clicked.
  const up = new THREE.Vector3(0, 1, 0).transformDirection(inverse);
  const raw = {
    mode,
    ...(settings.erase ? {} : { color: settings.color }),
    size: size3(shape),
    point: local.toArray(),
    normal: (mode === "height" ? up : direction).toArray(),
    ...(mode === "circle" ? { diameter: settings.diameter, ball: settings.ball } : mode === "height" ? { band: settings.band } : { angle: settings.angle }),
  };
  return normalizePaintStroke(raw);
}

/**
 * The lowest and the highest point of the bodies as they stand in the world, in mm: what a band's height is counted from
 * (Discussion #3216). Measured on the meshes, as the box round a tilted body reaches further down than the body does.
 * Null where none of them has a surface.
 */
export function paintBodiesSpan(shapes: readonly WorkplaneShape[]): { bottom: number; top: number } | null {
  let bottom = Infinity;
  let top = -Infinity;
  for (const shape of shapes) {
    // Only the body's vertices are needed; paintBodySurface would build a MeshBVH on large meshes just for this.
    const mesh = paintBaseMesh(shape.paint ? { ...shape, paint: undefined } : shape);
    if (!mesh.faces.length) continue;
    // The world height of a point of the body is the matrix's second row.
    const [, a, , , , b, , , , c, , , , d] = paintBodyMatrix(shape).elements;
    for (const [x, y, z] of mesh.vertices) {
      const level = a * x + b * y + c * z + d;
      if (level < bottom) bottom = level;
      if (level > top) top = level;
    }
  }
  return bottom <= top ? { bottom, top } : null;
}

/** A band whose lower edge lies at the world height `from`, with no place clicked: `settings.band` tall, level round the body. */
export function paintBandStroke(shape: WorkplaneShape, from: number, settings: PaintToolSettings): PaintStroke | null {
  return paintStrokeAt(shape, { x: shape.x, y: from + settings.band / 2, z: shape.z }, { x: 0, y: 1, z: 0 }, { ...settings, mode: "height" });
}

/** A point of a brush line as the view gives it: where it lies on the body and the face's normal, in the world, the pen's pressure, and which body it is. */
export type PaintBrushSample = { point: THREE.Vector3Like; normal: THREE.Vector3Like; pressure?: number | null; shapeId?: string };

/**
 * A brush stroke along points the pointer took over the body, in the world (Discussion #1778). Points closer
 * than a tenth of the line's width to the one kept before are left out; a pen's pressure sets each point's
 * width when the tool takes it (`pressure` set and a pressure given).
 */
export function paintBrushStroke(shape: WorkplaneShape, samples: readonly PaintBrushSample[], settings: PaintToolSettings): PaintStroke | null {
  if (!samples.length) return null;
  const inverse = paintBodyMatrix(shape).invert();
  const usePressure = settings.pressure && samples.some((sample) => typeof sample.pressure === "number" && Number.isFinite(sample.pressure));
  const path: PaintVec3[] = [];
  const normals: PaintVec3[] = [];
  const diameters: number[] = [];
  const gap = Math.max(0.02, settings.diameter / 10);
  let last: THREE.Vector3 | null = null;
  samples.forEach((sample, index) => {
    const local = new THREE.Vector3(sample.point.x, sample.point.y, sample.point.z).applyMatrix4(inverse);
    // The last point stays wherever it is, so the line ends where the pointer was lifted.
    if (last && local.distanceTo(last) < gap && index < samples.length - 1) return;
    last = local;
    path.push(local.toArray());
    normals.push(new THREE.Vector3(sample.normal.x, sample.normal.y, sample.normal.z).transformDirection(inverse).toArray());
    diameters.push(usePressure ? pressureDiameter(settings.diameter, sample.pressure ?? 1) : settings.diameter);
  });
  return normalizePaintStroke({
    mode: "brush",
    ...(settings.erase ? {} : { color: settings.color }),
    size: size3(shape),
    diameter: settings.diameter,
    path,
    normals,
    ...(usePressure ? { diameters } : {}),
    ball: settings.ball,
  });
}

/**
 * The outward normal of the body's surface nearest to a point in the world, for a stroke given only a point
 * (the MCP tool); null when the point is further from the body than a stroke would look for it.
 */
export function paintSurfaceNormalAt(shape: WorkplaneShape, point: THREE.Vector3Like): THREE.Vector3 | null {
  const matrix = paintBodyMatrix(shape);
  const local = new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(matrix.clone().invert());
  const mesh = paintBaseMesh(shape);
  const triangle = new THREE.Triangle();
  const closest = new THREE.Vector3();
  let best: THREE.Vector3 | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  const box = new THREE.Box3();
  // Corners reused for every face (Triangle.set copies them), not three new vectors per face (Antigravity round 40, point 22).
  const cornerA = new THREE.Vector3();
  const cornerB = new THREE.Vector3();
  const cornerC = new THREE.Vector3();
  mesh.faces.forEach(([a, b, c]) => {
    triangle.set(cornerA.fromArray(mesh.vertices[a]), cornerB.fromArray(mesh.vertices[b]), cornerC.fromArray(mesh.vertices[c]));
    box.expandByPoint(triangle.a).expandByPoint(triangle.b).expandByPoint(triangle.c);
    if (triangle.getArea() < 1e-12) return;
    const distance = triangle.closestPointToPoint(local, closest).distanceTo(local);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = triangle.getNormal(new THREE.Vector3());
    }
  });
  const found = best as THREE.Vector3 | null;
  if (!found || bestDistance > PAINT_SEED_REACH + PAINT_SEED_SHARE * box.getSize(new THREE.Vector3()).length()) return null;
  // The body's own mesh faces outwards; a mirror in the placement turns the normal with it.
  return found.transformDirection(matrix);
}

/** The sides a flat view can look from, as the MCP tool takes a lasso. */
export const PAINT_VIEW_SIDES = ["top", "bottom", "front", "back", "left", "right"] as const;
export type PaintViewSide = (typeof PAINT_VIEW_SIDES)[number];

/**
 * A lasso drawn in a flat view from one side (the MCP tool): the outline's points are in millimetres along the
 * world's two axes across that view - x and z (positive towards the front) from the top or the bottom, x and the
 * height from the front or the back, z and the height from the left or the right.
 */
export function paintSideLasso(side: PaintViewSide, points: ReadonlyArray<[number, number]>): { view: PaintLassoView; outline: Array<[number, number]> } {
  const axes: Record<PaintViewSide, { forward: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; across: [THREE.Vector3, THREE.Vector3] }> = {
    top: { forward: new THREE.Vector3(0, -1, 0), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 0, -1), across: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)] },
    bottom: { forward: new THREE.Vector3(0, 1, 0), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 0, 1), across: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)] },
    front: { forward: new THREE.Vector3(0, 0, -1), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0), across: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)] },
    back: { forward: new THREE.Vector3(0, 0, 1), right: new THREE.Vector3(-1, 0, 0), up: new THREE.Vector3(0, 1, 0), across: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)] },
    left: { forward: new THREE.Vector3(1, 0, 0), right: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0), across: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)] },
    right: { forward: new THREE.Vector3(-1, 0, 0), right: new THREE.Vector3(0, 0, -1), up: new THREE.Vector3(0, 1, 0), across: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)] },
  };
  const { forward, right, up, across } = axes[side];
  const outline = points.map(([a, b]): [number, number] => {
    const point = across[0].clone().multiplyScalar(a).addScaledVector(across[1], b);
    return [point.dot(right), point.dot(up)];
  });
  return { view: { origin: new THREE.Vector3(), right, up, forward, perspective: false }, outline };
}

/** Where the eye was for a lasso, in the world: its position (or a point on the line of sight for a flat view) and its axes. */
export type PaintLassoView = {
  origin: THREE.Vector3Like;
  right: THREE.Vector3Like;
  up: THREE.Vector3Like;
  forward: THREE.Vector3Like;
  perspective: boolean;
  /** Part of the design was cut away in the view (the section or the layer view): what hides what is not told from the bodies then. */
  cutAway?: boolean;
};

/** A lasso stroke from the shape drawn on the screen (see PaintStroke.outline for its units) and the view it was drawn in. */
export function paintLassoStroke(shape: WorkplaneShape, view: PaintLassoView, outline: ReadonlyArray<[number, number]>, settings: PaintToolSettings): PaintStroke | null {
  const inverse = paintBodyMatrix(shape).invert();
  const toLocal = (value: THREE.Vector3Like) => new THREE.Vector3(value.x, value.y, value.z);
  return normalizePaintStroke({
    mode: "lasso",
    ...(settings.erase ? {} : { color: settings.color }),
    size: size3(shape),
    origin: toLocal(view.origin).applyMatrix4(inverse).toArray(),
    right: toLocal(view.right).transformDirection(inverse).toArray(),
    up: toLocal(view.up).transformDirection(inverse).toArray(),
    forward: toLocal(view.forward).transformDirection(inverse).toArray(),
    perspective: view.perspective,
    outline,
  });
}

/**
 * A body's strokes moved into the frame of another body standing where it stands: a group cut into one body
 * that is built again (its parts changed in an open group) has a frame of its own, standing on its new lowest
 * point. Each stroke goes through the world, as it lies on the old body now, and keeps the new body's size.
 * The stretch the body had since a stroke was made is taken into its widths too, as paintMeshWithStrokes
 * stretches the stroke's volume with the body: else a resized body built anew had its paint narrow again.
 *
 * Faces read from a file go over whole here; withRebasedPaint cuts their edges into the new body's mesh as well.
 */
export function rebasePaintStrokes(strokes: readonly PaintStroke[], from: WorkplaneShape, to: WorkplaneShape): PaintStroke[] {
  return rebasedPaint(strokes, from, to, 0).paint;
}

/**
 * `to` with the paint of `from` (rebasePaintStrokes), its mesh divided where the edge of a colour read from a file runs
 * through one of its faces: a body hollowed, rounded or resized has large triangles on its flat sides, and paint that can
 * only name whole faces lost a patch smaller than one of them, or ran over half the side (facePaintCut.ts). For a
 * `preview` only where that is quick; withPaintFinished does the rest when it is applied.
 */
export function withRebasedPaint(from: WorkplaneShape, to: WorkplaneShape, preview = false): WorkplaneShape {
  const { paint, importedMesh, tooLong } = rebasedPaint(from.paint ?? [], from, to, preview ? PAINT_CUT_PREVIEW_TIME : PAINT_CUT_TIME);
  if (preview && tooLong && to.importedMesh) uncutPreviews.add(to.importedMesh);
  return { ...to, ...(importedMesh ? { importedMesh } : {}), paint };
}

/** The meshes of previews the paint of which was laid on whole faces, to save time. */
const uncutPreviews = new WeakSet<object>();

/** A preview (withRebasedPaint) of `from` as the finished body: divided along its paint now, if that was put off. */
export function withPaintFinished(from: WorkplaneShape, preview: WorkplaneShape): WorkplaneShape {
  return preview.importedMesh && uncutPreviews.has(preview.importedMesh) ? withRebasedPaint(from, preview) : preview;
}

type ImportedMesh = NonNullable<WorkplaneShape["importedMesh"]>;

function rebasedPaint(strokes: readonly PaintStroke[], from: WorkplaneShape, to: WorkplaneShape, cutTime: number): { paint: PaintStroke[]; importedMesh: ImportedMesh | null; tooLong: boolean } {
  let importedMesh: ImportedMesh | null = null;
  let tooLong = false;
  const into = paintBodyMatrix(to).invert().multiply(paintBodyMatrix(from));
  const size = size3(from);
  // Faces read from a file name faces of the old mesh: they go over by where those faces lie, all at the place of the
  // first of them (they come before every stroke that cuts, see paintMeshWithStrokes).
  let faceStrokes: PaintStroke[] | null = null;
  const paint = strokes.flatMap((stroke) => {
    if (stroke.mode === "faces") {
      if (faceStrokes) return [];
      const moved = rebasedFaceStrokes(strokes, from, to, into, cutTime);
      importedMesh = moved.importedMesh;
      tooLong = moved.tooLong;
      faceStrokes = moved.strokes;
      return faceStrokes;
    }
    if (!stroke.size.every((entry) => Number.isFinite(entry) && entry > 0)) return [];
    const stretch = new THREE.Vector3(size[0] / stroke.size[0], size[1] / stroke.size[1], size[2] / stroke.size[2]);
    const point = (value: PaintVec3 | undefined) => (value ? new THREE.Vector3(...value).multiply(stretch).applyMatrix4(into).toArray() : undefined);
    const along = (value: PaintVec3 | undefined) => (value ? new THREE.Vector3(...value).multiply(stretch).transformDirection(into).toArray() : undefined);
    const normal = stroke.normal ? new THREE.Vector3(...stroke.normal).divide(stretch).transformDirection(into).toArray() : undefined;
    // A lasso seen at a slant on a stretched body is seen along new directions that no longer stand square on each other.
    const lasso = stretchedLassoFrame(stroke, stretch);
    const turn = (value: THREE.Vector3) => value.clone().transformDirection(into).toArray();
    const moved = normalizePaintStroke({
      ...stroke,
      ...stretchedPaintWidths(stroke, stretch),
      // A stroke that smooths keeps its lengths, and what leads from the new body's frame back to its own.
      ...(stroke.mode === "smooth" ? { metric: smoothMetricInto(stroke, stretch, into) } : {}),
      size: size3(to),
      point: point(stroke.point),
      normal,
      origin: point(stroke.origin),
      right: lasso ? turn(lasso.right) : along(stroke.right),
      up: lasso ? turn(lasso.up) : along(stroke.up),
      forward: lasso ? turn(lasso.forward) : along(stroke.forward),
      ...(lasso ? { outline: lasso.outline } : {}),
      path: stroke.path?.map((entry) => point(entry)),
      normals: stroke.normals?.map((entry) => new THREE.Vector3(...entry).divide(stretch).transformDirection(into).toArray()),
    });
    return moved ? [moved] : [];
  });
  return { paint, importedMesh, tooLong };
}

/**
 * What takes the frame of a body built anew to the frame a stroke that smooths was made in: back through `into` (the old
 * body's frame to the new one's), back through the `stretch` the old body had since the stroke was made, and on through
 * what the stroke carried already. Row by row, as the stroke keeps it.
 */
function smoothMetricInto(stroke: PaintStroke, stretch: THREE.Vector3, into: THREE.Matrix4): number[] {
  const carried = stroke.metric?.length === 9 ? new THREE.Matrix3().fromArray(stroke.metric).transpose() : new THREE.Matrix3();
  const unstretched = new THREE.Matrix3().set(1 / stretch.x, 0, 0, 0, 1 / stretch.y, 0, 0, 0, 1 / stretch.z);
  const turnedBack = new THREE.Matrix3().setFromMatrix4(into).invert();
  return carried.multiply(unstretched).multiply(turnedBack).transpose().toArray();
}

/**
 * The strokes of faces read from a file (see paint.ts) moved onto another body: each face of the new body's mesh that
 * lies on a painted face of the old one, as `into` takes the old frame to the new, takes its colour (colorsOfFacesBelow),
 * and the faces of each colour become a stroke again, in the order the colours came. The old mesh's paint is that of
 * these strokes alone, laid in order; one made for a mesh of another number of faces is left out, as it finds nothing.
 * With a `cutTime` (ms) the new body's own mesh is divided along the edges of the colours first (cutAlongFacePaint), and
 * given back; not without the kernel, for a mesh it could not close again, for one the paint's edges do not run through,
 * or where it would take longer (`tooLong`).
 */
function rebasedFaceStrokes(strokes: readonly PaintStroke[], from: WorkplaneShape, to: WorkplaneShape, into: THREE.Matrix4, cutTime: number): { strokes: PaintStroke[]; importedMesh: ImportedMesh | null; tooLong: boolean } {
  const old = paintBaseMesh(from);
  const colors: (string | null)[] = new Array(old.faces.length).fill(null);
  const order: string[] = [];
  let twisted: number[] | null | undefined;
  const bands = () => (twisted === undefined ? (twisted = from.importedMesh && old.faces.length !== from.importedMesh.triangleCount ? twistedFaceSources(from) : null) : twisted);
  for (const stroke of strokes) {
    const count = stroke.faceCount;
    if (stroke.mode !== "faces" || !stroke.faces || count === undefined) continue;
    const color = stroke.color ? stroke.color.toLowerCase() : null;
    if (count === old.faces.length) {
      if (color && !order.includes(color)) order.push(color);
      for (let at = 0; at + 1 < stroke.faces.length; at += 2) colors.fill(color, stroke.faces[at], stroke.faces[at] + stroke.faces[at + 1]);
      continue;
    }
    const map = from.importedMesh && count === from.importedMesh.triangleCount ? bands() : null;
    if (!map || map.length !== old.faces.length) continue;
    if (color && !order.includes(color)) order.push(color);
    const named = new Uint8Array(count);
    for (let at = 0; at + 1 < stroke.faces.length; at += 2) named.fill(1, stroke.faces[at], stroke.faces[at] + stroke.faces[at + 1]);
    for (let face = 0; face < map.length; face += 1) if (named[map[face]]) colors[face] = color;
  }
  if (!colors.some(Boolean)) return { strokes: [], importedMesh: null, tooLong: false };
  // Mirrored on the way, the faces are turned back so they still face out.
  const flipped = into.determinant() < 0;
  const point = new THREE.Vector3();
  const placed: MeshData = {
    name: old.name,
    vertices: old.vertices.map(([x, y, z]) => point.set(x, y, z).applyMatrix4(into).toArray() as Vec3),
    faces: old.faces.map(([a, b, c]) => (flipped ? [a, c, b] : [a, b, c]) as [number, number, number]),
  };
  const target = paintBaseMesh(to);
  const tree = paintedFaceTree(placed);
  // A round wall built anew by the kernel, or going back from there to the mesh it was made of, has facets of its own, up
  // to the rises of the arc over both facets from the old ones.
  const rises = to.cadBrep || from.cadBrep ? { mesh: facetRises(target), painted: facetRises(placed) } : null;
  const steepest = rises ? rises.painted.rise.reduce((most, rise) => Math.max(most, rise), 0) : 0;
  // Going back to a mesh without an exact body there is no new surface to tell apart.
  const onWall = rises && to.cadBrep ? facetsOnWall(target, rises.painted, tree.bvh) : null;
  const reachOf = (face: number, oldFace: number | null) => {
    const rise = rises?.mesh.rise[face] ?? 0;
    const other = oldFace === null ? steepest : rises?.painted.rise[oldFace] ?? 0;
    return PAINT_TRANSFER_REACH + (rise > 0 && other > 0 && (!onWall || onWall(face)) ? Math.min(PAINT_ROUND_REACH, rise + other) : 0);
  };
  let found: (string | null | undefined)[];
  let cut: PaintCutMesh | null = null;
  let tooLong = false;
  try {
    const below = colorsOfFacesBelow(target, placed, colors.map((_, face) => face), tree.bvh, reachOf);
    found = below.map((face) => (face === undefined ? undefined : colors[face]));
    const runtime = cutTime > 0 ? loadedManifoldRuntime() : null;
    // Only a mesh of the body's own can be divided, its faces those of paintBaseMesh one after the other.
    if (runtime && to.kind === "mesh" && to.importedMesh && to.importedMesh.positions.length === target.faces.length * 9) {
      try {
        const made = cutAlongFacePaint(runtime, target, placed, colors, below, tree.bvh, reachOf, cutTime);
        tooLong = made === "tooLong";
        cut = made === "tooLong" ? null : made;
      } catch (error) {
        noteManifoldFault(error);
        // The kernel gave up: whole faces, as without it.
      }
    }
  } finally {
    tree.dispose();
  }
  let importedMesh: ImportedMesh | null = null;
  let faceCount = target.faces.length;
  if (cut) {
    importedMesh = dividedImportedMesh(to.importedMesh!, target, cut);
    faceCount = importedMesh.triangleCount;
    found = cut.colors;
  } else if (to.importedMesh && target.faces.length !== to.importedMesh.triangleCount) {
    const toBands = twistedFaceSources(to);
    if (toBands && toBands.length === target.faces.length) {
      const ofMesh = new Array<string | null | undefined>(to.importedMesh.triangleCount).fill(undefined);
      let uniform = true;
      for (let face = 0; face < toBands.length; face += 1) {
        const src = toBands[face];
        const color = found[face] ?? null;
        if (ofMesh[src] === undefined) ofMesh[src] = color;
        else if (ofMesh[src] !== color) {
          uniform = false;
          break;
        }
      }
      if (uniform) {
        found = ofMesh;
        faceCount = to.importedMesh.triangleCount;
      }
    }
  }
  const made = order.flatMap((color) => {
    const faces: number[] = [];
    found.forEach((entry, face) => {
      if (entry === color) faces.push(face);
    });
    const stroke = faces.length ? normalizePaintStroke({ mode: "faces", color, size: size3(to), faceCount, faces: paintFaceRuns(faces) }) : null;
    return stroke ? [stroke] : [];
  });
  return { strokes: made, importedMesh, tooLong };
}

/**
 * Whether a face of `mesh` can be a facet of the old round wall and not of a new surface beside it, a fillet: a wall round
 * one way only, a cylinder's or a cone's, never leans along the direction it does not bend in, a fillet on its end does.
 */
function facetsOnWall(mesh: MeshData, old: FacetRises, bvh: MeshBVH) {
  const known = new Int8Array(mesh.faces.length);
  const triangle = new THREE.Triangle();
  const middle = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  return (face: number) => {
    if (!known[face]) {
      const [a, b, c] = mesh.faces[face];
      triangle.a.fromArray(mesh.vertices[a]);
      triangle.b.fromArray(mesh.vertices[b]);
      triangle.c.fromArray(mesh.vertices[c]);
      const axis = bvh.closestPointToPoint(triangle.getMidpoint(middle), hit, 0, PAINT_TRANSFER_REACH + PAINT_ROUND_REACH) ? old.axis[hit.faceIndex] : null;
      known[face] = axis && Math.abs(triangle.getNormal(normal).dot(axis)) > WALL_LEAN ? -1 : 1;
    }
    return known[face] > 0;
  };
}

/**
 * A body's own mesh with its faces divided as `cut` has them (`target`: that mesh as paintBaseMesh gives it, three corners
 * of its own to each face): every new corner lies in the mesh's own frame and size where it lies in its face, one corner
 * at one place for all the faces it belongs to, and the normals run on across a face.
 */
export function dividedImportedMesh(mesh: ImportedMesh, target: MeshData, cut: PaintCutMesh): ImportedMesh {
  const cornerCount = cut.positions.length / 3;
  const placed = new Float64Array(cornerCount * 3);
  const done = new Uint8Array(cornerCount);
  const normals = mesh.normals?.length === mesh.positions.length ? mesh.normals : null;
  const positions: number[] = [];
  const newNormals: number[] = [];
  const point = new THREE.Vector3();
  const share = new THREE.Vector3();
  const triangle = new THREE.Triangle();
  const mixed = (values: readonly number[], face: number, axis: number) => (
    values[face * 9 + axis] * share.x + values[face * 9 + 3 + axis] * share.y + values[face * 9 + 6 + axis] * share.z
  );
  cut.source.forEach((face, at) => {
    const [a, b, c] = target.faces[face];
    triangle.a.fromArray(target.vertices[a]);
    triangle.b.fromArray(target.vertices[b]);
    triangle.c.fromArray(target.vertices[c]);
    for (let side = 0; side < 3; side += 1) {
      const corner = cut.faces[at * 3 + side];
      point.fromArray(cut.positions, corner * 3);
      if (!triangle.getBarycoord(point, share)) share.set(side === 0 ? 1 : 0, side === 1 ? 1 : 0, side === 2 ? 1 : 0);
      if (!done[corner]) {
        done[corner] = 1;
        const own = cut.corners[corner];
        for (let axis = 0; axis < 3; axis += 1) placed[corner * 3 + axis] = own >= 0 ? mesh.positions[own * 3 + axis] : mixed(mesh.positions, face, axis);
      }
      positions.push(placed[corner * 3], placed[corner * 3 + 1], placed[corner * 3 + 2]);
      if (!normals) continue;
      point.set(mixed(normals, face, 0), mixed(normals, face, 1), mixed(normals, face, 2)).normalize();
      newNormals.push(point.x, point.y, point.z);
    }
  });
  // The mesh is no longer the one of a file kept with the design, so it is saved itself (as withSlicerPaint has it).
  return { ...mesh, positions, normals: normals ? newNormals : undefined, triangleCount: positions.length / 9, partTriangleCounts: undefined, storageResourceId: undefined, sourceFormat: "json" };
}

/**
 * A stroke's widths as the body's `stretch` draws them (its volume is stretched with the body, paintMeshWithStrokes),
 * for a stroke that is to keep them with no stretch of its own: a band's height along its normal, a brush line's width
 * across the line on the surface (brushWidthFactor); a lasso's outline goes with its view (stretchedLassoFrame). A circle's patch and a ball become an ellipse under a stretch that is not the same on every axis; they
 * keep a round one of the same area on the surface. Nothing changes without a stretch.
 */
function stretchedPaintWidths(stroke: PaintStroke, stretch: THREE.Vector3): Partial<PaintStroke> {
  if (Math.abs(stretch.x - 1) < 1e-9 && Math.abs(stretch.y - 1) < 1e-9 && Math.abs(stretch.z - 1) < 1e-9) return {};
  // A unit normal's surface is stretched in area by det(S)·|S⁻¹n|; a round patch on it keeps that area.
  const surface = (value: PaintVec3) => Math.sqrt(stretch.x * stretch.y * stretch.z * new THREE.Vector3(...value).normalize().divide(stretch).length());
  if (stroke.mode === "height" && stroke.normal && stroke.band !== undefined) {
    // The slab between two planes across n stands 1/|S⁻¹n| times as far apart once stretched.
    return { band: stroke.band / new THREE.Vector3(...stroke.normal).normalize().divide(stretch).length() };
  }
  if (stroke.mode === "circle" && stroke.normal && stroke.diameter !== undefined) return { diameter: stroke.diameter * surface(stroke.normal) };
  if (stroke.mode === "brush" && stroke.path?.length) {
    const path = stroke.path.map((entry) => new THREE.Vector3(...entry));
    const tangent = new THREE.Vector3();
    const factors = path.map((_, index) => {
      const normal = stroke.normals?.[index];
      if (!normal) return Math.cbrt(stretch.x * stretch.y * stretch.z);
      tangent.subVectors(path[Math.min(index + 1, path.length - 1)], path[Math.max(index - 1, 0)]);
      return brushWidthFactor(new THREE.Vector3(...normal), tangent, stretch) ?? surface(normal);
    });
    const widths = path.map((_, index) => brushDiameter(stroke, index) * factors[index]);
    const mean = factors.reduce((sum, factor) => sum + factor, 0) / factors.length;
    const even = factors.every((factor) => Math.abs(factor - factors[0]) < 1e-6);
    return {
      diameter: (stroke.diameter ?? 0) * (even ? factors[0] : mean),
      ...(stroke.diameters || !even ? { diameters: widths } : {}),
    };
  }
  return {};
}

/**
 * What a stroke that smooths the borders asks of paintSmooth.ts, in the stroke's own frame (the body at the size it had
 * when the stroke was made, smoothedInStrokeFrame): its strength and its angle, and where the brush went.
 */
function smoothOptions(stroke: PaintStroke, metric: THREE.Matrix3 | null): PaintSmoothOptions {
  const options: PaintSmoothOptions = { strength: stroke.strength ?? 0, angle: stroke.angle ?? 0 };
  if (!stroke.path?.length) return options;
  // Within the brush fully, and less and less over the last fifth of its radius, so the line has no kink where the brush ended.
  const path = stroke.path.map((entry) => (metric ? new THREE.Vector3(...entry).applyMatrix3(metric) : new THREE.Vector3(...entry)));
  const radius = (stroke.diameter ?? 0) / 2;
  const { boxes, all } = stretchBoxes(path, path.map(() => radius));
  const point = new THREE.Vector3();
  const closest = new THREE.Vector3();
  const segment = new THREE.Line3();
  options.weight = (x, y, z) => {
    point.set(x, y, z);
    if (outsideBox(all, 0, point)) return 0;
    let nearest = Number.POSITIVE_INFINITY;
    if (path.length === 1) nearest = point.distanceTo(path[0]);
    for (let index = 0; index + 1 < path.length; index += 1) {
      if (outsideBox(boxes, index * 6, point)) continue;
      segment.set(path[index], path[index + 1]);
      nearest = Math.min(nearest, segment.closestPointToPoint(point, true, closest).distanceTo(point));
    }
    if (nearest >= radius) return 0;
    const share = (radius - nearest) / (radius * 0.2);
    return share >= 1 ? 1 : share * share * (3 - 2 * share);
  };
  return options;
}

/**
 * The borders of `mesh` smoothed as a stroke asks, on a body stretched by `stretch` since the stroke was made. The
 * borders are smoothed as they were at the stroke's own size and stretched with the body afterwards: a body made twice
 * as wide has its smoothed borders twice as wide too, not smoothed anew by another measure. A line laid into a face
 * stays in it under any stretch, so the mesh is as sound either way.
 */
function smoothedInStrokeFrame(mesh: WorkMesh, neighbours: FaceNeighbours, stroke: PaintStroke, stretch: THREE.Vector3): PaintSmoothResult | null {
  // A stroke taken over to a body built anew carries what leads back to the frame it was made in (rebasedPaint).
  const metric = stroke.metric?.length === 9 ? new THREE.Matrix3().fromArray(stroke.metric).transpose() : null;
  const options = smoothOptions(stroke, metric);
  const plain = Math.abs(stretch.x - 1) < 1e-9 && Math.abs(stretch.y - 1) < 1e-9 && Math.abs(stretch.z - 1) < 1e-9;
  if (plain && !metric) return smoothPaintBorders(mesh, neighbours, options);
  // From the body as it is to the stroke's frame, and back.
  const into = (metric ?? new THREE.Matrix3()).clone().multiply(new THREE.Matrix3().set(1 / stretch.x, 0, 0, 0, 1 / stretch.y, 0, 0, 0, 1 / stretch.z));
  const back = into.clone().invert();
  const moved = (positions: number[], by: THREE.Matrix3) => {
    const e = by.elements;
    const out = new Array<number>(positions.length);
    for (let index = 0; index < positions.length; index += 3) {
      const x = positions[index], y = positions[index + 1], z = positions[index + 2];
      out[index] = e[0] * x + e[3] * y + e[6] * z;
      out[index + 1] = e[1] * x + e[4] * y + e[7] * z;
      out[index + 2] = e[2] * x + e[5] * y + e[8] * z;
    }
    return out;
  };
  const smoothed = smoothPaintBorders({ ...mesh, positions: moved(mesh.positions, into) }, neighbours, options);
  if (!smoothed) return null;
  return { ...smoothed, mesh: { ...smoothed.mesh, positions: moved(smoothed.mesh.positions, back) } };
}

/**
 * How much wider a brush line is across itself once its body is stretched, at a point with this surface normal where
 * the line runs along `tangent` (both in the stroke's frame). The width w = n × t lies on the surface across the line;
 * stretched, S·w no longer stands square on the stretched line S·t, and the line is as wide as the part of S·w across
 * it: |S·t × S·w| / |S·t|. Null where the line runs nowhere on the surface (a single point, or straight along n).
 */
export function brushWidthFactor(normal: THREE.Vector3, tangent: THREE.Vector3, stretch: THREE.Vector3): number | null {
  const n = normal.clone().normalize();
  const along = tangent.clone().addScaledVector(n, -tangent.dot(n));
  if (n.lengthSq() < 1e-12 || along.lengthSq() < 1e-12) return null;
  along.normalize();
  const width = n.clone().cross(along);
  const line = along.multiply(stretch);
  return line.clone().cross(width.multiply(stretch)).length() / line.length();
}

/**
 * A lasso's view of its body once the body is `stretch`ed, for a stroke that is to paint the same with no stretch of
 * its own: the stretch tilts the view's right, up and forward away from square, so a new square frame is built round
 * the stretched line of sight, and each corner of the outline is taken where its line of sight (stretched with the
 * body) crosses that frame's plane (1 mm in front of the eye in perspective; straight along the line of sight
 * otherwise). Directions in the stretched frame, of length 1. Null without a stretch or for no lasso.
 */
export function stretchedLassoFrame(stroke: PaintStroke, stretch: THREE.Vector3) {
  if (stroke.mode !== "lasso" || !stroke.outline || !stroke.right || !stroke.up || !stroke.forward) return null;
  if (Math.abs(stretch.x - 1) < 1e-9 && Math.abs(stretch.y - 1) < 1e-9 && Math.abs(stretch.z - 1) < 1e-9) return null;
  const right = new THREE.Vector3(...stroke.right).normalize().multiply(stretch);
  const up = new THREE.Vector3(...stroke.up).normalize().multiply(stretch);
  const baseForward = new THREE.Vector3(...stroke.forward).normalize();
  const look = baseForward.clone().multiply(stretch);
  const project = (forward: THREE.Vector3) => {
    // Square again round the line of sight, turned as the old right and up were.
    const across = right.clone().addScaledVector(forward, -right.dot(forward));
    if (across.lengthSq() < 1e-12) return null;
    across.normalize();
    const high = up.clone().addScaledVector(forward, -up.dot(forward)).addScaledVector(across, -up.dot(across));
    if (high.lengthSq() < 1e-12) return null;
    high.normalize();
    const ray = new THREE.Vector3();
    const outline: Array<[number, number]> = [];
    for (const [x, y] of stroke.outline!) {
      ray.copy(right).multiplyScalar(x).addScaledVector(up, y);
      if (stroke.perspective) {
        ray.add(look);
        const depth = ray.dot(forward);
        if (depth <= 1e-9) return null;
        ray.divideScalar(depth);
      }
      outline.push([ray.dot(across), ray.dot(high)]);
    }
    return { right: across, up: high, forward, outline };
  };
  const primary = project(look.clone().normalize());
  if (primary || !stroke.perspective) return primary;
  // A wide perspective outline under a strong non-uniform stretch can lean past 90° from S·forward even though every
  // stretched ray S·r still lies in front of the stretched image plane normal S⁻¹·forward ((S·r)·(S⁻¹·f) = r·f = 1 > 0).
  const planeNormal = baseForward.clone().divide(stretch);
  return planeNormal.lengthSq() < 1e-12 ? null : project(planeNormal.normalize());
}

function faceNormals(mesh: WorkMesh) {
  const count = mesh.faces.length / 3;
  const normals = new Float64Array(count * 3);
  const p = mesh.positions;
  for (let face = 0; face < count; face += 1) {
    const a = mesh.faces[face * 3] * 3;
    const b = mesh.faces[face * 3 + 1] * 3;
    const c = mesh.faces[face * 3 + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length > 1e-14) {
      normals[face * 3] = nx / length;
      normals[face * 3 + 1] = ny / length;
      normals[face * 3 + 2] = nz / length;
    }
  }
  return normals;
}

function centroid(mesh: WorkMesh, face: number, target: THREE.Vector3) {
  const p = mesh.positions;
  const a = mesh.faces[face * 3] * 3;
  const b = mesh.faces[face * 3 + 1] * 3;
  const c = mesh.faces[face * 3 + 2] * 3;
  return target.set((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
}

/**
 * For each face, the faces across its three edges (-1 where there is none). With `only`, the faces in it alone are looked
 * at, and of their neighbours those in it: for a spread that stays within them, on a closed mesh, where every edge runs
 * each way once, so no face left out could have taken an edge's place.
 */
function faceNeighbours(mesh: WorkMesh, only?: Uint8Array, onlyList?: Int32Array) {
  const count = mesh.faces.length / 3;
  if (!only && !onlyList) {
    const { faces } = mesh;
    const sorted = sortedEdges(faces, mesh.positions.length / 3);
    if (sorted) {
      const neighbours = new Int32Array(faces.length);
      for (let at = 0; at < faces.length; at += 1) {
        const across = sorted.find(faces[at % 3 === 2 ? at - 2 : at + 1], faces[at]);
        neighbours[at] = across < 0 ? -1 : (across - (across % 3)) / 3;
      }
      return neighbours;
    }
  }
  let taken = count;
  if (onlyList) {
    taken = onlyList.length;
  } else if (only) {
    taken = 0;
    for (let face = 0; face < count; face += 1) if (only[face]) taken += 1;
  }
  // The face at each edge the way it runs, in a flat table; where two faces run an edge the same way, the later one stays.
  const edges = new DirectedEdgeTable(taken * 3);
  const faceAt = new Int32Array(edges.capacity);
  const total = onlyList ? onlyList.length : count;
  for (let at = 0; at < total; at += 1) {
    const face = onlyList ? onlyList[at] : at;
    if (!onlyList && only && !only[face]) continue;
    for (let corner = 0; corner < 3; corner += 1) faceAt[edges.slot(mesh.faces[face * 3 + corner], mesh.faces[face * 3 + ((corner + 1) % 3)])] = face;
  }
  const neighbours = new Int32Array(count * 3).fill(-1);
  for (let at = 0; at < total; at += 1) {
    const face = onlyList ? onlyList[at] : at;
    if (!onlyList && only && !only[face]) continue;
    for (let corner = 0; corner < 3; corner += 1) {
      const across = edges.find(mesh.faces[face * 3 + ((corner + 1) % 3)], mesh.faces[face * 3 + corner]);
      if (across >= 0) neighbours[face * 3 + corner] = faceAt[across];
    }
  }
  return neighbours;
}

function bounds(mesh: WorkMesh) {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let index = 0; index < mesh.positions.length; index += 3) box.expandByPoint(point.set(mesh.positions[index], mesh.positions[index + 1], mesh.positions[index + 2]));
  return box;
}

/**
 * The face a stroke's point lies on: the nearest one to it whose normal is within 60° of the stroke's,
 * as long as it is near enough to be the same surface. Faces in `only` alone count when it is given.
 */
function seedFace(mesh: WorkMesh, normals: Float64Array, point: THREE.Vector3, normal: THREE.Vector3, reach: number, only?: Uint8Array, onlyList?: Int32Array) {
  const triangle = new THREE.Triangle();
  const closest = new THREE.Vector3();
  const p = mesh.positions;
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestFacing = -2;
  const pointSize = Math.abs(point.x) + Math.abs(point.y) + Math.abs(point.z);
  // `onlyList`: the faces of `only` in rising order, so a mesh of which few faces count is not walked whole for each seed.
  const total = onlyList ? onlyList.length : mesh.faces.length / 3;
  for (let at = 0; at < total; at += 1) {
    const face = onlyList ? onlyList[at] : at;
    if (!onlyList && only && !only[face]) continue;
    const facing = normals[face * 3] * normal.x + normals[face * 3 + 1] * normal.y + normals[face * 3 + 2] * normal.z;
    if (facing < 0.5) continue;
    const a = mesh.faces[face * 3] * 3;
    const b = mesh.faces[face * 3 + 1] * 3;
    const c = mesh.faces[face * 3 + 2] * 3;
    if (bestDistance < Number.POSITIVE_INFINITY) {
      // A face whose box lies further from the point than the best so far and its tolerance changes nothing below: it is
      // left out without looking for its closest point (a brush line asks for up to PAINT_BRUSH_SEEDS faces of a large mesh).
      const lowX = Math.min(p[a], p[b], p[c]), highX = Math.max(p[a], p[b], p[c]);
      const lowY = Math.min(p[a + 1], p[b + 1], p[c + 1]), highY = Math.max(p[a + 1], p[b + 1], p[c + 1]);
      const lowZ = Math.min(p[a + 2], p[b + 2], p[c + 2]), highZ = Math.max(p[a + 2], p[b + 2], p[c + 2]);
      const gapX = point.x < lowX ? lowX - point.x : point.x > highX ? point.x - highX : 0;
      const gapY = point.y < lowY ? lowY - point.y : point.y > highY ? point.y - highY : 0;
      const gapZ = point.z < lowZ ? lowZ - point.z : point.z > highZ ? point.z - highZ : 0;
      // A little more than the tolerance, so the rounding of the closest point leaves no face out; the test itself is as before.
      const slack = (1 + pointSize + Math.abs(lowX) + Math.abs(highX) + Math.abs(lowY) + Math.abs(highY) + Math.abs(lowZ) + Math.abs(highZ)) * 1e-12;
      const bound = bestDistance + 1e-7 + slack;
      if (gapX * gapX + gapY * gapY + gapZ * gapZ > bound * bound * (1 + 1e-12)) continue;
    }
    triangle.a.set(p[a], p[a + 1], p[a + 2]);
    triangle.b.set(p[b], p[b + 1], p[b + 2]);
    triangle.c.set(p[c], p[c + 1], p[c + 2]);
    const distance = triangle.closestPointToPoint(point, closest).distanceTo(point);
    if (distance < bestDistance - 1e-7 || (distance <= bestDistance + 1e-7 && facing > bestFacing)) {
      best = face;
      bestDistance = Math.min(distance, bestDistance);
      bestFacing = facing;
    }
  }
  return best >= 0 && bestDistance <= reach ? best : -1;
}

/** Uniform 3D cell grid of a large mesh's faces, so seedFace checks only nearby cells instead of scanning every face. */
type FillGrid = {
  minX: number; minY: number; minZ: number;
  invX: number; invY: number; invZ: number;
  nx: number; ny: number; nz: number;
  maxCoord: number;
  offsets: Int32Array;
  faces: Int32Array;
  overflow: Int32Array;
  seen: Uint32Array;
  stamp: number;
};

const FILL_GRID_MIN_FACES = 4096;
const FILL_GRID_MAX_CELLS_PER_FACE = 64;

function buildFillGrid(mesh: WorkMesh, box: THREE.Box3): FillGrid | null {
  const count = mesh.faces.length / 3;
  if (count < FILL_GRID_MIN_FACES || box.isEmpty()) return null;
  const minX = box.min.x, minY = box.min.y, minZ = box.min.z;
  const spanX = box.max.x - minX, spanY = box.max.y - minY, spanZ = box.max.z - minZ;
  const maxSpan = Math.max(spanX, spanY, spanZ);
  if (!(maxSpan > 0)) return null;
  const base = Math.min(48, Math.max(1, Math.round(Math.cbrt(count / 16))));
  const nx = spanX > 1e-6 ? Math.max(1, Math.min(48, Math.round(base * (spanX / maxSpan)))) : 1;
  const ny = spanY > 1e-6 ? Math.max(1, Math.min(48, Math.round(base * (spanY / maxSpan)))) : 1;
  const nz = spanZ > 1e-6 ? Math.max(1, Math.min(48, Math.round(base * (spanZ / maxSpan)))) : 1;
  const invX = spanX > 1e-6 ? nx / spanX : 0;
  const invY = spanY > 1e-6 ? ny / spanY : 0;
  const invZ = spanZ > 1e-6 ? nz / spanZ : 0;
  const totalCells = nx * ny * nz;
  const counts = new Int32Array(totalCells);
  const p = mesh.positions;
  const f = mesh.faces;
  let overflowCount = 0;
  const cellIndex = (v: number, min: number, inv: number, n: number) => {
    const i = Math.floor((v - min) * inv);
    return i < 0 ? 0 : i >= n ? n - 1 : i;
  };
  for (let face = 0; face < count; face += 1) {
    const a = f[face * 3] * 3, b = f[face * 3 + 1] * 3, c = f[face * 3 + 2] * 3;
    const x0 = cellIndex(Math.min(p[a], p[b], p[c]), minX, invX, nx);
    const x1 = cellIndex(Math.max(p[a], p[b], p[c]), minX, invX, nx);
    const y0 = cellIndex(Math.min(p[a + 1], p[b + 1], p[c + 1]), minY, invY, ny);
    const y1 = cellIndex(Math.max(p[a + 1], p[b + 1], p[c + 1]), minY, invY, ny);
    const z0 = cellIndex(Math.min(p[a + 2], p[b + 2], p[c + 2]), minZ, invZ, nz);
    const z1 = cellIndex(Math.max(p[a + 2], p[b + 2], p[c + 2]), minZ, invZ, nz);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > FILL_GRID_MAX_CELLS_PER_FACE) {
      overflowCount += 1;
      continue;
    }
    for (let ix = x0; ix <= x1; ix += 1) {
      for (let iy = y0; iy <= y1; iy += 1) {
        const baseCell = (ix * ny + iy) * nz;
        for (let iz = z0; iz <= z1; iz += 1) counts[baseCell + iz] += 1;
      }
    }
  }
  const offsets = new Int32Array(totalCells + 1);
  for (let i = 0; i < totalCells; i += 1) offsets[i + 1] = offsets[i] + counts[i];
  const faces = new Int32Array(offsets[totalCells]);
  const cursor = offsets.slice(0, totalCells);
  const overflow = new Int32Array(overflowCount);
  let overAt = 0;
  for (let face = 0; face < count; face += 1) {
    const a = f[face * 3] * 3, b = f[face * 3 + 1] * 3, c = f[face * 3 + 2] * 3;
    const x0 = cellIndex(Math.min(p[a], p[b], p[c]), minX, invX, nx);
    const x1 = cellIndex(Math.max(p[a], p[b], p[c]), minX, invX, nx);
    const y0 = cellIndex(Math.min(p[a + 1], p[b + 1], p[c + 1]), minY, invY, ny);
    const y1 = cellIndex(Math.max(p[a + 1], p[b + 1], p[c + 1]), minY, invY, ny);
    const z0 = cellIndex(Math.min(p[a + 2], p[b + 2], p[c + 2]), minZ, invZ, nz);
    const z1 = cellIndex(Math.max(p[a + 2], p[b + 2], p[c + 2]), minZ, invZ, nz);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > FILL_GRID_MAX_CELLS_PER_FACE) {
      overflow[overAt++] = face;
      continue;
    }
    for (let ix = x0; ix <= x1; ix += 1) {
      for (let iy = y0; iy <= y1; iy += 1) {
        const baseCell = (ix * ny + iy) * nz;
        for (let iz = z0; iz <= z1; iz += 1) {
          const cell = baseCell + iz;
          faces[cursor[cell]++] = face;
        }
      }
    }
  }
  const maxCoord = Math.max(Math.abs(minX), Math.abs(box.max.x), Math.abs(minY), Math.abs(box.max.y), Math.abs(minZ), Math.abs(box.max.z));
  return { minX, minY, minZ, invX, invY, invZ, nx, ny, nz, maxCoord, offsets, faces, overflow, seen: new Uint32Array(count), stamp: 0 };
}

/** Same result as seedFace, searching only cells of `grid` that can lie within `reach` (or the best distance found so far). */
function seedFaceInGrid(grid: FillGrid, mesh: WorkMesh, normals: Float64Array, point: THREE.Vector3, normal: THREE.Vector3, reach: number): number {
  const triangle = new THREE.Triangle();
  const closest = new THREE.Vector3();
  const p = mesh.positions;
  const f = mesh.faces;
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestFacing = -2;
  const pointSize = Math.abs(point.x) + Math.abs(point.y) + Math.abs(point.z);
  const gridSlack = (1 + pointSize + 6 * grid.maxCoord) * 1e-12;
  grid.stamp += 1;
  if (grid.stamp === 0xffffffff) {
    grid.seen.fill(0);
    grid.stamp = 1;
  }
  const stamp = grid.stamp;
  const seen = grid.seen;
  const testFace = (face: number) => {
    if (seen[face] === stamp) return;
    seen[face] = stamp;
    const facing = normals[face * 3] * normal.x + normals[face * 3 + 1] * normal.y + normals[face * 3 + 2] * normal.z;
    if (facing < 0.5) return;
    const a = f[face * 3] * 3;
    const b = f[face * 3 + 1] * 3;
    const c = f[face * 3 + 2] * 3;
    if (bestDistance < Number.POSITIVE_INFINITY) {
      const lowX = Math.min(p[a], p[b], p[c]), highX = Math.max(p[a], p[b], p[c]);
      const lowY = Math.min(p[a + 1], p[b + 1], p[c + 1]), highY = Math.max(p[a + 1], p[b + 1], p[c + 1]);
      const lowZ = Math.min(p[a + 2], p[b + 2], p[c + 2]), highZ = Math.max(p[a + 2], p[b + 2], p[c + 2]);
      const gapX = point.x < lowX ? lowX - point.x : point.x > highX ? point.x - highX : 0;
      const gapY = point.y < lowY ? lowY - point.y : point.y > highY ? point.y - highY : 0;
      const gapZ = point.z < lowZ ? lowZ - point.z : point.z > highZ ? point.z - highZ : 0;
      const slack = (1 + pointSize + Math.abs(lowX) + Math.abs(highX) + Math.abs(lowY) + Math.abs(highY) + Math.abs(lowZ) + Math.abs(highZ)) * 1e-12;
      const bound = bestDistance + 1e-7 + slack;
      if (gapX * gapX + gapY * gapY + gapZ * gapZ > bound * bound * (1 + 1e-12)) return;
    }
    triangle.a.set(p[a], p[a + 1], p[a + 2]);
    triangle.b.set(p[b], p[b + 1], p[b + 2]);
    triangle.c.set(p[c], p[c + 1], p[c + 2]);
    const distance = triangle.closestPointToPoint(point, closest).distanceTo(point);
    if (
      distance < bestDistance - 1e-7
      || (distance <= bestDistance + 1e-7 && (facing > bestFacing || (facing === bestFacing && (best < 0 || face < best))))
    ) {
      best = face;
      bestDistance = Math.min(distance, bestDistance);
      bestFacing = facing;
    }
  };
  const visitCell = (ix: number, iy: number, iz: number) => {
    const cell = (ix * grid.ny + iy) * grid.nz + iz;
    const end = grid.offsets[cell + 1];
    for (let at = grid.offsets[cell]; at < end; at += 1) testFace(grid.faces[at]);
  };
  for (let i = 0; i < grid.overflow.length; i += 1) testFace(grid.overflow[i]);
  const clampCell = (v: number, min: number, inv: number, n: number) => {
    const i = Math.floor((v - min) * inv);
    return i < 0 ? 0 : i >= n ? n - 1 : i;
  };
  const cx = clampCell(point.x, grid.minX, grid.invX, grid.nx);
  const cy = clampCell(point.y, grid.minY, grid.invY, grid.ny);
  const cz = clampCell(point.z, grid.minZ, grid.invZ, grid.nz);
  visitCell(cx, cy, cz);
  const rangeOf = (limit: number) => {
    const x0 = clampCell(point.x - limit, grid.minX, grid.invX, grid.nx);
    const x1 = clampCell(point.x + limit, grid.minX, grid.invX, grid.nx);
    const y0 = clampCell(point.y - limit, grid.minY, grid.invY, grid.ny);
    const y1 = clampCell(point.y + limit, grid.minY, grid.invY, grid.ny);
    const z0 = clampCell(point.z - limit, grid.minZ, grid.invZ, grid.nz);
    const z1 = clampCell(point.z + limit, grid.minZ, grid.invZ, grid.nz);
    return [x0, x1, y0, y1, z0, z1] as const;
  };
  const currentLimit = () => Math.min(reach, bestDistance + 1e-7 + gridSlack);
  if (bestDistance < Number.POSITIVE_INFINITY) {
    const [x0, x1, y0, y1, z0, z1] = rangeOf(currentLimit());
    for (let ix = x0; ix <= x1; ix += 1) {
      for (let iy = y0; iy <= y1; iy += 1) {
        for (let iz = z0; iz <= z1; iz += 1) {
          if (ix === cx && iy === cy && iz === cz) continue;
          visitCell(ix, iy, iz);
        }
      }
    }
    return best >= 0 && bestDistance <= reach ? best : -1;
  }
  const [rx0, rx1, ry0, ry1, rz0, rz1] = rangeOf(reach);
  const maxR = Math.max(cx - rx0, rx1 - cx, cy - ry0, ry1 - cy, cz - rz0, rz1 - cz);
  for (let r = 1; r <= maxR; r += 1) {
    const [x0, x1, y0, y1, z0, z1] = rangeOf(currentLimit());
    if (r > Math.max(cx - x0, x1 - cx, cy - y0, y1 - cy, cz - z0, z1 - cz)) break;
    const sx0 = Math.max(x0, cx - r), sx1 = Math.min(x1, cx + r);
    const sy0 = Math.max(y0, cy - r), sy1 = Math.min(y1, cy + r);
    const sz0 = Math.max(z0, cz - r), sz1 = Math.min(z1, cz + r);
    for (let ix = sx0; ix <= sx1; ix += 1) {
      for (let iy = sy0; iy <= sy1; iy += 1) {
        for (let iz = sz0; iz <= sz1; iz += 1) {
          if (Math.max(Math.abs(ix - cx), Math.abs(iy - cy), Math.abs(iz - cz)) !== r) continue;
          visitCell(ix, iy, iz);
        }
      }
    }
  }
  return best >= 0 && bestDistance <= reach ? best : -1;
}

/** The faces reached from `seed` across edges that `passes` lets through. */
function spread(mesh: WorkMesh, neighbours: Int32Array, seed: number, passes: (from: number, to: number) => boolean) {
  const reached = new Uint8Array(mesh.faces.length / 3);
  reached[seed] = 1;
  const queue = [seed];
  while (queue.length) {
    const face = queue.pop()!;
    for (let corner = 0; corner < 3; corner += 1) {
      const next = neighbours[face * 3 + corner];
      if (next < 0 || reached[next] || !passes(face, next)) continue;
      reached[next] = 1;
      queue.push(next);
    }
  }
  return reached;
}

/**
 * Like spread, but marks the faces reached in `region` itself and goes no further than a face marked there already:
 * a face marked by an earlier seed had everything beyond it reached then, when `passes` asks of the face entered alone.
 */
function spreadInto(region: Uint8Array, neighbours: Int32Array, seed: number, passes: (to: number) => boolean) {
  region[seed] = 1;
  const queue = [seed];
  while (queue.length) {
    const face = queue.pop()!;
    for (let corner = 0; corner < 3; corner += 1) {
      const next = neighbours[face * 3 + corner];
      if (next < 0 || region[next] || !passes(next)) continue;
      region[next] = 1;
      queue.push(next);
    }
  }
}

/** Turns a matrix of three's into the column-major list the kernel takes. */
function kernelMatrix(matrix: THREE.Matrix4) {
  return Array.from(matrix.elements) as unknown as Parameters<Manifold["transform"]>[0];
}

/** What a stroke's volume needs to know of the body: its corners in the stroke's own frame (the stretch taken back). */
function strokeFrameBounds(mesh: WorkMesh, stretch: THREE.Vector3) {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let index = 0; index < mesh.positions.length; index += 3) {
    box.expandByPoint(point.set(mesh.positions[index] / stretch.x, mesh.positions[index + 1] / stretch.y, mesh.positions[index + 2] / stretch.z));
  }
  return box;
}

/** A circle's volume in the stroke's frame: a cylinder along its normal through the whole body. */
function circleVolume(runtime: ManifoldToplevel, stroke: PaintStroke, frameBox: THREE.Box3, made: Array<{ delete(): void }>) {
  const radius = (stroke.diameter ?? 0) / 2;
  const centre = new THREE.Vector3(...stroke.point!);
  const axis = new THREE.Vector3(...stroke.normal!).normalize();
  const reach = frameBox.getSize(new THREE.Vector3()).length() + frameBox.distanceToPoint(centre) + 1;
  const sides = Math.min(256, Math.max(32, Math.ceil((Math.PI * 2 * radius) / PAINT_CIRCLE_SIDE)));
  const cylinder = runtime.Manifold.cylinder(reach * 2, radius, radius, sides, true);
  made.push(cylinder);
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis));
  return { solid: cylinder, frame: new THREE.Matrix4().makeTranslation(centre.x, centre.y, centre.z).multiply(turn) };
}

/** The width of a brush line at its `index`-th point, in mm. */
function brushDiameter(stroke: PaintStroke, index: number) {
  return stroke.diameters?.[index] ?? stroke.diameter ?? 0;
}

/**
 * A brush line's volume in the stroke's frame. The line is taken in runs whose normals stay within
 * PAINT_BRUSH_JOIN of the run's first: each run is drawn flat across its own direction (the mean of its
 * points' normals) - a round patch at every point, each joined to the next by their hull, as wide as the line
 * is there - and drawn out along it, from one and a half radii plus a little under its deepest point to as far
 * over its highest (enough for the surface to bend away under a patch). A run reaches on to the next run's
 * first point and back to the last of the one before, so no gap opens round a bend between two points far
 * apart, and is cut off where the next run begins: by the plane through the line where the two runs' surfaces
 * meet (their tangent planes at the points either side of the bend), half way between their directions. So a
 * line over the edge of a box is drawn by one solid on the top and one down the side, which meet at the edge
 * and reach no further. Drawn flat, a run is one cut however many points it has; a solid at each point would
 * take seconds.
 */
function brushVolume(runtime: ManifoldToplevel, stroke: PaintStroke, made: Array<{ delete(): void }>) {
  const path = (stroke.path ?? []).map((entry) => new THREE.Vector3(...entry));
  const normals = (stroke.normals ?? []).map((entry) => new THREE.Vector3(...entry).normalize());
  if (!path.length) return null;
  const join = Math.cos(THREE.MathUtils.degToRad(PAINT_BRUSH_JOIN));
  const own: number[][] = [];
  let run: number[] = [0];
  for (let index = 1; index < path.length; index += 1) {
    if (normals[index].dot(normals[run[0]]) < join) {
      own.push(run);
      run = [];
    }
    run.push(index);
  }
  own.push(run);
  const axes = own.map((members) => {
    const axis = members.reduce((sum, index) => sum.add(normals[index]), new THREE.Vector3());
    return axis.lengthSq() > 1e-12 ? axis.normalize() : normals[members[0]].clone();
  });
  // Between run k and run k + 1: the plane through the line where their tangent planes meet, its normal towards run k.
  const bends = own.slice(0, -1).map((members, index) => {
    const [a, b] = [axes[index], axes[index + 1]];
    const normal = a.clone().sub(b);
    const length = normal.length();
    if (length < 0.05) return null;
    const endA = path[members[members.length - 1]];
    const startB = path[own[index + 1][0]];
    let offset = (a.dot(endA) - b.dot(startB)) / length;
    normal.divideScalar(length);
    // On a concave (inside) corner, (a - b) points from run k towards run k + 1, so flip it to keep each run's side.
    if (normal.dot(endA) < offset) {
      normal.negate();
      offset = -offset;
    }
    return { normal, offset };
  });
  const solids: Manifold[] = [];
  for (const [runIndex, ownMembers] of own.entries()) {
    const members = [
      ...(runIndex > 0 ? [own[runIndex - 1][own[runIndex - 1].length - 1]] : []),
      ...ownMembers,
      ...(runIndex + 1 < own.length ? [own[runIndex + 1][0]] : []),
    ];
    const axis = axes[runIndex];
    const across = Math.abs(axis.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const right = across.addScaledVector(axis, -across.dot(axis)).normalize();
    const up = new THREE.Vector3().crossVectors(axis, right);
    let low = Number.POSITIVE_INFINITY;
    let high = Number.NEGATIVE_INFINITY;
    const discs = members.map((index) => {
      const radius = brushDiameter(stroke, index) / 2;
      const depth = path[index].dot(axis);
      low = Math.min(low, depth - radius * 1.5 - 0.2);
      high = Math.max(high, depth + radius * 1.5 + 0.2);
      const x = path[index].dot(right);
      const y = path[index].dot(up);
      const sides = Math.min(64, Math.max(12, Math.ceil((Math.PI * 2 * radius) / PAINT_BRUSH_SIDE)));
      return Array.from({ length: sides }, (_, side): [number, number] => {
        const angle = (side / sides) * Math.PI * 2;
        return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
      });
    });
    const parts: CrossSection[] = [];
    if (discs.length === 1) {
      const disc = new runtime.CrossSection([discs[0]], "NonZero");
      made.push(disc);
      parts.push(disc);
    }
    for (let index = 0; index + 1 < discs.length; index += 1) {
      const hull = runtime.CrossSection.hull([discs[index], discs[index + 1]]);
      made.push(hull);
      parts.push(hull);
    }
    const flat = parts.length === 1 ? parts[0] : runtime.CrossSection.union(parts);
    if (flat !== parts[0]) made.push(flat);
    if (flat.area() <= 1e-12) continue;
    const prism = flat.extrude(high - low);
    made.push(prism);
    const frame = new THREE.Matrix4().makeBasis(right, up, axis).setPosition(axis.clone().multiplyScalar(low));
    let placed = prism.transform(kernelMatrix(frame));
    made.push(placed);
    const before = runIndex > 0 ? bends[runIndex - 1] : null;
    const after = runIndex < bends.length ? bends[runIndex] : null;
    if (before) {
      placed = placed.trimByPlane([-before.normal.x, -before.normal.y, -before.normal.z], -before.offset);
      made.push(placed);
    }
    if (after) {
      placed = placed.trimByPlane([after.normal.x, after.normal.y, after.normal.z], after.offset);
      made.push(placed);
    }
    if (!placed.isEmpty()) solids.push(placed);
  }
  if (!solids.length) return null;
  const solid = solids.length === 1 ? solids[0] : runtime.Manifold.union(solids);
  if (solid !== solids[0]) made.push(solid);
  return { solid, frame: new THREE.Matrix4() };
}

/** A ball painted with a circle: the sphere round its point, as wide as the circle. */
function ballVolume(runtime: ManifoldToplevel, stroke: PaintStroke, made: Array<{ delete(): void }>) {
  const radius = (stroke.diameter ?? 0) / 2;
  const sphere = runtime.Manifold.sphere(radius, Math.min(96, Math.max(24, Math.ceil((Math.PI * 2 * radius) / PAINT_CIRCLE_SIDE))));
  made.push(sphere);
  return { solid: sphere, frame: new THREE.Matrix4().makeTranslation(...(stroke.point as [number, number, number])) };
}

/**
 * A brush line painted as a ball: a sphere at its points, each joined to the next by their hull, so all of the surface
 * within its half width of the line is inside, round edges too. Its points are taken at least a third of the width apart
 * and PAINT_BALL_POINTS at most, as a solid each takes time.
 */
function ballLineVolume(runtime: ManifoldToplevel, stroke: PaintStroke, made: Array<{ delete(): void }>) {
  const path = stroke.path ?? [];
  if (!path.length) return null;
  let kept: number[] = [0];
  path.forEach((point, index) => {
    if (index === 0) return;
    const last = path[kept[kept.length - 1]];
    const gap = Math.min(brushDiameter(stroke, index), brushDiameter(stroke, kept[kept.length - 1])) / 3;
    if (Math.hypot(point[0] - last[0], point[1] - last[1], point[2] - last[2]) >= gap || index === path.length - 1) kept.push(index);
  });
  if (kept.length > PAINT_BALL_POINTS) kept = Array.from({ length: PAINT_BALL_POINTS }, (_, at) => kept[Math.round((at * (kept.length - 1)) / (PAINT_BALL_POINTS - 1))]);
  const spheres = kept.map((index) => {
    const radius = brushDiameter(stroke, index) / 2;
    const sphere = runtime.Manifold.sphere(radius, Math.min(48, Math.max(16, Math.ceil((Math.PI * 2 * radius) / PAINT_BRUSH_SIDE))));
    made.push(sphere);
    const placed = sphere.translate(path[index] as [number, number, number]);
    made.push(placed);
    return placed;
  });
  const pieces = spheres.length === 1 ? spheres : spheres.slice(1).map((sphere, index) => {
    const hull = runtime.Manifold.hull([spheres[index], sphere]);
    made.push(hull);
    return hull;
  });
  const solid = pieces.length === 1 ? pieces[0] : runtime.Manifold.union(pieces);
  if (solid !== pieces[0]) made.push(solid);
  return { solid, frame: new THREE.Matrix4() };
}

/**
 * How much a band's slab reaches past each of its edges, in mm. An edge exactly in the plane of a flat face of the body
 * (a band up to the top of a box, which painting half a box makes) would leave the kernel's cut with faces lying in both
 * of its halves; it then gave up, and the band fell back to whole triangles by their middles, which on a box's side runs
 * diagonally from corner to corner. A hair past the face, too little to see or print, the cut is clean.
 */
const BAND_LEEWAY = 5e-5;

/** A band's volume: a slab `band` thick across its up direction through its point, wider than the body. */
function bandVolume(runtime: ManifoldToplevel, stroke: PaintStroke, frameBox: THREE.Box3, made: Array<{ delete(): void }>) {
  const centre = new THREE.Vector3(...stroke.point!);
  const up = new THREE.Vector3(...stroke.normal!).normalize();
  const across = (frameBox.getSize(new THREE.Vector3()).length() + frameBox.distanceToPoint(centre)) * 3 + 10;
  const slab = runtime.Manifold.cube([across, across, (stroke.band ?? 0) + 2 * BAND_LEEWAY], true);
  made.push(slab);
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up));
  return { solid: slab, frame: new THREE.Matrix4().makeTranslation(centre.x, centre.y, centre.z).multiply(turn) };
}

/**
 * A body painted with height bands alone, as solids in the world (Discussion #2833): every band's slab, stretched with
 * the body and placed where the body stands, with the band's colour (the body's own for a band the eraser laid), in
 * the order they were laid. Split by colour cuts such a body flat along the bands' planes instead of drawing its seams
 * from the paint's surface (colorSplitShapes.ts): a band round the middle of a box comes out a straight ring, and the
 * halves above and below it flat, not three pieces with a pyramid where the seams from the four sides meet. Null when
 * any stroke is not a band; every solid made goes into `made` for the caller to free.
 */
export function paintBandSlabs(runtime: ManifoldToplevel, shape: WorkplaneShape, made: Array<{ delete(): void }>): Array<{ color: string; solid: Manifold }> | null {
  const strokes = shape.paint;
  if (!strokes?.length || !canPaintShape(shape)) return null;
  if (!strokes.every((stroke) => stroke.mode === "height"
    && stroke.point?.length === 3 && stroke.point.every(Number.isFinite)
    && stroke.normal?.length === 3 && stroke.normal.every(Number.isFinite)
    && Math.hypot(stroke.normal[0], stroke.normal[1], stroke.normal[2]) > 1e-9
    && stroke.size?.length === 3 && stroke.size.every((entry) => Number.isFinite(entry) && entry > 0)
    && Number.isFinite(stroke.band) && (stroke.band ?? 0) > 0)) return null;
  const size = size3(shape);
  const toWorld = paintBodyMatrix(shape);
  // Start from the body's nominal room and expand by its actual mesh corners so off-origin or asymmetric meshes
  // never fall outside the slab (matching paintMeshWithStrokes' strokeFrameBounds).
  const bodyBox = new THREE.Box3(new THREE.Vector3(-size[0], -size[1], -size[2]), new THREE.Vector3(size[0], 2 * size[1], size[2]));
  const base = paintBaseMesh(shape);
  const corner = new THREE.Vector3();
  for (let index = 0; index < base.vertices.length; index += 1) {
    const [x, y, z] = base.vertices[index];
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) bodyBox.expandByPoint(corner.set(x, y, z));
  }
  return strokes.map((stroke) => {
    const stretch = new THREE.Vector3(size[0] / stroke.size[0], size[1] / stroke.size[1], size[2] / stroke.size[2]);
    const frameBox = bodyBox.clone();
    frameBox.min.divide(stretch);
    frameBox.max.divide(stretch);
    const volume = bandVolume(runtime, stroke, frameBox, made);
    const placement = toWorld.clone().multiply(new THREE.Matrix4().makeScale(stretch.x, stretch.y, stretch.z)).multiply(volume.frame);
    const placed = volume.solid.transform(kernelMatrix(placement));
    made.push(placed);
    return { color: (stroke.color ?? shape.color).toLowerCase(), solid: placed };
  });
}

/**
 * Specks gone (a "gaps" stroke): every patch of faces in one colour (the body's own counts as one) smaller than `limit`
 * mm² takes the colour it shares the longest border with. The patches are found on the colours as they were before.
 */
function fillGaps(mesh: WorkMesh, limit: number, neighbours: Int32Array = faceNeighbours(mesh)) {
  const count = mesh.faces.length / 3;
  const p = mesh.positions;
  const area = new Float64Array(count);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const triangle = new THREE.Triangle(a, b, c);
  for (let face = 0; face < count; face += 1) {
    const [i, j, k] = [mesh.faces[face * 3] * 3, mesh.faces[face * 3 + 1] * 3, mesh.faces[face * 3 + 2] * 3];
    a.set(p[i], p[i + 1], p[i + 2]);
    b.set(p[j], p[j + 1], p[j + 2]);
    c.set(p[k], p[k + 1], p[k + 2]);
    area[face] = triangle.getArea();
  }
  const patch = new Int32Array(count).fill(-1);
  const before = mesh.colors.slice();
  let changed = 0;
  for (let seed = 0; seed < count; seed += 1) {
    if (patch[seed] >= 0) continue;
    const members = [seed];
    patch[seed] = seed;
    let size = 0;
    const border = new Map<string | null, number>();
    for (let at = 0; at < members.length; at += 1) {
      const face = members[at];
      size += area[face];
      for (let corner = 0; corner < 3; corner += 1) {
        const next = neighbours[face * 3 + corner];
        if (next < 0) continue;
        if (before[next] === before[face]) {
          if (patch[next] < 0) {
            patch[next] = seed;
            members.push(next);
          }
          continue;
        }
        const from = mesh.faces[face * 3 + corner] * 3;
        const to = mesh.faces[face * 3 + ((corner + 1) % 3)] * 3;
        const length = Math.hypot(p[to] - p[from], p[to + 1] - p[from + 1], p[to + 2] - p[from + 2]);
        border.set(before[next], (border.get(before[next]) ?? 0) + length);
      }
    }
    if (size >= limit || !border.size) continue;
    const [colour] = [...border.entries()].sort((left, right) => right[1] - left[1])[0];
    members.forEach((face) => {
      mesh.colors[face] = colour;
    });
    changed += members.length;
  }
  return changed;
}

/**
 * The boxes round a line's stretches (from each point to the next; the point itself for a line of one), each grown by the
 * larger reach of its two ends, six numbers each (lowest x, y, z, highest x, y, z), and the box round them all: a point
 * outside a stretch's box is not within its reach, so the stretch need not be measured for it. Asked for every face of
 * the body, and a long line has hundreds of stretches.
 */
function stretchBoxes(points: ReadonlyArray<THREE.Vector3>, reaches: ArrayLike<number>, share = 1) {
  const count = Math.max(1, points.length - 1);
  const boxes = new Float64Array(count * 6);
  const all = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (let index = 0; index < count; index += 1) {
    const from = points[index];
    const to = points[Math.min(index + 1, points.length - 1)];
    const reach = Math.max(reaches[index], reaches[Math.min(index + 1, points.length - 1)], 0) * share;
    // A little wider, so the rounding of the closest point leaves no point out; the test itself is as before.
    const grow = reach * (1 + 1e-6) + (1 + Math.abs(from.x) + Math.abs(from.y) + Math.abs(from.z) + Math.abs(to.x) + Math.abs(to.y) + Math.abs(to.z)) * 1e-12;
    boxes[index * 6] = Math.min(from.x, to.x) - grow;
    boxes[index * 6 + 1] = Math.min(from.y, to.y) - grow;
    boxes[index * 6 + 2] = Math.min(from.z, to.z) - grow;
    boxes[index * 6 + 3] = Math.max(from.x, to.x) + grow;
    boxes[index * 6 + 4] = Math.max(from.y, to.y) + grow;
    boxes[index * 6 + 5] = Math.max(from.z, to.z) + grow;
    for (let axis = 0; axis < 3; axis += 1) {
      all[axis] = Math.min(all[axis], boxes[index * 6 + axis]);
      all[axis + 3] = Math.max(all[axis + 3], boxes[index * 6 + axis + 3]);
    }
  }
  return { boxes, all };
}

/** Whether a point lies outside the box whose six numbers begin at `at` (a point or a box that is not a number is not outside). */
function outsideBox(boxes: ArrayLike<number>, at: number, point: THREE.Vector3) {
  return point.x < boxes[at] || point.y < boxes[at + 1] || point.z < boxes[at + 2] || point.x > boxes[at + 3] || point.y > boxes[at + 4] || point.z > boxes[at + 5];
}

/**
 * For a brush line, whether a point in the stroke's frame lies within it: no further from it than half its width there.
 * Asked once per face of the body: the line's points, widths and boxes are laid out once, not for each face.
 */
function brushReach(stroke: PaintStroke) {
  const path = (stroke.path ?? []).map((entry) => new THREE.Vector3(...entry));
  const diameters = path.map((_, index) => brushDiameter(stroke, index));
  const { boxes, all } = stretchBoxes(path, diameters, 0.5);
  const closest = new THREE.Vector3();
  const segment = new THREE.Line3();
  const within = (index: number, point: THREE.Vector3) => {
    segment.set(path[index], path[index + 1]);
    const t = segment.closestPointToPointParameter(point, true);
    segment.at(t, closest);
    const radius = (diameters[index] * (1 - t) + diameters[index + 1] * t) / 2;
    return closest.distanceTo(point) <= radius;
  };
  const last = path.length - 1;
  // Faces come one after the other over the body: the stretch that held the last point is tried first.
  let held = 0;
  return (point: THREE.Vector3) => {
    if (last < 0 || outsideBox(all, 0, point)) return false;
    if (held < last && within(held, point)) return true;
    for (let index = 0; index < last; index += 1) {
      if (outsideBox(boxes, index * 6, point) || !within(index, point)) continue;
      held = index;
      return true;
    }
    return path[last].distanceTo(point) <= diameters[last] / 2;
  };
}

/** A lasso's volume in the stroke's frame: the shape drawn, drawn out along the line of sight over the body's depth. */
function lassoVolume(runtime: ManifoldToplevel, stroke: PaintStroke, frameBox: THREE.Box3, made: Array<{ delete(): void }>) {
  const origin = new THREE.Vector3(...stroke.origin!);
  const right = new THREE.Vector3(...stroke.right!);
  const up = new THREE.Vector3(...stroke.up!);
  const forward = new THREE.Vector3(...stroke.forward!);
  let near = Number.POSITIVE_INFINITY;
  let far = Number.NEGATIVE_INFINITY;
  const corner = new THREE.Vector3();
  for (let index = 0; index < 8; index += 1) {
    corner.set(index & 1 ? frameBox.max.x : frameBox.min.x, index & 2 ? frameBox.max.y : frameBox.min.y, index & 4 ? frameBox.max.z : frameBox.min.z);
    const depth = corner.sub(origin).dot(forward);
    near = Math.min(near, depth);
    far = Math.max(far, depth);
  }
  near -= 1;
  far += 1;
  if (stroke.perspective) {
    // The eye stands in front of the body or in it: what lies behind it was not seen.
    if (far <= 0) return null;
    near = Math.max(near, far * 1e-3);
  }
  const section = new runtime.CrossSection([stroke.outline!.map(([x, y]) => [x, y] as [number, number])], "NonZero");
  made.push(section);
  if (section.area() <= 1e-12) return null;
  let solid: Manifold;
  if (stroke.perspective) {
    // From the eye, the shape grows with the distance: at `near` it is `near` times as large as on the plane at 1.
    const scaled: CrossSection = section.scale(near);
    made.push(scaled);
    solid = scaled.extrude(far - near, 0, 0, [far / near, far / near]);
  } else {
    solid = section.extrude(far - near);
  }
  made.push(solid);
  const frame = new THREE.Matrix4().makeBasis(right, up, forward).setPosition(origin.clone().addScaledVector(forward, near));
  return { solid, frame };
}

type LassoOutline = { xs: Float64Array; ys: Float64Array; minX: number; maxX: number; minY: number; maxY: number };
const lassoOutlines = new WeakMap<ReadonlyArray<readonly [number, number]>, LassoOutline>();

/** A lasso's outline as flat numbers with its box, worked out once per outline (insideLasso is asked once per face). */
function lassoOutlineOf(outline: ReadonlyArray<readonly [number, number]>): LassoOutline {
  const known = lassoOutlines.get(outline);
  if (known) return known;
  const xs = new Float64Array(outline.length);
  const ys = new Float64Array(outline.length);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let index = 0; index < outline.length; index += 1) {
    const x = outline[index][0];
    const y = outline[index][1];
    xs[index] = x;
    ys[index] = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const made = { xs, ys, minX, maxX, minY, maxY };
  lassoOutlines.set(outline, made);
  return made;
}

/** Whether a point in the stroke's frame lies in the lasso's shape as seen from its eye (winding count, as the kernel fills it). */
function insideLasso(stroke: PaintStroke, point: THREE.Vector3) {
  // Asked once per face of the body, so worked out in plain numbers: four vectors were made for each face.
  const [originX, originY, originZ] = stroke.origin!;
  const [forwardX, forwardY, forwardZ] = stroke.forward!;
  const [rightX, rightY, rightZ] = stroke.right!;
  const [upX, upY, upZ] = stroke.up!;
  const relativeX = point.x - originX;
  const relativeY = point.y - originY;
  const relativeZ = point.z - originZ;
  const depth = relativeX * forwardX + relativeY * forwardY + relativeZ * forwardZ;
  if (stroke.perspective && depth <= 1e-9) return false;
  const scale = stroke.perspective ? 1 / depth : 1;
  const x = (relativeX * rightX + relativeY * rightY + relativeZ * rightZ) * scale;
  const y = (relativeX * upX + relativeY * upY + relativeZ * upZ) * scale;
  const { xs, ys, minX, maxX, minY, maxY } = lassoOutlineOf(stroke.outline!);
  // Outside the outline's box the winding count is 0: no edge's span holds the height, or every edge is passed on one side.
  if (x < minX || x > maxX || y < minY || y > maxY) return false;
  const count = xs.length;
  let winding = 0;
  for (let index = 0; index < count; index += 1) {
    const next = index + 1 === count ? 0 : index + 1;
    const x1 = xs[index];
    const y1 = ys[index];
    const x2 = xs[next];
    const y2 = ys[next];
    if (y1 <= y) {
      if (y2 > y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) > 0) winding += 1;
    } else if (y2 <= y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) < 0) {
      winding -= 1;
    }
  }
  return winding !== 0;
}

/**
 * The mesh cut by a stroke's volume, as the top of the file tells: the faces of both halves that come
 * from the body, put together again, each with the colour of the face it came from, and which of them
 * lie inside the volume. Null when the kernel cannot take the mesh, the volume misses it, or the halves
 * do not close up again.
 */
function cutAlong(runtime: ManifoldToplevel, mesh: WorkMesh, volume: Manifold): { mesh: WorkMesh; inside: Uint8Array } | null {
  const count = mesh.faces.length / 3;
  const made: Array<{ delete(): void }> = [];
  try {
    const id = runtime.Manifold.reserveIDs(1);
    const faceID = new Uint32Array(count);
    for (let face = 0; face < count; face += 1) faceID[face] = face;
    const source = new runtime.Mesh({
      numProp: 3,
      vertProperties: Float32Array.from(mesh.positions),
      triVerts: Uint32Array.from(mesh.faces),
      faceID,
      runOriginalID: Uint32Array.of(id),
      runIndex: Uint32Array.of(0, count * 3),
    });
    const body = new runtime.Manifold(source);
    made.push(body);
    if (body.status() !== "NoError" || body.numTri() === 0) return null;
    const halves = body.split(volume);
    made.push(...halves);
    const positions: number[] = [];
    const faces: number[] = [];
    const from: number[] = [];
    const side: number[] = [];
    halves.forEach((half, halfIndex) => {
      const out = half.getMesh();
      const offset = positions.length / 3;
      for (let index = 0; index < out.numVert; index += 1) {
        positions.push(out.vertProperties[index * out.numProp], out.vertProperties[index * out.numProp + 1], out.vertProperties[index * out.numProp + 2]);
      }
      for (let run = 0; run < out.runOriginalID.length; run += 1) {
        if (out.runOriginalID[run] !== id) continue;
        for (let face = out.runIndex[run] / 3; face < out.runIndex[run + 1] / 3; face += 1) {
          faces.push(out.triVerts[face * 3] + offset, out.triVerts[face * 3 + 1] + offset, out.triVerts[face * 3 + 2] + offset);
          from.push(out.faceID[face]);
          side.push(halfIndex === 0 ? 1 : 0);
        }
      }
    });
    if (!side.some(Boolean)) return null;
    const closed = closeSeams(positions, faces);
    if (!closed.closed) return null;
    const inside = new Uint8Array(closed.source.length);
    closed.source.forEach((face, index) => {
      inside[index] = side[face];
    });
    return {
      mesh: { positions: closed.positions, faces: closed.faces, colors: closed.source.map((face) => mesh.colors[from[face]] ?? null) },
      inside,
    };
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    made.forEach((entry) => {
      try {
        entry.delete();
      } catch {
        // Already let go.
      }
    });
  }
}

/** A mesh of flat lists of corners and faces with a list for each. */
export function meshOfFlat(name: string, { positions, faces }: { positions: readonly number[]; faces: readonly number[] }): MeshData {
  return {
    name,
    vertices: Array.from({ length: positions.length / 3 }, (_, at): Vec3 => [positions[at * 3], positions[at * 3 + 1], positions[at * 3 + 2]]),
    faces: Array.from({ length: faces.length / 3 }, (_, at): [number, number, number] => [faces[at * 3], faces[at * 3 + 1], faces[at * 3 + 2]]),
  };
}

/** The faces a lasso's eye saw: turned towards it, with nothing of the body between them and it. */
function seenFaces(mesh: WorkMesh, normals: Float64Array, candidates: Uint8Array, eye: THREE.Vector3 | null, look: THREE.Vector3) {
  // A lasso that missed the body: nothing to look for, so no tree over the whole mesh is built.
  if (!candidates.includes(1)) return new Uint8Array(candidates.length);
  const geometry = new THREE.BufferGeometry();
  try {
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(mesh.positions, 3));
    geometry.setIndex(mesh.faces);
    const bvh = new MeshBVH(geometry);
    const size = bounds(mesh).getSize(new THREE.Vector3()).length();
    const lift = Math.max(1e-4, size * 1e-5);
    const middle = new THREE.Vector3();
    const towards = new THREE.Vector3();
    const ray = new THREE.Ray();
    const seen = new Uint8Array(candidates.length);
    for (let face = 0; face < candidates.length; face += 1) {
      if (!candidates[face]) continue;
      centroid(mesh, face, middle);
      if (eye) towards.subVectors(eye, middle);
      else towards.copy(look).negate();
      const distance = eye ? towards.length() : Number.POSITIVE_INFINITY;
      towards.normalize();
      const facing = normals[face * 3] * towards.x + normals[face * 3 + 1] * towards.y + normals[face * 3 + 2] * towards.z;
      if (facing <= 1e-6) continue;
      ray.origin.copy(middle).addScaledVector(towards, lift);
      ray.direction.copy(towards);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, distance);
      if (!hit) seen[face] = 1;
    }
    return seen;
  } finally {
    geometry.dispose();
  }
}

/** Two faces whose normals differ by less than this many degrees belong to one surface of a body, for what other bodies hide. */
const SIGHT_SURFACE_TURN = 30;

/** Whether two faces side by side belong to one surface, by their normals with the body's stretch since the stroke taken out. */
function oneSurface(normals: Float64Array, stretch: THREE.Vector3) {
  const limit = Math.cos(THREE.MathUtils.degToRad(SIGHT_SURFACE_TURN));
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  return (from: number, to: number) => {
    a.fromArray(normals, from * 3).multiply(stretch);
    b.fromArray(normals, to * 3).multiply(stretch);
    const lengths = a.length() * b.length();
    // A face that shrank to nothing has no normal and parts nothing.
    return lengths < 1e-14 || a.dot(b) >= limit * lengths;
  };
}

/** Of a lasso's faces, those on the surfaces that other bodies left in sight when it was drawn (the stroke's `path`). */
function surfacesInSight(mesh: WorkMesh, normals: Float64Array, region: Uint8Array, stroke: PaintStroke, stretch: THREE.Vector3, reach: number, neighbours: Int32Array) {
  const faces = Int32Array.from(region.keys()).filter((face) => region[face] === 1);
  const same = oneSurface(normals, stretch);
  const kept = new Uint8Array(region.length);
  stroke.path!.forEach((entry, index) => {
    const point = new THREE.Vector3(...entry).multiply(stretch);
    const normal = new THREE.Vector3(...stroke.normals![index]).divide(stretch).normalize();
    const seed = seedFace(mesh, normals, point, normal, reach, region, faces);
    if (seed < 0 || kept[seed]) return;
    const surface = spread(mesh, neighbours, seed, (from, to) => region[to] === 1 && same(from, to));
    for (const face of faces) if (surface[face]) kept[face] = 1;
  });
  return kept;
}

/**
 * The faces a brush line paints, of those inside its volume: reached from the faces under its points without
 * going over one turned away by more than PAINT_CIRCLE_TURN from the normal of the line's point nearest to it.
 * Null when none of its points lies on the body. `closed`: the mesh is a closed one (see faceNeighbours).
 */
function brushRegion(mesh: WorkMesh, normals: Float64Array, inside: Uint8Array, stroke: PaintStroke, stretch: THREE.Vector3, reach: number, closed: boolean) {
  const rawPoints = (stroke.path ?? []).map((entry) => new THREE.Vector3(...entry));
  const points = rawPoints.map((entry) => entry.clone().multiply(stretch));
  const pointNormals = (stroke.normals ?? []).map((entry) => new THREE.Vector3(...entry).divide(stretch).normalize());
  if (!points.length) return null;
  // A face counts when its middle lies within the line's half width, measured in the stroke's own frame so anisotropic
  // resizes keep the full stretched stroke (matching brushVolume and brushReach).
  const radii = rawPoints.map((_, index) => (brushDiameter(stroke, index) / 2) * PAINT_BRUSH_REACH + 0.05);
  const segment = new THREE.Line3();
  const closest = new THREE.Vector3();
  const within = (index: number, point: THREE.Vector3, share: number) => {
    segment.set(rawPoints[index], rawPoints[index + 1]);
    const t = segment.closestPointToPointParameter(point, true);
    return segment.at(t, closest).distanceTo(point) <= (radii[index] * (1 - t) + radii[index + 1] * t) * share;
  };
  // Asked four times for every face inside: a stretch is measured only for a point in its box, the one that held the last point first.
  const middleBoxes = stretchBoxes(rawPoints, radii);
  const cornerBoxes = stretchBoxes(rawPoints, radii, PAINT_BRUSH_CORNER_REACH);
  let held = 0;
  const nearLine = (point: THREE.Vector3, share = 1) => {
    if (rawPoints.length === 1) return point.distanceTo(rawPoints[0]) <= radii[0] * share;
    const { boxes, all } = share === 1 ? middleBoxes : cornerBoxes;
    if (outsideBox(all, 0, point)) return false;
    if (within(held, point, share)) return true;
    for (let index = 0; index + 1 < rawPoints.length; index += 1) {
      if (outsideBox(boxes, index * 6, point) || !within(index, point, share)) continue;
      held = index;
      return true;
    }
    return false;
  };
  // A long thin face of the cut that runs away from the line round a bend has a corner far from it.
  const corner = new THREE.Vector3();
  const cornersNear = (face: number) => {
    for (let at = 0; at < 3; at += 1) {
      const index = mesh.faces[face * 3 + at] * 3;
      if (!nearLine(corner.set(mesh.positions[index], mesh.positions[index + 1], mesh.positions[index + 2]).divide(stretch), PAINT_BRUSH_CORNER_REACH)) return false;
    }
    return true;
  };
  const limit = Math.cos(THREE.MathUtils.degToRad(PAINT_CIRCLE_TURN));
  const middle = new THREE.Vector3();
  const rawMiddle = new THREE.Vector3();
  const facing = new Int8Array(inside.length);
  // The line's points in one flat list: the nearest one is looked for from every face inside.
  const flatPoints = new Float64Array(points.length * 3);
  points.forEach((point, index) => point.toArray(flatPoints, index * 3));
  const faces = (face: number) => {
    if (facing[face]) return facing[face] > 0;
    centroid(mesh, face, middle);
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < points.length; index += 1) {
      const dx = flatPoints[index * 3] - middle.x, dy = flatPoints[index * 3 + 1] - middle.y, dz = flatPoints[index * 3 + 2] - middle.z;
      const distance = dx * dx + dy * dy + dz * dz;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    }
    const normal = pointNormals[nearest];
    const ok = normals[face * 3] * normal.x + normals[face * 3 + 1] * normal.y + normals[face * 3 + 2] * normal.z >= limit
      && nearLine(rawMiddle.copy(middle).divide(stretch)) && cornersNear(face);
    facing[face] = ok ? 1 : -1;
    return ok;
  };
  let insideCount = 0;
  for (let face = 0; face < inside.length; face += 1) if (inside[face]) insideCount += 1;
  const insideFaces = new Int32Array(insideCount);
  for (let face = 0, at = 0; face < inside.length; face += 1) if (inside[face]) insideFaces[at++] = face;
  const neighbours = faceNeighbours(mesh, closed ? inside : undefined, closed ? insideFaces : undefined);
  const region = new Uint8Array(inside.length);
  const step = Math.max(1, Math.ceil(points.length / PAINT_BRUSH_SEEDS));
  const seeds = points.map((_, index) => index).filter((index) => index % step === 0 || index === points.length - 1);
  // The faces inside, listed once: on a large mesh with a small cut each seed would walk all its faces again.
  let found = false;
  for (const index of seeds) {
    const seed = seedFace(mesh, normals, points[index], pointNormals[index], reach, inside, insideFaces);
    if (seed < 0 || region[seed]) continue;
    spreadInto(region, neighbours, seed, (to) => inside[to] === 1 && faces(to));
    found = true;
  }
  return found ? region : null;
}

/**
 * The meshes paintMeshWithStrokes gave out as closeSeams left them, closed ones only: the corners' list and, kept for it,
 * the faces' list. Putting such a mesh together again changes nothing, and took a tenth of a second for 100,000 triangles
 * with every stroke laid on later.
 */
const sharedMeshes = new WeakMap<object, object>();

/** A mesh's corners and faces, each in one list of numbers. */
function flatMesh(source: Pick<MeshData, "vertices" | "faces">): Pick<WorkMesh, "positions" | "faces"> {
  const positions = new Array<number>(source.vertices.length * 3);
  for (let at = 0; at < source.vertices.length; at += 1) {
    const vertex = source.vertices[at];
    positions[at * 3] = vertex[0];
    positions[at * 3 + 1] = vertex[1];
    positions[at * 3 + 2] = vertex[2];
  }
  const faces = new Array<number>(source.faces.length * 3);
  for (let at = 0; at < source.faces.length; at += 1) {
    const face = source.faces[at];
    faces[at * 3] = face[0];
    faces[at * 3 + 1] = face[1];
    faces[at * 3 + 2] = face[2];
  }
  return { positions, faces };
}

/**
 * A mesh as the strokes are laid on it: its corners shared as far as they are the same (an import comes with three of its
 * own to each face), each face with its colour of `startColors`, and which face of `source` each came from (null for a
 * mesh that was as closeSeams leaves it already).
 */
function sharedWorkMesh(source: MeshData, startColors?: readonly (string | null)[]): { mesh: WorkMesh; source: ArrayLike<number> | null; closed: boolean } {
  const flat = flatMesh(source);
  // A mesh this gave out before as closeSeams left it (a stroke laid on later, see paintedBodyMesh) is not put together again.
  const shared = sharedMeshes.get(source.vertices) === source.faces
    ? { ...flat, source: null, closed: true }
    : closeSeams(flat.positions, flat.faces, 1e-6);
  // A mesh painted already (its colours given) keeps them: its faces as closeSeams left them, each with its face's colour.
  const colors = startColors && startColors.length === source.faces.length
    ? (shared.source ? shared.source.map((face) => startColors[face] ?? null) : startColors.map((color) => color ?? null))
    : shared.faces.length ? new Array(shared.faces.length / 3).fill(null) : [];
  return { mesh: { positions: shared.positions, faces: shared.faces, colors }, source: shared.source, closed: shared.closed };
}

/** How far from a body's surface a stroke's point may lie, by the box round the body. */
const reachFor = (box: THREE.Box3) => PAINT_SEED_REACH + PAINT_SEED_SHARE * box.getSize(new THREE.Vector3()).length();

/**
 * The faces a fill covers: from the one its point lies on over every edge flatter than its angle, or null where the point
 * is not on the body. `size` is the body's size now.
 */
function fillRegion(mesh: WorkMesh, normals: Float64Array, neighbours: () => Int32Array, stroke: PaintStroke, size: PaintVec3, reach: number, known?: Uint8Array | null, grid?: FillGrid | null): Uint8Array | null {
  const stretch = new THREE.Vector3(size[0] / stroke.size[0], size[1] / stroke.size[1], size[2] / stroke.size[2]);
  const point = new THREE.Vector3(...stroke.point!).multiply(stretch);
  const normal = new THREE.Vector3(...stroke.normal!).divide(stretch).normalize();
  const seed = grid ? seedFaceInGrid(grid, mesh, normals, point, normal, reach) : seedFace(mesh, normals, point, normal, reach);
  if (seed < 0) return null;
  // Reached one from the other, the faces reach the same ones: an area the seed lies in (`known`, of the same angle) is its own.
  if (known?.[seed]) return known;
  const limit = Math.cos(THREE.MathUtils.degToRad(stroke.angle ?? 30)) - 1e-9;
  return spread(mesh, neighbours(), seed, (from, to) => {
    const dot = normals[from * 3] * normals[to * 3] + normals[from * 3 + 1] * normals[to * 3 + 1] + normals[from * 3 + 2] * normals[to * 3 + 2];
    // A face that shrank to nothing has no normal and does not stop the fill.
    return dot >= limit || (normals[from * 3] === 0 && normals[from * 3 + 1] === 0 && normals[from * 3 + 2] === 0)
      || (normals[to * 3] === 0 && normals[to * 3 + 1] === 0 && normals[to * 3 + 2] === 0);
  });
}

/**
 * A mesh with its strokes laid on, in the frame the mesh is in (the body's own, at its size now, `size`).
 * `runtime` is the geometry kernel; without it (null) the circles and lassos colour whole faces.
 */
export function paintMeshWithStrokes(runtime: ManifoldToplevel | null, source: MeshData, strokes: readonly PaintStroke[], size: PaintVec3, startColors?: readonly (string | null)[], options?: { cutsOnly?: boolean; sourceFaces?: { count: number; of: readonly number[] } | null }): PaintedMesh {
  const shared = sharedWorkMesh(source, startColors);
  let mesh = shared.mesh;
  // Which face of `source` each face of the mesh came from, for strokes of faces read from a file: they name the faces
  // of the body's own mesh. Known until a cut makes the mesh anew, and not for a mesh a stroke laid before gave out.
  let baseOf: ArrayLike<number> | null = shared.source;
  const canCut = Boolean(runtime) && shared.closed && mesh.faces.length / 3 <= PAINT_CUT_TRIANGLE_LIMIT;
  // Whether the mesh is closed as it is now: a cut leaves it closed, or it is not taken.
  const closed = shared.closed;
  let cut = canCut;
  let cuts = 0;
  let skipped = 0;
  let smoothLimited = 0;
  // The box, face normals and neighbours of the mesh as it stands, kept from stroke to stroke: only a cut makes a new mesh
  // (nothing else changes its corners or faces), so fills and strokes that did not cut reuse them (Antigravity round 40, point 22).
  let measuredFaces: WorkMesh["faces"] | null = null;
  let measuredPositions: WorkMesh["positions"] | null = null;
  let measuredBox: THREE.Box3 | null = null;
  let measuredNormals: Float64Array | null = null;
  let measuredNeighbours: Int32Array | null = null;
  const measure = () => {
    if (measuredFaces === mesh.faces && measuredPositions === mesh.positions) return;
    measuredFaces = mesh.faces;
    measuredPositions = mesh.positions;
    measuredBox = null;
    measuredNormals = null;
    measuredNeighbours = null;
  };
  const boxOf = () => {
    measure();
    return (measuredBox ??= bounds(mesh));
  };
  const normalsOf = () => {
    measure();
    return (measuredNormals ??= faceNormals(mesh));
  };
  const neighboursOf = () => {
    measure();
    return (measuredNeighbours ??= faceNeighbours(mesh));
  };
  for (const stroke of strokes) {
    const faceCount = mesh.faces.length / 3;
    if (faceCount === 0) break;
    if (!stroke.size.every((entry) => Number.isFinite(entry) && entry > 0)) {
      skipped += 1;
      continue;
    }
    const stretch = new THREE.Vector3(size[0] / stroke.size[0], size[1] / stroke.size[1], size[2] / stroke.size[2]);
    const color = stroke.color ? stroke.color.toLowerCase() : null;
    let region: Uint8Array | null = null;
    if (stroke.mode === "gaps") {
      if (!options?.cutsOnly) fillGaps(mesh, stroke.area ?? 0, neighboursOf());
      continue;
    }
    if (stroke.mode === "smooth") {
      // The borders are those of the colours, which a mesh cut for another one's sake does not carry.
      if (options?.cutsOnly) continue;
      const smoothed = smoothedInStrokeFrame(mesh, neighboursOf(), stroke, stretch);
      if (!smoothed) {
        skipped += 1;
        continue;
      }
      mesh = smoothed.mesh;
      if (smoothed.limited) smoothLimited += 1;
      if (baseOf && smoothed.source) {
        const before = baseOf;
        baseOf = Array.from(smoothed.source, (face) => before[face]);
      } else {
        baseOf = null;
      }
      continue;
    }
    if (stroke.mode === "faces") {
      if (options?.cutsOnly) continue;
      const map = options?.sourceFaces && options.sourceFaces.of.length === source.faces.length && stroke.faceCount === options.sourceFaces.count ? options.sourceFaces.of : null;
      const region = baseOf && (stroke.faceCount === source.faces.length || map) ? faceStrokeRegion(stroke, baseOf, map) : null;
      if (!region) {
        skipped += 1;
        continue;
      }
      for (let face = 0; face < region.length; face += 1) if (region[face]) mesh.colors[face] = color;
      continue;
    }
    if (options?.cutsOnly) {
      if (!canCut || !runtime) break;
      if (stroke.mode === "fill") continue;
    }
    // The box before this stroke's cut, as the seed's reach has always been measured.
    const box = options?.cutsOnly ? null : boxOf();
    if (stroke.mode === "fill") {
      region = fillRegion(mesh, normalsOf(), neighboursOf, stroke, size, reachFor(box!));
    } else {
      // The stroke's volume, in its own frame, stretched with the body onto the mesh.
      const frameBox = stretch.x === 1 && stretch.y === 1 && stretch.z === 1 ? (box ?? boxOf()) : strokeFrameBounds(mesh, stretch);
      const stretchMatrix = new THREE.Matrix4().makeScale(stretch.x, stretch.y, stretch.z);
      let inside: Uint8Array | null = null;
      if (canCut && runtime) {
        const made: Array<{ delete(): void }> = [];
        try {
          const volume = stroke.mode === "circle"
            ? (stroke.ball ? ballVolume(runtime, stroke, made) : circleVolume(runtime, stroke, frameBox, made))
            : stroke.mode === "brush"
              ? (stroke.ball ? ballLineVolume(runtime, stroke, made) : brushVolume(runtime, stroke, made))
              : stroke.mode === "height"
                ? bandVolume(runtime, stroke, frameBox, made)
                : lassoVolume(runtime, stroke, frameBox, made);
          if (volume) {
            const placed = volume.solid.transform(kernelMatrix(stretchMatrix.clone().multiply(volume.frame)));
            made.push(placed);
            const result = cutAlong(runtime, mesh, placed);
            if (result) {
              mesh = result.mesh;
              inside = result.inside;
              cuts += 1;
              baseOf = null;
            }
          }
        } catch (error) {
          noteManifoldFault(error);
          inside = null;
        } finally {
          made.forEach((entry) => {
            try {
              entry.delete();
            } catch {
              // Already let go.
            }
          });
        }
        if (!inside) cut = false;
      }
      if (options?.cutsOnly) continue;
      if (!inside) {
        // Whole faces, by their middles, in the stroke's own frame.
        inside = new Uint8Array(mesh.faces.length / 3);
        const middle = new THREE.Vector3();
        const centre = stroke.point ? new THREE.Vector3(...stroke.point) : null;
        const axis = stroke.normal ? new THREE.Vector3(...stroke.normal).normalize() : null;
        const radius = (stroke.diameter ?? 0) / 2;
        const nearBrush = stroke.mode === "brush" ? brushReach(stroke) : null;
        for (let face = 0; face < inside.length; face += 1) {
          centroid(mesh, face, middle).divide(stretch);
          if (stroke.mode === "circle" && stroke.ball) {
            inside[face] = middle.distanceTo(centre!) <= radius ? 1 : 0;
          } else if (stroke.mode === "height") {
            // The middle is not needed again, so it is worked on in place: nothing is made per face.
            inside[face] = Math.abs(middle.sub(centre!).dot(axis!)) <= (stroke.band ?? 0) / 2 ? 1 : 0;
          } else if (stroke.mode === "circle") {
            const offset = middle.sub(centre!);
            inside[face] = offset.addScaledVector(axis!, -offset.dot(axis!)).length() <= radius ? 1 : 0;
          } else if (stroke.mode === "brush") {
            inside[face] = nearBrush!(middle) ? 1 : 0;
          } else {
            inside[face] = insideLasso(stroke, middle) ? 1 : 0;
          }
        }
      }
      const normals = normalsOf();
      if (stroke.ball || stroke.mode === "height") {
        // A ball or a band paints all of the surface inside it, round edges and on the back too.
        region = inside.some(Boolean) ? inside : null;
      } else if (stroke.mode === "circle") {
        const point = new THREE.Vector3(...stroke.point!).multiply(stretch);
        const normal = new THREE.Vector3(...stroke.normal!).divide(stretch).normalize();
        let insideFaces: Int32Array | undefined;
        if (closed) {
          let insideCount = 0;
          for (let face = 0; face < inside.length; face += 1) if (inside[face]) insideCount += 1;
          insideFaces = new Int32Array(insideCount);
          for (let face = 0, at = 0; face < inside.length; face += 1) if (inside[face]) insideFaces[at++] = face;
        }
        const seed = seedFace(mesh, normals, point, normal, reachFor(box!), inside, insideFaces);
        if (seed >= 0) {
          const limit = Math.cos(THREE.MathUtils.degToRad(PAINT_CIRCLE_TURN));
          const facing = (face: number) => normals[face * 3] * normal.x + normals[face * 3 + 1] * normal.y + normals[face * 3 + 2] * normal.z >= limit;
          region = spread(mesh, closed ? faceNeighbours(mesh, inside, insideFaces) : neighboursOf(), seed, (_, to) => inside![to] === 1 && facing(to));
        }
      } else if (stroke.mode === "brush") {
        region = brushRegion(mesh, normals, inside, stroke, stretch, reachFor(box!), closed);
      } else {
        const eye = stroke.perspective ? new THREE.Vector3(...stroke.origin!).multiply(stretch) : null;
        const look = new THREE.Vector3(...stroke.forward!).multiply(stretch).normalize();
        region = seenFaces(mesh, normals, inside, eye, look);
        if (stroke.path?.length) region = surfacesInSight(mesh, normals, region, stroke, stretch, reachFor(box!), neighboursOf());
        if (!region.some(Boolean)) region = null;
      }
    }
    if (!region) {
      skipped += 1;
      continue;
    }
    for (let face = 0; face < region.length; face += 1) if (region[face]) mesh.colors[face] = color;
  }
  const vertices: Vec3[] = [];
  for (let index = 0; index < mesh.positions.length; index += 3) vertices.push([mesh.positions[index], mesh.positions[index + 1], mesh.positions[index + 2]]);
  const faces: [number, number, number][] = [];
  for (let index = 0; index < mesh.faces.length; index += 3) faces.push([mesh.faces[index], mesh.faces[index + 1], mesh.faces[index + 2]]);
  // A closed mesh (either untouched from closeSeams or cut by cutAlong, which already ran closeSeams) is already welded
  // and closed, so subsequent strokes (appendPaintStrokeOnMesh, second lasso) skip a redundant closeSeams pass.
  if (closed && faces.every(([a, b, c]) => a !== b && b !== c && c !== a)) sharedMeshes.set(vertices, faces);
  return { vertices, faces, colors: mesh.colors, skipped, cuts, cut: cut && strokes.some(paintStrokeCuts), cutOk: cut || !strokes.some(paintStrokeCuts), ...(smoothLimited ? { smoothLimited } : {}) };
}

/** The faces of the mesh a stroke of faces paints, by the face of the body's own mesh each came from (`baseOf`); null for none. */
function faceStrokeRegion(stroke: PaintStroke, baseOf: ArrayLike<number>, map?: readonly number[] | null): Uint8Array | null {
  const named = new Uint8Array(stroke.faceCount ?? 0);
  const runs = stroke.faces ?? [];
  for (let at = 0; at + 1 < runs.length; at += 2) named.fill(1, runs[at], runs[at] + runs[at + 1]);
  const region = new Uint8Array(baseOf.length);
  let any = false;
  for (let face = 0; face < baseOf.length; face += 1) {
    const index = map ? map[baseOf[face]] : baseOf[face];
    if (!named[index]) continue;
    region[face] = 1;
    any = true;
  }
  return any ? region : null;
}

/** As many as a design painted all at once may show (Discussion #3096): with fewer kept, each drawing of it laid the strokes again. */
const MAX_PAINTED_MESHES = 600;
/** The faces the kept painted meshes may hold together: 600 of a body up to 3,300 faces, fewer of a larger one. */
const MAX_PAINTED_MESH_FACES = 2_000_000;
type PaintedCacheEntry = { shape: WorkplaneShape; revision: number; fontState: string; painted: PaintedMesh };
const paintedMeshCache = new Set<PaintedCacheEntry>();
/** Weak on both sides: the Undo history holds the strokes, and an entry the limits let go would live on with them. */
const paintedByStrokes = new WeakMap<readonly PaintStroke[], WeakRef<PaintedCacheEntry>>();
let paintedMeshFaces = 0;

function storePaintedCacheEntry(shape: WorkplaneShape, revision: number, fontState: string, painted: PaintedMesh) {
  const entry: PaintedCacheEntry = { shape: { ...shape }, revision, fontState, painted };
  paintedMeshCache.add(entry);
  if (shape.paint) paintedByStrokes.set(shape.paint, new WeakRef(entry));
  paintedMeshFaces += painted.faces.length;
  while (paintedMeshCache.size > MAX_PAINTED_MESHES || (paintedMeshCache.size > 2 && paintedMeshFaces > MAX_PAINTED_MESH_FACES)) {
    const oldest = paintedMeshCache.values().next().value;
    if (!oldest) break;
    paintedMeshCache.delete(oldest);
    paintedMeshFaces -= oldest.painted.faces.length;
  }
}

/**
 * Adds one stroke onto an already-painted mesh (or builds from the base mesh when `current` is null) without
 * polluting paintedMeshCache with intermediate states; used by picturePaintSteps so a multi-colour run caches only
 * each finished body instead of evicting earlier bodies with intermediate strokes.
 */
export function appendPaintStrokeOnMesh(
  runtime: ManifoldToplevel | null,
  shape: WorkplaneShape,
  current: PaintedMesh | null,
  stroke: PaintStroke,
  nextPaint?: readonly PaintStroke[],
): PaintedMesh {
  const nextStrokes = nextPaint ?? [...(shape.paint ?? []), stroke];
  const activeRuntime = runtime && !manifoldGaveUpOn(nextStrokes) ? runtime : null;
  let result: PaintedMesh;
  if (current) {
    const added = paintMeshWithStrokes(activeRuntime, { name: shape.name, vertices: current.vertices, faces: current.faces }, [stroke], size3(shape), current.colors);
    const cutOk = (current.cutOk ?? current.cut) && (added.cutOk ?? added.cut);
    result = {
      ...added,
      skipped: current.skipped + added.skipped,
      cuts: (current.cuts ?? 0) + (added.cuts ?? 0),
      cutOk,
      cut: cutOk && nextStrokes.some(paintStrokeCuts),
      ...(current.smoothLimited || added.smoothLimited ? { smoothLimited: (current.smoothLimited ?? 0) + (added.smoothLimited ?? 0) } : {}),
    };
  } else {
    let base: MeshData;
    try {
      base = paintBaseMesh(shape);
    } catch (error) {
      noteManifoldFault(error, nextStrokes);
      throw error;
    }
    result = paintMeshWithStrokes(activeRuntime, base, [stroke], size3(shape));
  }
  if (activeRuntime && loadedManifoldRuntime() !== activeRuntime) manifoldBrokeOn(nextStrokes);
  return result;
}

/** Stores a finished painted mesh in the cache (companion to appendPaintStrokeOnMesh); `revision` is the kernel's it was begun with. */
export function rememberPaintedBodyMesh(shape: WorkplaneShape, painted: PaintedMesh, revision: number) {
  if (!shape.paint?.length || !canPaintShape(shape)) return;
  // Kept under a lost kernel's revision, as paintedBodyMesh does: with the fresh one the strokes are laid again.
  storePaintedCacheEntry(shape, revision, paintFontState(shape), painted);
}

/**
 * What a painted text or a bin with letters was built from besides its fields: whether the fonts were there and which of
 * them, as the body's own mesh cache keys it (unplacedFontState). A text painted before the fonts arrived is laid again
 * once they are, instead of keeping the strokes on the stand-in (Antigravity round 39, point 23).
 */
function paintFontState(shape: WorkplaneShape) {
  if (shape.kind === "text") return `${textFontsLoaded() ? 1 : 0}:${fontChangeCount()}`;
  if (shape.kind === "gridfinity" && gridfinityLabelTextGiven(shape)) return `${textFontsLoaded() ? 1 : 0}:${customFontRevision(shape.gridfinityLabelFont)}`;
  return "";
}

/**
 * A painted body's mesh in its own frame, with its paint (null for a body without paint, or one that
 * cannot carry any). The last few are kept, found again by everything but where the body stands, so
 * moving or turning it does not lay the strokes again. Until the kernel is there the strokes colour
 * whole faces, and the kernel is asked for; the 3D view draws the body again when it comes.
 */
export function paintedBodyMesh(shape: WorkplaneShape): PaintedMesh | null {
  if (!shape.paint?.length || !canPaintShape(shape)) return null;
  const loaded = loadedManifoldRuntime();
  if (!loaded) {
    try {
      requestManifoldRuntime();
    } catch {
      // The strokes colour whole faces.
    }
  }
  const runtime = loaded && !manifoldGaveUpOn(shape.paint) ? loaded : null;
  const revision = manifoldRevision();
  const fontState = paintFontState(shape);
  const fast = paintedByStrokes.get(shape.paint)?.deref();
  if (fast && paintedMeshCache.has(fast) && fast.revision === revision && fast.fontState === fontState && fast.shape.paint === shape.paint && sameShapeApartFromPlacement(fast.shape, shape)) {
    paintedMeshCache.delete(fast);
    paintedMeshCache.add(fast);
    return fast.painted;
  }
  for (const entry of paintedMeshCache) {
    if (entry.revision === revision && entry.fontState === fontState && entry.shape.paint === shape.paint && sameShapeApartFromPlacement(entry.shape, shape)) {
      paintedMeshCache.delete(entry);
      paintedMeshCache.add(entry);
      paintedByStrokes.set(shape.paint, new WeakRef(entry));
      return entry.painted;
    }
  }
  // A stroke added to strokes laid already (the paint tool adds one at a time): only the new ones are laid, onto the mesh
  // as those left it, instead of every stroke again - on a large body each takes a cut of the whole mesh.
  const strokes = shape.paint;
  const unpainted = { ...shape, paint: undefined };
  let earlier: { painted: PaintedMesh; count: number } | null = null;
  for (const entry of paintedMeshCache) {
    const kept = entry.shape.paint ?? [];
    if (entry.revision !== revision || entry.fontState !== fontState || kept.length >= strokes.length || (earlier && kept.length <= earlier.count)) continue;
    if (!kept.every((stroke, at) => stroke === strokes[at])) continue;
    // A newly appended "faces" stroke names faces of the body's base mesh, which the cached painted mesh no longer maps.
    if (strokes.slice(kept.length).some((stroke) => stroke.mode === "faces")) continue;
    if (!sameShapeApartFromPlacement({ ...entry.shape, paint: undefined }, unpainted)) continue;
    earlier = { painted: entry.painted, count: kept.length };
  }
  let painted: PaintedMesh;
  if (earlier) {
    const added = paintMeshWithStrokes(runtime, { name: shape.name, vertices: earlier.painted.vertices, faces: earlier.painted.faces }, strokes.slice(earlier.count), size3(shape), earlier.painted.colors);
    const cutOk = (earlier.painted.cutOk ?? earlier.painted.cut) && (added.cutOk ?? added.cut);
    painted = {
      ...added,
      skipped: earlier.painted.skipped + added.skipped,
      cuts: (earlier.painted.cuts ?? 0) + (added.cuts ?? 0),
      cutOk,
      cut: cutOk && strokes.some(paintStrokeCuts),
      ...(earlier.painted.smoothLimited || added.smoothLimited ? { smoothLimited: (earlier.painted.smoothLimited ?? 0) + (added.smoothLimited ?? 0) } : {}),
    };
  } else {
    let base: MeshData;
    try {
      base = paintBaseMesh(shape);
    } catch (error) {
      noteManifoldFault(error, strokes);
      throw error;
    }
    const sourceFaces = shape.importedMesh && base.faces.length !== shape.importedMesh.triangleCount
      && strokes.some((stroke) => stroke.mode === "faces" && stroke.faceCount === shape.importedMesh!.triangleCount)
      ? (() => {
        const of = twistedFaceSources(shape);
        return of && of.length === base.faces.length ? { count: shape.importedMesh!.triangleCount, of } : null;
      })()
      : null;
    painted = paintMeshWithStrokes(runtime, base, strokes, size3(shape), undefined, sourceFaces ? { sourceFaces } : undefined);
  }
  // Kept under the lost kernel's revision: with the fresh one the strokes are laid again.
  if (runtime && loadedManifoldRuntime() !== runtime) manifoldBrokeOn(strokes);
  storePaintedCacheEntry(shape, revision, fontState, painted);
  return painted;
}

/**
 * Whether the strokes that cut colour whole faces instead, for the paint panel. Asked at every drawing of the page: a body
 * the kernel breaks on takes neither the page down nor one kernel after the other.
 */
export function paintColoursWholeFaces(shape: WorkplaneShape) {
  if (!loadedManifoldRuntime() || !shape.paint?.some(paintStrokeCuts) || manifoldGaveUpOn(shape.paint)) return false;
  try {
    return paintedBodyMesh(shape)?.cut === false;
  } catch {
    return false;
  }
}

/** The area a fill would cover, as the view lights it up under the pointer (paintFillPreview.ts), in the body's own frame. */
export type PaintFillArea = {
  /** The corners of the body's mesh, three numbers each: the same list for every area of that mesh. */
  positions: Float32Array;
  /** The faces the fill covers, three corners each. */
  faces: Uint32Array;
  /** The edges round them, two corners each. */
  border: Uint32Array;
  /** The colour all of them have now, null for the body's own; left out where they have several. */
  color?: string | null;
};

/** What finding such an area needs of a body: its mesh as a click finds it, measured once and kept while the pointer is over it. */
type FillSurface = {
  shape: WorkplaneShape;
  revision: number;
  fontState: string;
  mesh: WorkMesh;
  positions: Float32Array;
  normals: Float64Array;
  neighbours: Int32Array;
  reach: number;
  grid: FillGrid | null;
  last: { angle: number; region: Uint8Array; area: PaintFillArea } | null;
};
const fillSurfaces = new Set<FillSurface>();
/** The faces the surfaces kept may hold together: a wall of bricks is gone over without measuring each brick again and again. */
const MAX_FILL_SURFACE_FACES = 1_000_000;

/** Whether a painted mesh has the corners and faces `mesh` has: a fill colours the faces and leaves them as they were. */
function sameFaces(mesh: WorkMesh, { vertices, faces }: PaintedMesh) {
  if (mesh.positions.length !== vertices.length * 3 || mesh.faces.length !== faces.length * 3) return false;
  return faces.every((face, at) => face[0] === mesh.faces[at * 3] && face[1] === mesh.faces[at * 3 + 1] && face[2] === mesh.faces[at * 3 + 2])
    && vertices.every((vertex, at) => vertex[0] === mesh.positions[at * 3] && vertex[1] === mesh.positions[at * 3 + 1] && vertex[2] === mesh.positions[at * 3 + 2]);
}

/** A body's mesh without a stroke on it, put together as the first stroke would, which carries on from it (paintedBodyMesh). */
function unpaintedMesh(shape: WorkplaneShape, revision: number, fontState: string): PaintedMesh {
  const bare = paintMeshWithStrokes(null, paintBaseMesh(shape), [], size3(shape));
  // An open mesh is put together again with each stroke, so the first one starts from the body itself.
  if (bare.faces.length && sharedMeshes.get(bare.vertices) === bare.faces) storePaintedCacheEntry({ ...shape, paint: [] }, revision, fontState, bare);
  return bare;
}

function fillSurface(shape: WorkplaneShape): FillSurface | null {
  const painted = paintedBodyMesh(shape);
  // Asked after the paint is laid: a kernel that breaks on it is a new one then.
  const revision = manifoldRevision();
  const fontState = paintFontState(shape);
  // Where a body stands and its name do not matter, what is painted on it does.
  const paint = shape.paint?.length ? shape.paint : undefined;
  // An open mesh is put together again by the next stroke and can come out another one.
  const closed = painted !== null && sharedMeshes.get(painted.vertices) === painted.faces;
  let known: FillSurface | null = null;
  for (const entry of fillSurfaces) {
    if (entry.revision !== revision || entry.fontState !== fontState || !sameShapeApartFromPlacement(entry.shape, shape)) continue;
    if (entry.shape.paint === paint) {
      fillSurfaces.delete(entry);
      fillSurfaces.add(entry);
      return entry;
    }
    if (painted && closed && sameFaces(entry.mesh, painted)) known = entry;
  }
  let mesh: WorkMesh;
  if (painted && known) {
    // Filled since, the body has other colours on the faces it had: nothing to measure again.
    mesh = { ...known.mesh, colors: painted.colors };
  } else if (painted) {
    mesh = sharedWorkMesh({ name: shape.name, vertices: painted.vertices, faces: painted.faces }, painted.colors).mesh;
  } else {
    const unpainted = unpaintedMesh(shape, revision, fontState);
    mesh = { ...flatMesh(unpainted), colors: unpainted.colors };
  }
  if (!mesh.faces.length) return null;
  const meshBox = known ? null : bounds(mesh);
  const made: FillSurface = {
    shape: { ...shape, paint },
    revision,
    fontState,
    mesh,
    positions: known?.positions ?? new Float32Array(mesh.positions),
    normals: known?.normals ?? faceNormals(mesh),
    neighbours: known?.neighbours ?? faceNeighbours(mesh),
    reach: known?.reach ?? reachFor(meshBox!),
    grid: known ? known.grid : buildFillGrid(mesh, meshBox!),
    last: null,
  };
  let faces = mesh.faces.length / 3;
  for (const entry of fillSurfaces) {
    // As it was before this stroke, the body is not pointed at again.
    if (entry.shape.id === shape.id) fillSurfaces.delete(entry);
    else faces += entry.mesh.faces.length / 3;
  }
  for (const entry of fillSurfaces) {
    if (faces <= MAX_FILL_SURFACE_FACES) break;
    fillSurfaces.delete(entry);
    faces -= entry.mesh.faces.length / 3;
  }
  fillSurfaces.add(made);
  return made;
}

/**
 * Measures the bodies for paintFillArea before the pointer is over them, as many as go into a tenth of a second: a large
 * mesh takes a moment the first time, which is felt less when the tool opens than while the mouse moves.
 */
export function preparePaintFillAreas(shapes: readonly WorkplaneShape[]) {
  const start = performance.now();
  for (const shape of shapes) {
    try {
      fillSurface(shape);
    } catch {
      // Told when it is painted.
    }
    if (performance.now() - start > 100) return;
  }
}

/** Lets go of what paintFillArea keeps of the bodies: the paint tool is closed. */
export function forgetPaintFillAreas() {
  fillSurfaces.clear();
}

/**
 * What a click with the fill at `point` would paint, `normal` the surface's there, both in the world: the very faces
 * paintStrokeAt and paintedBodyMesh would find for that click with that `angle`. Null where it would find none. Asked at
 * every move of the pointer: the area stays the same object as long as the pointer stays in it, and only a new one is
 * spread over the mesh.
 */
export function paintFillArea(shape: WorkplaneShape, point: THREE.Vector3Like, normal: THREE.Vector3Like, angle: number): PaintFillArea | null {
  const stroke = paintStrokeAt(shape, point, normal, { ...DEFAULT_PAINT_TOOL, angle });
  if (!stroke) return null;
  let surface: FillSurface | null;
  try {
    surface = fillSurface(shape);
  } catch {
    // A body the kernel breaks on is told of when it is painted; pointing at it is no error.
    return null;
  }
  if (!surface) return null;
  const { mesh, last } = surface;
  const known = last?.angle === stroke.angle ? last!.region : null;
  const region = fillRegion(mesh, surface.normals, () => surface.neighbours, stroke, size3(shape), surface.reach, known, surface.grid);
  if (!region) return null;
  if (region === known) return last!.area;
  let count = 0;
  for (let face = 0; face < region.length; face += 1) count += region[face];
  const faces = new Uint32Array(count * 3);
  const border: number[] = [];
  let color: string | null | undefined;
  let at = 0;
  for (let face = 0; face < region.length; face += 1) {
    if (!region[face]) continue;
    if (at === 0) color = mesh.colors[face];
    else if (color !== mesh.colors[face]) color = undefined;
    for (let corner = 0; corner < 3; corner += 1) {
      const from = mesh.faces[face * 3 + corner];
      faces[at++] = from;
      const next = surface.neighbours[face * 3 + corner];
      if (next < 0 || !region[next]) border.push(from, mesh.faces[face * 3 + ((corner + 1) % 3)]);
    }
  }
  const area: PaintFillArea = { positions: surface.positions, faces, border: Uint32Array.from(border), ...(color === undefined ? {} : { color }) };
  surface.last = { angle: stroke.angle!, region, area };
  return area;
}

/**
 * Of the fills in `strokes`, laid one after the other, those that change a colour: a fill dragged over many areas, with
 * the mirror on, comes to some of them twice, and a body carries only so many strokes. A fill that finds no face goes too.
 */
export function fillStrokesThatPaint(shape: WorkplaneShape, strokes: ReadonlyArray<PaintStroke | null>): PaintStroke[] {
  const given = strokes.filter((stroke): stroke is PaintStroke => stroke !== null);
  let surface: FillSurface | null = null;
  try {
    surface = given.length ? fillSurface(shape) : null;
  } catch {
    // Told when they are laid.
    return given;
  }
  if (!surface) return given;
  const { mesh, normals, neighbours, reach, grid } = surface;
  const colors = mesh.colors.slice();
  return given.filter((stroke) => {
    const region = fillRegion(mesh, normals, () => neighbours, stroke, size3(shape), reach, null, grid);
    if (!region) return false;
    const color = stroke.color?.toLowerCase() ?? null;
    let paints = false;
    for (let face = 0; face < region.length; face += 1) {
      if (!region[face] || colors[face] === color) continue;
      colors[face] = color;
      paints = true;
    }
    return paints;
  });
}

/** A stroke that smooths the borders of a body as the tool has it set: all of them, or with `path` (points in the world) where the brush went. */
export function paintSmoothStroke(shape: WorkplaneShape, settings: PaintToolSettings, path?: readonly THREE.Vector3Like[]): PaintStroke | null {
  const inverse = path?.length ? paintBodyMatrix(shape).invert() : null;
  return normalizePaintStroke({
    mode: "smooth",
    size: size3(shape),
    strength: settings.smoothStrength,
    angle: settings.smoothAngle,
    ...(inverse && path ? { path: path.map((point) => new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(inverse).toArray()), diameter: settings.diameter } : {}),
  });
}

/** The lines a body's borders would take, kept for the painted mesh they were worked out on and the settings they were worked out with. */
const smoothLines = new WeakMap<PaintedMesh, { key: string; lines: PaintSmoothLines | null }>();
/** What finding them needs of a painted mesh, measured once: its faces in flat lists and the faces across their edges. */
const smoothSurfaces = new WeakMap<PaintedMesh, { mesh: WorkMesh; neighbours: Int32Array }>();

/**
 * Where the borders of a painted body would run once smoothed with the tool as it is set, before anything is laid
 * (Discussion #3232): straight pieces in the body's own frame, for the view to draw. Null where no border would move, or
 * the body has no paint. Asked whenever the tool's sliders move: the mesh is measured once, and the lines of the last
 * setting are kept.
 */
export function paintSmoothPreview(shape: WorkplaneShape, settings: Pick<PaintToolSettings, "smoothStrength" | "smoothAngle">): PaintSmoothLines | null {
  let painted: PaintedMesh | null;
  try {
    painted = paintedBodyMesh(shape);
  } catch {
    return null;
  }
  if (!painted) return null;
  const key = `${settings.smoothStrength}|${settings.smoothAngle}`;
  const known = smoothLines.get(painted);
  if (known?.key === key) return known.lines;
  let surface = smoothSurfaces.get(painted);
  if (!surface) {
    const mesh: WorkMesh = { ...flatMesh(painted), colors: painted.colors };
    surface = { mesh, neighbours: faceNeighbours(mesh) };
    smoothSurfaces.set(painted, surface);
  }
  const lines = paintSmoothLines(surface.mesh, surface.neighbours, { strength: settings.smoothStrength, angle: settings.smoothAngle });
  smoothLines.set(painted, { key, lines });
  return lines;
}

/** A body's own mesh in a tree to ask for the nearest face, with the box round it, in the body's own frame (kept for the next asking). */
export function paintBodySurface(shape: WorkplaneShape): { mesh: MeshData; bvh: MeshBVH; box: THREE.Box3 } | null {
  const body = sightBody(shape);
  return body ? { mesh: body.mesh, bvh: body.bvh, box: body.box } : null;
}

/** The colours the faces of each painted mesh have, null for the body's own among them. */
const shownColors = new WeakMap<PaintedMesh, ReadonlySet<string | null>>();

/**
 * The colours a body shows, as "#rrggbb": its own first, where a face is left bare, then those of its paint that a face
 * has. A colour painted over everywhere is not among them (paintColors lists it, as its strokes are still kept).
 */
export function shownPaintColors(shape: WorkplaneShape): string[] {
  const own = normalizeHexColor(shape.color);
  let painted: PaintedMesh | null = null;
  try {
    painted = paintedBodyMesh(shape);
  } catch {
    // Not to be laid just now: what the strokes say.
    return [...new Set([...(own ? [own] : []), ...paintColors(shape)])];
  }
  if (!painted) return own ? [own] : [];
  let shown = shownColors.get(painted);
  if (!shown) shownColors.set(painted, shown = new Set(painted.colors));
  return [...new Set([...(own && shown.has(null) ? [own] : []), ...paintColors(shape).filter((color) => shown.has(color))])];
}

/**
 * `after`, the body `before` with the colour `from` turned into `to` (shapesWithColorReplaced), shows the mesh it had
 * with that colour changed: known at once, where laying a few hundred strokes again takes seconds. Not where a "gaps"
 * stroke could tell the two colours apart before and cannot any more: that one is laid again.
 */
export function carryPaintedMesh(before: WorkplaneShape, after: WorkplaneShape, from: string, to: string) {
  if (!after.paint?.length) return;
  const [old, now] = [from.toLowerCase(), to.toLowerCase()];
  const repainted = before.paint !== after.paint;
  // Nor where a stroke that smooths found a border between the two colours that is none any more.
  if (repainted && before.paint?.some((stroke) => stroke.mode === "gaps" || stroke.mode === "smooth") && before.paint.some((stroke) => stroke.color?.toLowerCase() === now)) return;
  let painted: PaintedMesh | null = null;
  try {
    painted = paintedBodyMesh(before);
  } catch {
    // Not to be laid just now: the colour changes all the same, the body is laid when it is shown.
  }
  if (painted) rememberPaintedBodyMesh(after, repainted ? { ...painted, colors: painted.colors.map((color) => (color === old ? now : color)) } : painted, manifoldRevision());
}

/** Forget the painted meshes kept: in tests, on design switch, and when the editor closes (Antigravity round 40, point 9). */
export function clearPaintedMeshCache() {
  fillSurfaces.clear();
  paintedMeshCache.clear();
  paintedMeshFaces = 0;
  for (const entry of sightBodies) entry.geometry.dispose();
  sightBodies.clear();
  sightBodyFaces = 0;
}

/** The export meshes whose colours are known face by face, with those, while they are in use: what paintedWorldMesh made, and what a cut left of it. */
const paintedExportColors = new WeakMap<MeshData, string[]>();

/** Notes the colour of every face of an export mesh, for paintedExportFaceColors to give out. */
export function rememberExportFaceColors(mesh: MeshData, colors: string[]) {
  paintedExportColors.set(mesh, colors);
}

/** The colours an export mesh was noted with, or null. */
export function knownExportFaceColors(mesh: MeshData): string[] | null {
  const colors = paintedExportColors.get(mesh);
  return colors && colors.length === mesh.faces.length ? colors : null;
}

/**
 * A painted body as it is exported: its mesh in the world, cut along its strokes, and the colour of every
 * face, its own where no paint lies (for the 3MF's painted faces, threemfExport.ts).
 */
export function paintedWorldMesh(shape: WorkplaneShape): { mesh: MeshData; faceColors: string[] } | null {
  const painted = paintedBodyMesh(shape);
  if (!painted || !painted.colors.some(Boolean)) return null;
  const matrix = paintBodyMatrix(shape);
  const point = new THREE.Vector3();
  const flipped = mirroredAxisCount(shape) % 2 === 1;
  const mesh: MeshData = {
    name: shape.name.replace(/[^a-z0-9_-]+/gi, "_") || "shape",
    vertices: painted.vertices.map(([x, y, z]) => point.set(x, y, z).applyMatrix4(matrix).toArray() as Vec3),
    faces: painted.faces.map(([a, b, c]) => (flipped ? [a, c, b] : [a, b, c]) as [number, number, number]),
  };
  const faceColors = painted.colors.map((color) => color ?? shape.color);
  paintedExportColors.set(mesh, faceColors);
  return { mesh, faceColors };
}

/**
 * Another mesh cut along a painted body's strokes, as the body's own mesh is (paintMeshWithStrokes): a group showing
 * its parts' colours goes into a file as one mesh, and a patch of a part's paint smaller than one of its faces has no
 * faces of its own to take the paint's colour unless the strokes are cut into it too. `placement` takes the body's
 * place (where meshForShape stands it) to where `mesh` lies. Only the cuts are kept: which colour each face takes is
 * for the part it belongs to to say (multicolorExportSolids). Null when no stroke cuts anything.
 */
export function cutMeshAlongPaint(runtime: ManifoldToplevel, mesh: MeshData, shape: WorkplaneShape, placement: THREE.Matrix4): MeshData | null {
  // The borders a stroke that smooths has laid are no stroke's cut: they are those of the body's own painted mesh.
  const smoothed = Boolean(shape.paint?.some((stroke) => stroke.mode === "smooth"));
  if (!shape.paint?.length || !canPaintShape(shape) || !(smoothed || shape.paint.some(paintStrokeCuts))) return null;
  const toWorld = placement.clone().multiply(paintBodyMatrix(shape));
  const determinant = toWorld.determinant();
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-12) return null;
  // Mirrored on the way, the faces are turned back so the kernel takes the mesh as a solid.
  const turn = (faces: readonly (readonly [number, number, number])[]) => faces.map(([a, b, c]) => (determinant < 0 ? [a, c, b] : [a, b, c]) as [number, number, number]);
  const toBody = toWorld.clone().invert();
  const point = new THREE.Vector3();
  const local: MeshData = {
    name: mesh.name,
    vertices: mesh.vertices.map(([x, y, z]) => point.set(x, y, z).applyMatrix4(toBody).toArray() as Vec3),
    faces: turn(mesh.faces as Array<[number, number, number]>),
  };
  const strokes = shape.paint;
  type CutMesh = { vertices: Vec3[]; faces: [number, number, number][] };
  /** `part` divided where a border of the body's own painted mesh runs through one of its faces, null when none does. */
  const alongBorders = (part: CutMesh): CutMesh | null => {
    const own = paintedBodyMesh(shape);
    if (!own || !own.colors.some(Boolean)) return null;
    const painted: MeshData = { name: mesh.name, vertices: own.vertices, faces: own.faces };
    const target: MeshData = { name: mesh.name, vertices: part.vertices, faces: part.faces };
    const tree = paintedFaceTree(painted);
    try {
      const below = colorsOfFacesBelow(target, painted, own.colors.map((_, face) => face), tree.bvh);
      const divided = cutAlongFacePaint(runtime, target, painted, own.colors, below, tree.bvh, () => PAINT_TRANSFER_REACH);
      if (!divided || divided === "tooLong") return null;
      const vertices: Vec3[] = [];
      for (let at = 0; at < divided.positions.length; at += 3) vertices.push([divided.positions[at], divided.positions[at + 1], divided.positions[at + 2]]);
      const faces: [number, number, number][] = [];
      for (let at = 0; at < divided.faces.length; at += 3) faces.push([divided.faces[at], divided.faces[at + 1], divided.faces[at + 2]]);
      return { vertices, faces };
    } catch (error) {
      noteManifoldFault(error);
      return null;
    } finally {
      tree.dispose();
    }
  };
  const cut = (part: MeshData): CutMesh | null => {
    const painted = paintMeshWithStrokes(runtime, part, strokes, size3(shape), undefined, { cutsOnly: true });
    // Only a stroke the kernel cut in counts: closeSeams alone (shrunk faces dropped) changes the count of faces too, and
    // a mesh it tidied without a cut is no reason to skip the part's own faces (Antigravity round 29).
    const made = painted.faces.length && (painted.cuts ?? 0) > 0 ? painted : null;
    if (!smoothed) return made;
    // The mesh as it came is tried first: with the strokes' own lines cut in as well, slivers lie between those and the
    // smooth ones, and a sliver that could not be divided kept a jag of the old border.
    return alongBorders(part) ?? (made ? alongBorders(made) ?? made : null);
  };
  const placedBack = (cutMesh: { vertices: Vec3[]; faces: [number, number, number][] }): MeshData => ({
    name: mesh.name,
    vertices: cutMesh.vertices.map(([x, y, z]) => point.set(x, y, z).applyMatrix4(toWorld).toArray() as Vec3),
    faces: turn(cutMesh.faces),
  });
  const whole = cut(local);
  // Of parts that lie in each other the kernel can lose some on the way: a file had 1 % less of such a group.
  if (whole && sameVolume(drawnMeshVolume(whole), drawnMeshVolume(local))) return placedBack(whole);
  // A group of parts laid side by side is no closed mesh as a whole (where two parts touch, faces lie on each other):
  // the faces of the painted part's own (each a hair inside it) are cut on their own, the rest stays as it is.
  const own = facesInsideBody(local, paintBaseMesh(shape));
  if (own.length < 4 || own.length === local.faces.length) return null;
  const ownFaces = new Set(own);
  const part = cut({ name: local.name, vertices: local.vertices, faces: own.map((face) => local.faces[face]) });
  if (!part) return null;
  const base = part.vertices.length;
  return placedBack({
    vertices: [...part.vertices, ...local.vertices],
    faces: [...part.faces, ...local.faces.filter((_, face) => !ownFaces.has(face)).map(([a, b, c]) => [a + base, b + base, c + base] as [number, number, number])],
  });
}

/** The corners of the faces in one flat list, without first making a list of every number (`faces.flat()`). */
function flatFaceIndices(faces: readonly (readonly [number, number, number])[]) {
  const indices = new Uint32Array(faces.length * 3);
  for (let face = 0; face < faces.length; face += 1) {
    indices[face * 3] = faces[face][0];
    indices[face * 3 + 1] = faces[face][1];
    indices[face * 3 + 2] = faces[face][2];
  }
  return indices;
}

/** The faces of a mesh whose middle, a hair inside the face, lies inside a closed body (counted along a slanted ray). */
function facesInsideBody(mesh: MeshData, body: MeshData): number[] {
  if (!body.faces.length || !mesh.faces.length) return [];
  const positions = new Float32Array(body.vertices.length * 3);
  for (let index = 0; index < body.vertices.length; index += 1) {
    const [x, y, z] = body.vertices[index];
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
  }
  const geometry = new THREE.BufferGeometry();
  try {
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(flatFaceIndices(body.faces), 1));
    const bvh = new MeshBVH(geometry);
    const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0.5773, 0.5774, 0.5775).normalize());
    const triangle = new THREE.Triangle();
    const normal = new THREE.Vector3();
    const inside: number[] = [];
    // Corners reused for every face (Triangle.set copies them; Antigravity round 40, point 22).
    const cornerA = new THREE.Vector3();
    const cornerB = new THREE.Vector3();
    const cornerC = new THREE.Vector3();
    mesh.faces.forEach(([a, b, c], face) => {
      triangle.set(cornerA.fromArray(mesh.vertices[a]), cornerB.fromArray(mesh.vertices[b]), cornerC.fromArray(mesh.vertices[c]));
      if (triangle.getArea() < 1e-12) return;
      triangle.getMidpoint(ray.origin).addScaledVector(triangle.getNormal(normal), -0.02);
      if (bvh.raycast(ray, THREE.DoubleSide).length % 2 === 1) inside.push(face);
    });
    return inside;
  } finally {
    geometry.dispose();
  }
}

/** Faces this close to a painted face (mm) and turned the same way take its colour when a cut or a join made the mesh anew. */
const PAINT_TRANSFER_REACH = 0.02;
/** ... and on a round wall, whose facets the kernel laid anew, at most this much further (mm): see facetRises. */
const PAINT_ROUND_REACH = 0.25;
/** How far (sine) a facet of a round wall may lean along the direction the wall does not bend in: a cone's slanted
 * facets lean by up to 2 degrees, the first strip of most fillets by 3 or more. On fillets of 15 mm and more it can lean
 * less, and is then taken for the wall. */
const WALL_LEAN = 0.045;

/**
 * The colour of every face of an exported body that came from a painted one, or null when it did not.
 * The mesh paintedWorldMesh made has its colours; one that a hole cut from it or a join with a body of the
 * same colour made anew finds each face's colour on the painted mesh: the painted face nearest to its
 * middle, if the face lies on it, else the body's own colour.
 */
export function paintedExportFaceColors(mesh: MeshData, shape: WorkplaneShape | undefined): string[] | null {
  return knownExportFaceColors(mesh) ?? (shape ? paintOfExportFaces(mesh, shape)?.map((color) => color ?? shape.color) ?? null : null);
}

/** The colours a painted body has where each face of an export mesh made of it lies, undefined for one that lies on none of its faces; null for a body without paint. */
export function paintOfExportFaces(mesh: MeshData, shape: WorkplaneShape): (string | undefined)[] | null {
  const painted = paintedWorldMesh(shape);
  if (!painted) return null;
  const tree = paintedFaceTree(painted.mesh);
  try {
    return colorsOfFacesBelow(mesh, painted.mesh, painted.faceColors, tree.bvh);
  } finally {
    tree.dispose();
  }
}

/** The face of `painted` each face of `mesh` lies on (colorsOfFacesBelow), both in one frame. */
export function facesBelow(mesh: MeshData, painted: MeshData): (number | undefined)[] {
  const tree = paintedFaceTree(painted);
  try {
    return colorsOfFacesBelow(mesh, painted, painted.faces.map((_, face) => face), tree.bvh);
  } finally {
    tree.dispose();
  }
}

/**
 * A closed mesh divided along the borders of the colours of `painted`, which lies on it, with the colour of each face,
 * null for one that lies on none of it, and the face of `mesh` it is a part of (`source`). Null where none runs through a
 * face, or it would not close again or take too long.
 */
export function meshDividedAlongColors(runtime: ManifoldToplevel, mesh: MeshData, painted: MeshData, colors: readonly string[]): { mesh: MeshData; colors: (string | null)[]; source: number[] } | null {
  const tree = paintedFaceTree(painted);
  try {
    const below = colorsOfFacesBelow(mesh, painted, painted.faces.map((_, face) => face), tree.bvh);
    const cut = cutAlongFacePaint(runtime, mesh, painted, colors, below, tree.bvh, () => PAINT_TRANSFER_REACH);
    return cut && cut !== "tooLong" ? { mesh: meshOfFlat(mesh.name, cut), colors: cut.colors, source: cut.source } : null;
  } finally {
    tree.dispose();
  }
}

/** A painted mesh's faces in a tree to ask for the nearest; `bvh` gives a face by its place in the mesh. */
function paintedFaceTree(painted: MeshData) {
  const positions = new Float32Array(painted.vertices.length * 3);
  for (let index = 0; index < painted.vertices.length; index += 1) {
    const [x, y, z] = painted.vertices[index];
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
  }
  const geometry = new THREE.BufferGeometry();
  try {
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(flatFaceIndices(painted.faces), 1));
    // Indirect, so the tree leaves the faces in their order and a hit's face is the painted mesh's own.
    return { bvh: new MeshBVH(geometry, { indirect: true }), dispose: () => geometry.dispose() };
  } catch (error) {
    geometry.dispose();
    throw error;
  }
}

/**
 * For every face of `mesh`, the colour (`colors`, one per face of `painted`) of the face of `painted` it lies on: the
 * face nearest to its middle, within PAINT_TRANSFER_REACH (or `reachOf` the two faces) and turned the same way. Undefined
 * where it lies on none. `bvh`: the painted mesh's (paintedFaceTree).
 */
function colorsOfFacesBelow<T>(mesh: MeshData, painted: MeshData, colors: readonly T[], bvh: MeshBVH, reachOf: (face: number, old: number | null) => number = () => PAINT_TRANSFER_REACH): (T | undefined)[] {
  const triangle = new THREE.Triangle();
  const normal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const other = new THREE.Triangle();
  const otherNormal = new THREE.Vector3();
  const hitTarget = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  // Corners reused for every face (Triangle.set copies them): a large painted body made three new vectors per face twice over.
  const cornerA = new THREE.Vector3();
  const cornerB = new THREE.Vector3();
  const cornerC = new THREE.Vector3();
  return mesh.faces.map(([a, b, c], face) => {
    triangle.set(cornerA.fromArray(mesh.vertices[a]), cornerB.fromArray(mesh.vertices[b]), cornerC.fromArray(mesh.vertices[c]));
    triangle.getMidpoint(middle);
    triangle.getNormal(normal);
    const hit = bvh.closestPointToPoint(middle, hitTarget, 0, reachOf(face, null));
    // The reach passed only skips boxes of the tree farther away: the nearest face of a box within it is given
    // however far it is, and on a small mesh, all in one box, that was a face across the body.
    if (!hit || hit.faceIndex === undefined || hit.distance > reachOf(face, hit.faceIndex)) return undefined;
    const [i, j, k] = painted.faces[hit.faceIndex];
    other.set(cornerA.fromArray(painted.vertices[i]), cornerB.fromArray(painted.vertices[j]), cornerC.fromArray(painted.vertices[k])).getNormal(otherNormal);
    return otherNormal.dot(normal) > 0.9 ? colors[hit.faceIndex] : undefined;
  });
}

type SightBody = { shape: WorkplaneShape; revision: number; fontState: string; mesh: MeshData; bvh: MeshBVH; box: THREE.Box3; geometry: THREE.BufferGeometry };
/** The bodies looked past last, each with a tree over its own mesh: the next lasso over the same bodies builds none. */
const sightBodies = new Set<SightBody>();
/** Weak on both sides, as paintedByStrokes. */
const sightBodyByShape = new WeakMap<WorkplaneShape, WeakRef<SightBody>>();
let sightBodyFaces = 0;
/** At most this many distinct sight bodies kept: far more than one design shows, or every lasso over it would build all their trees again. */
const MAX_SIGHT_BODIES = 5000;
/** The faces the bodies kept may hold together. */
const MAX_SIGHT_FACES = 2_000_000;

function sightBody(given: WorkplaneShape): SightBody | null {
  const shape = given.paint ? { ...given, paint: undefined } : given;
  const revision = manifoldRevision();
  const fontState = paintFontState(shape);
  const fast = sightBodyByShape.get(given)?.deref();
  if (fast && sightBodies.has(fast) && fast.revision === revision && fast.fontState === fontState && sameShapeApartFromPlacement(fast.shape, shape)) {
    sightBodies.delete(fast);
    sightBodies.add(fast);
    return fast;
  }
  for (const entry of sightBodies) {
    if (entry.revision === revision && entry.fontState === fontState && sameShapeApartFromPlacement(entry.shape, shape)) {
      sightBodies.delete(entry);
      sightBodies.add(entry);
      sightBodyByShape.set(given, new WeakRef(entry));
      return entry;
    }
  }
  const mesh = paintBaseMesh(shape);
  if (!mesh.faces.length) return null;
  const positions = new Float32Array(mesh.vertices.length * 3);
  for (let index = 0; index < mesh.vertices.length; index += 1) {
    const [x, y, z] = mesh.vertices[index];
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
  }
  const geometry = new THREE.BufferGeometry();
  let made: SightBody;
  try {
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(flatFaceIndices(mesh.faces), 1));
    geometry.computeBoundingBox();
    made = { shape, revision, fontState, mesh, bvh: new MeshBVH(geometry), box: geometry.boundingBox!, geometry };
  } catch (error) {
    geometry.dispose();
    throw error;
  }
  sightBodies.add(made);
  sightBodyByShape.set(given, new WeakRef(made));
  sightBodyFaces += made.mesh.faces.length;
  while (sightBodies.size > MAX_SIGHT_BODIES || (sightBodies.size > 1 && sightBodyFaces > MAX_SIGHT_FACES)) {
    const dropped = sightBodies.values().next().value;
    if (!dropped) break;
    sightBodies.delete(dropped);
    sightBodyFaces -= dropped.mesh.faces.length;
    dropped.geometry.dispose();
  }
  return made;
}

/** A body that may stand between the eye and a surface: its tree, the way into its own frame, and its box in the world. */
export type PaintOccluder = { id: string; bvh: MeshBVH; into: THREE.Matrix4; box: THREE.Box3 };

/**
 * A body with only what hides something: a bundle with its see-through parts hidden, or null where nothing is left.
 * Hidden, not left out: the bundle's parts are fitted into its box, and all of them count for that.
 */
function opaqueBody(shape: WorkplaneShape): WorkplaneShape | null {
  if (shape.hidden || shape.hole || shape.transparent || isKeepShapeZone(shape)) return null;
  if (shape.groupOperation !== "bundle" || !shape.groupedShapes?.length) return shape;
  const parts = shape.groupedShapes.map(opaqueBody);
  if (parts.every((part) => part === null)) return null;
  if (parts.every((part, index) => part === shape.groupedShapes![index])) return shape;
  return { ...shape, groupedShapes: parts.map((part, index) => part ?? { ...shape.groupedShapes![index], hidden: true }) };
}

/**
 * The bodies of a design that hide what stands behind them: the solid ones in view. A hole, a sketch, a ruler or a
 * reference picture hides nothing, nor does a body drawn see-through.
 */
export function paintOccluders(shapes: readonly WorkplaneShape[]): PaintOccluder[] {
  return shapes.flatMap((given) => {
    const shape = given.previewOnly || isNonSolidShape(given) ? null : opaqueBody(given);
    if (!shape) return [];
    try {
      const body = sightBody(shape);
      if (!body) return [];
      const matrix = paintBodyMatrix(shape);
      return [{ id: shape.id, bvh: body.bvh, into: matrix.clone().invert(), box: body.box.clone().applyMatrix4(matrix) }];
    } catch (error) {
      noteManifoldFault(error);
      return [];
    }
  });
}

/** Whether a lasso's shape and a body's box can meet on the screen: false only where they surely do not. */
function lassoMeetsBox(view: PaintLassoView, outline: ReadonlyArray<[number, number]>, box: THREE.Box3) {
  const reach = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  const corner = new THREE.Vector3();
  for (let index = 0; index < 8; index += 1) {
    corner.set(index & 1 ? box.max.x : box.min.x, index & 2 ? box.max.y : box.min.y, index & 4 ? box.max.z : box.min.z).sub(view.origin as THREE.Vector3);
    const depth = corner.dot(view.forward as THREE.Vector3);
    // The eye stands beside the body or in it: no box on the screen to go by.
    if (view.perspective && depth <= 1e-6) return true;
    const scale = view.perspective ? 1 / depth : 1;
    const x = corner.dot(view.right as THREE.Vector3) * scale;
    const y = corner.dot(view.up as THREE.Vector3) * scale;
    reach.minX = Math.min(reach.minX, x);
    reach.maxX = Math.max(reach.maxX, x);
    reach.minY = Math.min(reach.minY, y);
    reach.maxY = Math.max(reach.maxY, y);
  }
  let left = true, right = true, below = true, above = true;
  for (const [x, y] of outline) {
    left &&= x < reach.minX;
    right &&= x > reach.maxX;
    below &&= y < reach.minY;
    above &&= y > reach.maxY;
  }
  return !(left || right || below || above);
}

/** A surface is looked at from the eye at places about this far apart (mm), at least and at most so many of them. */
const SIGHT_SPACING = 2;
const SIGHT_MIN_SAMPLES = 24;
const SIGHT_MAX_SAMPLES = 400;
/** A place counts as in sight when it shows this far round it too (mm): not through the gap between two bricks. */
const SIGHT_CLEAR = 0.3;

/**
 * A lasso drawn over several bodies at once, as a stroke of one of them (Discussion #3096): what the eye saw of it past
 * the other bodies (`others`, from paintOccluders; the body itself among them is left out). Of the body's surfaces inside
 * the shape - parted where they turn sharply, so a brick's front is one and its top another - only those of which a part
 * is in sight are painted, and those whole: the face a brick lies on another with stays clean, and a body wholly behind
 * others gets no stroke. Null when there is nothing to paint.
 */
export function paintLassoStrokeInSight(shape: WorkplaneShape, view: PaintLassoView, outline: ReadonlyArray<[number, number]>, settings: PaintToolSettings, others: readonly PaintOccluder[]): PaintStroke | null {
  const body = sightBody(shape);
  const matrix = paintBodyMatrix(shape);
  const worldBox = body ? body.box.clone().applyMatrix4(matrix) : null;
  if (!body || !worldBox || !lassoMeetsBox(view, outline, worldBox)) return null;
  const stroke = paintLassoStroke(shape, view, outline, settings);
  if (!stroke) return null;
  // The stroke laid alone, in a colour of its own, tells the faces it paints on the body by itself.
  const mark = "#010203";
  const laid = paintMeshWithStrokes(loadedManifoldRuntime(), body.mesh, [{ ...stroke, color: mark }], size3(shape));
  if (laid.skipped) return null;
  const eye = view.perspective ? new THREE.Vector3(view.origin.x, view.origin.y, view.origin.z) : null;
  const back = new THREE.Vector3(-view.forward.x, -view.forward.y, -view.forward.z).normalize();
  const right = new THREE.Vector3(view.right.x, view.right.y, view.right.z).normalize();
  const up = new THREE.Vector3(view.up.x, view.up.y, view.up.z).normalize();
  // Pre-filter occluders in orthographic view to those whose screen-space and depth bounds can actually intersect a ray
  // from this body (plus SIGHT_CLEAR margin) toward the eye, avoiding O(N^2) checks across hundreds of unrelated bodies.
  const projectBox = (box: THREE.Box3) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < 8; i += 1) {
      const cx = (i & 1 ? box.max.x : box.min.x) - view.origin.x;
      const cy = (i & 2 ? box.max.y : box.min.y) - view.origin.y;
      const cz = (i & 4 ? box.max.z : box.min.z) - view.origin.z;
      const x = cx * right.x + cy * right.y + cz * right.z;
      const y = cx * up.x + cy * up.y + cz * up.z;
      const z = -(cx * back.x + cy * back.y + cz * back.z);
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    return { minX, maxX, minY, maxY, minZ, maxZ };
  };
  const selfProj = !eye ? projectBox(worldBox) : null;
  const front = others.filter((other) => {
    if (other.id === shape.id) return false;
    if (!selfProj) return true;
    const op = projectBox(other.box);
    return op.minZ <= selfProj.maxZ + 1e-2
      && op.maxX >= selfProj.minX - SIGHT_CLEAR - 1e-2 && op.minX <= selfProj.maxX + SIGHT_CLEAR + 1e-2
      && op.maxY >= selfProj.minY - SIGHT_CLEAR - 1e-2 && op.minY <= selfProj.maxY + SIGHT_CLEAR + 1e-2;
  });
  if (view.cutAway || !front.length) return stroke;
  const mesh: WorkMesh = { positions: laid.vertices.flat(), faces: laid.faces.flat(), colors: laid.colors };
  const normals = faceNormals(mesh);
  const region = Uint8Array.from(laid.colors, (color) => (color === mark ? 1 : 0));
  const neighbours = faceNeighbours(mesh);
  const same = oneSurface(normals, new THREE.Vector3(1, 1, 1));
  const done = new Uint8Array(region.length);
  const ray = new THREE.Ray();
  const local = new THREE.Ray();
  const entry = new THREE.Vector3();
  const free = (point: THREE.Vector3) => {
    const towards = eye ? new THREE.Vector3().subVectors(eye, point) : back.clone();
    const distance = eye ? towards.length() : Number.POSITIVE_INFINITY;
    ray.direction.copy(towards.normalize());
    ray.origin.copy(point).addScaledVector(ray.direction, 1e-3);
    return front.every((other) => {
      const meets = other.box.containsPoint(ray.origin) || ray.intersectBox(other.box, entry);
      if (!meets) return true;
      local.copy(ray).applyMatrix4(other.into);
      // The bodies stand in the world at their own size: a way into a body's frame changes no length.
      return !other.bvh.raycastFirst(local, THREE.DoubleSide, 0, distance);
    });
  };
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const triangle = new THREE.Triangle(corners[0], corners[1], corners[2]);
  const setFace = (face: number) => corners.forEach((corner, at) => corner.fromArray(mesh.positions, mesh.faces[face * 3 + at] * 3));
  const seen: Array<{ point: PaintVec3; normal: PaintVec3 }> = [];
  let hidden = false;
  for (let start = 0; start < region.length; start += 1) {
    if (!region[start] || done[start]) continue;
    const surface = spread(mesh, neighbours, start, (from, to) => region[to] === 1 && !done[to] && same(from, to));
    const faces: number[] = [];
    const areas: number[] = [];
    let area = 0;
    const box = new THREE.Box3();
    for (let face = start; face < surface.length; face += 1) {
      if (!surface[face]) continue;
      done[face] = 1;
      setFace(face);
      corners.forEach((corner) => box.expandByPoint(corner));
      area += triangle.getArea();
      faces.push(face);
      areas.push(area);
    }
    if (area < 1e-9) continue;
    // Never wider than the surface is itself, or a narrow bevel beside another body's would count as hidden.
    const clear = Math.min(SIGHT_CLEAR, (area / Math.max(1e-6, box.getSize(new THREE.Vector3()).length())) / 4);
    const samples = Math.round(Math.min(SIGHT_MAX_SAMPLES, Math.max(SIGHT_MIN_SAMPLES, area / SIGHT_SPACING ** 2)));
    let found: { point: PaintVec3; normal: PaintVec3 } | null = null;
    for (let index = 0, at = 0; index < samples && !found; index += 1) {
      // Spread over the surface by its area, and in each face by a sequence that fills it evenly.
      const target = ((index + 0.5) / samples) * area;
      while (at < areas.length - 1 && areas[at] < target) at += 1;
      setFace(faces[at]);
      let u = (index * 0.7548776662466927 + 0.5) % 1;
      let v = (index * 0.5698402909980532 + 0.5) % 1;
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const point = corners[0].clone().multiplyScalar(1 - u - v).addScaledVector(corners[1], u).addScaledVector(corners[2], v);
      const world = point.clone().applyMatrix4(matrix);
      if (![[0, 0], [clear, 0], [-clear, 0], [0, clear], [0, -clear]].every(([x, y]) => free(world.clone().addScaledVector(right, x).addScaledVector(up, y)))) continue;
      found = { point: point.toArray(), normal: [normals[faces[at] * 3], normals[faces[at] * 3 + 1], normals[faces[at] * 3 + 2]] };
    }
    if (found) seen.push(found);
    else hidden = true;
  }
  if (!seen.length) return null;
  // A surface of very many facets is painted as one body's lasso does: there are more of them than a stroke can name.
  if (!hidden || seen.length > PAINT_MAX_PATH_POINTS) return stroke;
  return normalizePaintStroke({ ...stroke, path: seen.map((entry) => entry.point), normals: seen.map((entry) => entry.normal) });
}
