import * as THREE from "three";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { outwardFaceNormal } from "@/lib/layFlat";
import { angleAtVertex, angleBetweenFaces, anglesAgainstAxes, facetOfCurvedSurface, formatAxisAngles, formatFaceAngles, formatProtractorAngle, pointAsSeen, straightViewAxis, type ProtractorView } from "@/lib/protractor";
import { planarFaceTriangles } from "@/lib/rotationPivot";
import { shownNumber } from "@/lib/i18n";
import { findShapeObject, measuredShapeObject, opaqueShapeSurfaces, projectSegmentToScreen, projectToScreenInFront, tapePointWorld, tapeShapeDimensions, viewScreenSize, worldPointHidden, type TapePoint, type ThreeState } from "./ViewportOverlays";
import { mmPerScreenPixel } from "@/lib/workplaneGrid";
import { aimPickRay, firstShapeHit, RENDER_LAYER_SHAPES, worldTrianglePositions } from "./viewportPicking";
import { tapeAttachmentFromWorld } from "./viewportTape";

/**
 * The protractor (#1228): an angle measured on screen, from three points (the corner first, then one
 * on each side), between two flat faces, or of a line from two points against the axes (Discussion #2623). Like the tape measure it snaps to corners and edges and
 * follows the bodies it was placed on; unlike it, it keeps one measurement and none of it is saved.
 */

export type ProtractorKind = "points" | "faces" | "axes";

/** How many points a kind measured by points takes. */
export function protractorPointCount(kind: ProtractorKind) {
  return kind === "axes" ? 2 : 3;
}

/** A flat face clicked: where, and its outward normal - in the body's own frame when on a body, so it turns with it. */
/**
 * A clicked face: a point on it and its normal in the frame of its body. `sizes` are the body's width, height and depth
 * when it was clicked: most bodies are built at their size, not scaled, so a wedge made taller keeps its frame and only
 * its sizes tell how far its slope turned (Antigravity, round 31).
 */
export type ProtractorFace = { point: TapePoint; normal: [number, number, number]; worldNormal?: [number, number, number]; sizes?: [number, number, number] };

export type ProtractorModel = {
  kind: ProtractorKind;
  /** The corner first, then a point on each side; for the axes, the start and the end of the line. */
  points: TapePoint[];
  faces: ProtractorFace[];
  /** Where the next point or face would go, for the preview. */
  hoverPoint: TapePoint | null;
  hoverFace: ProtractorFace | null;
  /**
   * Set when the first point went down in a straight view (#1650): the axis it looked along and, in a
   * perspective, where the camera stood. The angle is then the one on the plane through the corner square to
   * it, as it showed, and stays so when the view turns afterwards.
   */
  view?: ProtractorView | null;
};

export const EMPTY_PROTRACTOR: ProtractorModel = { kind: "points", points: [], faces: [], hoverPoint: null, hoverFace: null, view: null };

/** The straight view (top, front, side) the camera looks along now, or null in a tilted view. */
export function protractorStraightView(state: ThreeState): ProtractorView | null {
  const normal = straightViewAxis(state.camera.getWorldDirection(new THREE.Vector3()));
  if (!normal) return null;
  const eye = state.camera instanceof THREE.PerspectiveCamera ? state.camera.getWorldPosition(new THREE.Vector3()) : null;
  return { normal, eye: eye ? { x: eye.x, y: eye.y, z: eye.z } : null };
}

/**
 * The points of a three-point measurement in the world, the corner first. Measured in a straight view, the two
 * side points are moved to where they showed on the plane through the corner, so legs, arc and number all give
 * the angle that was seen.
 */
function protractorPointsWorld(state: ThreeState, model: ProtractorModel, points: TapePoint[]) {
  const world = points.map((point) => tapePointWorld(state, point));
  const view = model.view;
  if (!view || world.length < 2) return world;
  return world.map((point, index) => (index === 0 ? point : new THREE.Vector3().copy(pointAsSeen(world[0], point, view))));
}

/** A run of a line on screen. `hidden`: a body stands in front of it, so it is drawn dashed and faint. */
type ProtractorPiece = { points: string; hidden: boolean };

export type ProtractorOverlayState = {
  signature: string;
  legs: Array<ProtractorPiece & { preview: boolean }>;
  /** The arc between the legs, drawn in 3D and projected, so it stays true in perspective. */
  arc: ProtractorPiece[];
  dots: Array<{ x: number; y: number; hidden: boolean }>;
  /** The outward normals of the clicked faces, as short strokes. */
  normals: Array<{ x1: number; y1: number; x2: number; y2: number; hidden: boolean }>;
  hover: { x: number; y: number; hidden: boolean } | null;
  label: { x: number; y: number; text: string } | null;
};

/** How long a face's normal stroke is drawn, in screen pixels. */
const PROTRACTOR_NORMAL_PIXELS = 30;
/** How many places along a leg or the arc are tested for a body in front: a few raycasts each, as for the tape measure's labels. */
const PROTRACTOR_HIDDEN_TESTS = 8;

/**
 * World length of the probe step used to project a face normal to screen space, sized in screen pixels so the
 * normal arrow does not vanish when zoomed far out (and stays in front of a perspective camera when zoomed close in).
 */
export function protractorNormalProbeLength(state: ThreeState, point: THREE.Vector3): number {
  const { height } = viewScreenSize(state);
  const camera = state.camera;
  camera.updateMatrixWorld();
  let perPixel = Number.NaN;
  let maxDepthStep = Number.POSITIVE_INFINITY;
  if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
    const persp = camera as THREE.PerspectiveCamera;
    const look = camera.getWorldDirection(new THREE.Vector3());
    const depth = point.clone().sub(camera.getWorldPosition(new THREE.Vector3())).dot(look);
    if (depth <= 0) return 0;
    perPixel = mmPerScreenPixel({ perspective: true, fovDegrees: persp.fov }, depth, height) / (persp.zoom || 1);
    maxDepthStep = depth * 0.25;
  } else if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
    const ortho = camera as THREE.OrthographicCamera;
    perPixel = mmPerScreenPixel({ perspective: false, top: ortho.top, bottom: ortho.bottom, zoom: ortho.zoom }, 0, height);
  }
  if (!Number.isFinite(perPixel) || perPixel <= 0) return 1;
  return Math.min(PROTRACTOR_NORMAL_PIXELS * perPixel, maxDepthStep);
}

/** `count` pieces from `a` to `b`. */
const along = (a: THREE.Vector3, b: THREE.Vector3, count: number) => Array.from({ length: count + 1 }, (_, index) => a.clone().lerp(b, index / count));

const screenPoints = (points: Array<{ x: number; y: number }>) => points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");

/**
 * A line in the room as screen runs, split where bodies hide it. Each of at most `tests` places is raycast
 * and stands for the pieces around it, so a long arc costs no more than a short one.
 */
function screenPieces(state: ThreeState, points: THREE.Vector3[], surfaces?: () => readonly THREE.Object3D[], tests = PROTRACTOR_HIDDEN_TESTS): ProtractorPiece[] {
  const pieceCount = points.length - 1;
  if (pieceCount < 1) return [];
  const every = Math.max(1, Math.ceil(pieceCount / tests));
  const tested = new Map<number, boolean>();
  const hidden = (piece: number) => {
    const probe = Math.min(pieceCount - 1, Math.floor(piece / every) * every + Math.floor(every / 2));
    if (!tested.has(probe)) tested.set(probe, worldPointHidden(points[probe].clone().lerp(points[probe + 1], 0.5), state, undefined, surfaces?.()));
    return tested.get(probe) as boolean;
  };
  const pieces: ProtractorPiece[] = [];
  let run: Array<{ x: number; y: number }> = [];
  let runHidden = false;
  const flush = () => {
    if (run.length > 1) pieces.push({ points: screenPoints(run), hidden: runHidden });
    run = [];
  };
  for (let piece = 0; piece < pieceCount; piece += 1) {
    const segment = projectSegmentToScreen(points[piece], points[piece + 1], state);
    if (!segment) {
      flush();
      continue;
    }
    const pieceHidden = hidden(piece);
    const last = run[run.length - 1];
    if (run.length > 0 && (pieceHidden !== runHidden || Math.abs(last.x - segment.x1) > 1e-6 || Math.abs(last.y - segment.y1) > 1e-6)) {
      flush();
    }
    if (run.length === 0) {
      run = [{ x: segment.x1, y: segment.y1 }];
      runHidden = pieceHidden;
    }
    run.push({ x: segment.x2, y: segment.y2 });
  }
  flush();
  return pieces;
}

const vectorOf = ([x, y, z]: [number, number, number]) => new THREE.Vector3(x, y, z);

/** The factor a normal's part along one side takes when that side went from `then` to `now`: 1 if either is not usable. */
const stretchBack = (then: number, now: number) => (then > 0 && now > 0 && Number.isFinite(then / now) ? then / now : 1);

/** A face's normal in the world, turned with its body; falls back to its stored world normal if the body is gone. */
export function protractorFaceNormalWorld(state: ThreeState, face: ProtractorFace) {
  const object = face.point.attachment ? measuredShapeObject(state, face.point.attachment.shapeId) : null;
  if (!object) return vectorOf(face.worldNormal ?? face.normal).normalize();
  const normal = vectorOf(face.normal);
  // Stretched along its sides since the click, a face turns as the inverse of the stretch (as normals do).
  if (face.sizes) {
    const now = tapeShapeDimensions(object);
    normal.set(normal.x * stretchBack(face.sizes[0], now[0]), normal.y * stretchBack(face.sizes[1], now[1]), normal.z * stretchBack(face.sizes[2], now[2]));
  }
  object.updateWorldMatrix(true, false);
  normal.applyMatrix3(new THREE.Matrix3().getNormalMatrix(object.matrixWorld));
  return normal.normalize();
}

/** A face given in the world (by a click, or by MCP), kept in the frame of the body it lies on. */
export function protractorFaceFromWorld(state: ThreeState, shapeId: string | null, point: THREE.Vector3, normal: THREE.Vector3, id: string): ProtractorFace {
  const attachment = shapeId ? tapeAttachmentFromWorld(state, shapeId, point, "surface") : null;
  const object = attachment ? findShapeObject(state, attachment.shapeId) : null;
  const world = normal.clone().normalize();
  const stored = world.clone();
  if (object) {
    object.updateWorldMatrix(true, false);
    stored.applyMatrix3(new THREE.Matrix3().getNormalMatrix(object.matrixWorld).invert()).normalize();
  }
  const sizes = object?.userData.tapeDimensions ? ([...tapeShapeDimensions(object)] as [number, number, number]) : undefined;
  return {
    point: { id, x: point.x, y: point.y, z: point.z, ...(attachment ? { attachment } : {}) },
    normal: [stored.x, stored.y, stored.z],
    ...(object ? { worldNormal: [world.x, world.y, world.z] as [number, number, number] } : {}),
    ...(sizes ? { sizes } : {}),
  };
}

/** Drops protractor points/faces attached to bodies that were removed, and hover previews on removed or hidden bodies. */
export function pruneProtractorModel(model: ProtractorModel, shapes: readonly { id: string; hidden?: boolean }[]): ProtractorModel {
  if (model.points.length === 0 && model.faces.length === 0 && !model.hoverPoint && !model.hoverFace) return model;
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  const pointAlive = (point: TapePoint) => !point.attachment || byId.has(point.attachment.shapeId);
  const hoverAlive = (point: TapePoint | null) => {
    if (!point?.attachment) return true;
    const shape = byId.get(point.attachment.shapeId);
    return Boolean(shape && !shape.hidden);
  };
  const points = model.points.filter(pointAlive);
  const faces = model.faces.filter((face) => pointAlive(face.point));
  const hoverPoint = model.hoverPoint && hoverAlive(model.hoverPoint) ? model.hoverPoint : null;
  const hoverFace = model.hoverFace && hoverAlive(model.hoverFace.point) ? model.hoverFace : null;
  if (points.length === model.points.length && faces.length === model.faces.length && hoverPoint === model.hoverPoint && hoverFace === model.hoverFace) {
    return model;
  }
  return {
    ...model,
    points,
    faces,
    hoverPoint,
    hoverFace,
    view: points.length === 0 ? null : model.view,
  };
}

/** Whether a triangle of a mesh lies in a flat face: one found in its plane that is no facet of a curved surface. */
function inFlatFace(positions: ArrayLike<number>, triangle: number) {
  const face = planarFaceTriangles(positions, triangle);
  return Boolean(face) && !facetOfCurvedSurface(positions, face!.triangles);
}

/** Per list of triangles, what was found for each triangle asked about: 0 not asked yet, 1 in a flat face, 2 not. */
const flatFaceAnswers = new WeakMap<object, Uint8Array>();

/**
 * inFlatFace, searched once for each triangle of a list: the pointer stays on one triangle for many moves, and both
 * searches go through the whole mesh. The answers hang on the list itself, which worldTrianglePositions hands out
 * again only while neither the geometry nor the body's place changed, so a changed body is searched anew.
 */
export function inFlatFaceKept(positions: ArrayLike<number>, triangle: number, search: (positions: ArrayLike<number>, triangle: number) => boolean = inFlatFace) {
  const triangleCount = Math.floor(positions.length / 9);
  if (!Number.isInteger(triangle) || triangle < 0 || triangle >= triangleCount) return search(positions, triangle);
  let answers = flatFaceAnswers.get(positions);
  if (!answers) {
    answers = new Uint8Array(triangleCount);
    flatFaceAnswers.set(positions, answers);
  }
  if (answers[triangle] === 0) answers[triangle] = search(positions, triangle) ? 1 : 2;
  return answers[triangle] === 1;
}

/**
 * The flat face under the pointer, or `curved` when the pointer is on a body but not on a flat face: a
 * facet of a round surface has no angle worth reading.
 */
export function pickProtractorFace(state: ThreeState, clientX: number, clientY: number): { shapeId: string; point: THREE.Vector3; normal: THREE.Vector3 } | "curved" | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state, { needsFace: true });
  if (!hit || hit.faceIndex === undefined || hit.faceIndex === null) return null;
  const mesh = hit.object as THREE.Mesh<THREE.BufferGeometry>;
  const positions = worldTrianglePositions(mesh);
  if (!inFlatFaceKept(positions, hit.faceIndex)) return "curved";
  const corner = (offset: number) => new THREE.Vector3().fromArray(positions, (hit.faceIndex! * 3 + offset) * 3);
  const normal = outwardFaceNormal(corner(0), corner(1), corner(2), state.raycaster.ray.direction);
  if (!normal) return "curved";
  return { shapeId: mesh.userData.shapeId as string, point: hit.point.clone(), normal: new THREE.Vector3(normal.x, normal.y, normal.z) };
}

/** The angle the model reads, in degrees, and its label; null until it is complete. */
export function protractorReading(state: ThreeState, model: ProtractorModel) {
  if (model.kind === "axes") {
    if (model.points.length < 2) return null;
    const [from, to] = model.points.map((point) => tapePointWorld(state, point));
    const angles = anglesAgainstAxes(from, to);
    return angles === null ? null : { angle: angles.x, axes: angles, text: formatAxisAngles(angles) };
  }
  if (model.kind === "points") {
    if (model.points.length < 3) return null;
    const [vertex, a, b] = protractorPointsWorld(state, model, model.points);
    const angle = angleAtVertex(vertex, a, b);
    return angle === null ? null : { angle, text: formatProtractorAngle(angle) };
  }
  if (model.faces.length < 2) return null;
  const angles = angleBetweenFaces(protractorFaceNormalWorld(state, model.faces[0]), protractorFaceNormalWorld(state, model.faces[1]));
  return angles === null ? null : { angle: angles.angle, other: angles.other, text: formatFaceAngles(angles) };
}

/** Points on the arc from `a` to `b` around `vertex`, `radius` out, in the plane the three span. */
function arcPoints(vertex: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
  const u = a.clone().sub(vertex).normalize();
  const w = b.clone().sub(vertex).normalize();
  const angle = u.angleTo(w);
  const across = w.clone().addScaledVector(u, -Math.cos(angle));
  // Straight (180°) or folded flat (0°): no plane to draw the arc in.
  if (across.lengthSq() < 1e-10) return null;
  across.normalize();
  const steps = Math.max(6, Math.ceil(angle / (Math.PI / 36)));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = (angle * index) / steps;
    return vertex.clone().addScaledVector(u, radius * Math.cos(t)).addScaledVector(across, radius * Math.sin(t));
  });
}

/** The protractor on screen; nothing in the scene itself. */
export function syncProtractorOverlay(
  state: ThreeState,
  active: boolean,
  model: ProtractorModel,
  overlayRef: MutableRefObject<ProtractorOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<ProtractorOverlayState | null>>,
) {
  const empty = model.points.length === 0 && model.faces.length === 0 && !model.hoverPoint && !model.hoverFace;
  if (!active || empty) {
    if (overlayRef.current) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }
  const next: ProtractorOverlayState = { signature: "", legs: [], arc: [], dots: [], normals: [], hover: null, label: null };
  const toScreen = (point: THREE.Vector3) => projectToScreenInFront(point, state);
  // The surfaces that can hide a point, gathered once per frame for all of the up to 27 hiding tests (Antigravity round 36).
  let surfaces: THREE.Mesh[] | null = null;
  const opaque = () => (surfaces ??= opaqueShapeSurfaces(state));
  const marker = (point: THREE.Vector3) => {
    const screen = toScreen(point);
    return screen ? { ...screen, hidden: worldPointHidden(point, state, undefined, opaque()) } : null;
  };
  const markersOf = (points: THREE.Vector3[]) => points.map(marker).filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  if (model.kind === "axes") {
    const withHover = model.hoverPoint && model.points.length < 2 ? [...model.points, model.hoverPoint] : model.points;
    const all = withHover.map((point) => tapePointWorld(state, point));
    const placed = all.slice(0, model.points.length);
    const hover = all.length > placed.length ? all[all.length - 1] : null;
    if (all.length === 2) {
      next.legs.push(...screenPieces(state, along(all[0], all[1], PROTRACTOR_HIDDEN_TESTS), opaque).map((piece) => ({ ...piece, preview: hover !== null })));
      const angles = anglesAgainstAxes(all[0], all[1]);
      const line = projectSegmentToScreen(all[0], all[1], state);
      if (angles && line) next.label = { x: (line.x1 + line.x2) / 2, y: (line.y1 + line.y2) / 2 - 18, text: formatAxisAngles(angles) };
    }
    next.dots = markersOf(placed);
    next.hover = hover ? marker(hover) : null;
  } else if (model.kind === "points") {
    const withHover = model.hoverPoint && model.points.length < 3 ? [...model.points, model.hoverPoint] : model.points;
    const all = protractorPointsWorld(state, model, withHover);
    const placed = all.slice(0, model.points.length);
    const hover = all.length > placed.length ? all[all.length - 1] : null;
    const vertexScreen = all.length ? toScreen(all[0]) : null;
    for (let index = 1; index < all.length; index += 1) {
      const preview = hover !== null && index === all.length - 1;
      next.legs.push(...screenPieces(state, along(all[0], all[index], PROTRACTOR_HIDDEN_TESTS), opaque).map((piece) => ({ ...piece, preview })));
    }
    next.dots = markersOf(placed);
    next.hover = hover ? marker(hover) : null;
    if (all.length === 3) {
      const [vertex, a, b] = all;
      const angle = angleAtVertex(vertex, a, b);
      const radius = 0.3 * Math.min(vertex.distanceTo(a), vertex.distanceTo(b));
      const arc = angle !== null && radius > 1e-6 ? arcPoints(vertex, a, b, radius) : null;
      if (arc) next.arc = screenPieces(state, arc, opaque);
      if (angle !== null) {
        // Beside the middle of the arc, out from the corner, so it does not sit on a leg.
        const middle = arc ? toScreen(arc[Math.floor(arc.length / 2)]) : vertexScreen;
        if (middle && vertexScreen) {
          const away = { x: middle.x - vertexScreen.x, y: middle.y - vertexScreen.y };
          const length = Math.hypot(away.x, away.y) || 1;
          next.label = { x: middle.x + (away.x / length) * 22, y: middle.y + (away.y / length) * 22, text: formatProtractorAngle(angle) };
        } else if (middle) {
          next.label = { x: middle.x, y: middle.y - 22, text: formatProtractorAngle(angle) };
        }
      }
    }
  } else {
    const faces = model.hoverFace && model.faces.length < 2 ? [...model.faces, model.hoverFace] : model.faces;
    const points = faces.map((face) => tapePointWorld(state, face.point));
    const screens = points.map(toScreen);
    faces.forEach((face, index) => {
      const start = screens[index];
      if (!start) return;
      const normal = protractorFaceNormalWorld(state, face);
      const probeLength = protractorNormalProbeLength(state, points[index]);
      if (!(probeLength > 0)) return;
      const unit = toScreen(points[index].clone().addScaledVector(normal, probeLength));
      if (!unit) return;
      const reach = Math.hypot(unit.x - start.x, unit.y - start.y);
      // A normal pointing straight at the camera or projecting off-plane has no stroke to draw.
      if (!Number.isFinite(reach) || reach < 1e-3) return;
      const scale = PROTRACTOR_NORMAL_PIXELS / reach;
      next.normals.push({ x1: start.x, y1: start.y, x2: start.x + (unit.x - start.x) * scale, y2: start.y + (unit.y - start.y) * scale, hidden: worldPointHidden(points[index], state, undefined, opaque()) });
    });
    next.dots = markersOf(points.slice(0, model.faces.length));
    next.hover = model.hoverFace && model.faces.length < 2 ? marker(points[points.length - 1]) : null;
    if (points.length === 2) {
      const preview = model.hoverFace !== null && model.faces.length < 2;
      next.legs.push(...screenPieces(state, along(points[0], points[1], PROTRACTOR_HIDDEN_TESTS), opaque).map((piece) => ({ ...piece, preview })));
      const angles = angleBetweenFaces(protractorFaceNormalWorld(state, faces[0]), protractorFaceNormalWorld(state, faces[1]));
      const line = projectSegmentToScreen(points[0], points[1], state);
      if (angles && line) next.label = { x: (line.x1 + line.x2) / 2, y: (line.y1 + line.y2) / 2 - 18, text: formatFaceAngles(angles) };
    }
  }
  const round = (value: number) => value.toFixed(1);
  next.signature = JSON.stringify([
    next.legs,
    next.arc,
    next.dots.map((dot) => [round(dot.x), round(dot.y), dot.hidden]),
    next.normals.map((stroke) => [round(stroke.x1), round(stroke.y1), round(stroke.x2), round(stroke.y2), stroke.hidden]),
    next.hover && [round(next.hover.x), round(next.hover.y), next.hover.hidden],
    next.label && [round(next.label.x), round(next.label.y), next.label.text],
  ]);
  if (overlayRef.current?.signature === next.signature) return;
  overlayRef.current = next;
  setOverlay(next);
}

export function ProtractorOverlay({ overlay }: { overlay: ProtractorOverlayState }) {
  return (
    <div className="protractor-overlay" aria-hidden="true">
      <svg className="tape-guides" width="100%" height="100%">
        {overlay.legs.map((leg, index) => (
          <polyline key={index} className={`protractor-leg ${leg.preview ? "preview" : ""} ${leg.hidden ? "hidden" : ""}`} points={leg.points} fill="none" />
        ))}
        {overlay.arc.map((piece, index) => (
          <polyline key={`arc-${index}`} className={`protractor-arc ${piece.hidden ? "hidden" : ""}`} points={piece.points} fill="none" />
        ))}
        {overlay.normals.map((stroke, index) => (
          <line key={`normal-${index}`} className={`protractor-normal ${stroke.hidden ? "hidden" : ""}`} x1={stroke.x1} y1={stroke.y1} x2={stroke.x2} y2={stroke.y2} />
        ))}
        {overlay.dots.map((dot, index) => (
          <circle key={`dot-${index}`} className={`protractor-point ${dot.hidden ? "hidden" : ""}`} cx={dot.x} cy={dot.y} r="4.5" />
        ))}
        {overlay.hover ? <circle className={`protractor-hover ${overlay.hover.hidden ? "hidden" : ""}`} cx={overlay.hover.x} cy={overlay.hover.y} r="5" /> : null}
      </svg>
      {overlay.label ? <span className="tape-label protractor-label" style={{ left: overlay.label.x, top: overlay.label.y }}>{shownNumber(overlay.label.text)}</span> : null}
    </div>
  );
}
