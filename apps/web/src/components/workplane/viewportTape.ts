"use client";

import { type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { sectionPointFromFrame, type SectionFrame, type SectionPlaneAxis } from "@/lib/sectionView";
import { type SectionLoop, type SectionPoint } from "@/lib/sectionSvg";
import { circlesOfLoop, sectionMeasurement, sectionPointsAcross, sectionPointToWorld, type SectionSnap } from "@/lib/sectionMeasure";
import * as THREE from "three";
import type { MeasurementAccuracy, WorkplaneShape } from "@/types/layerling";
import { preservesEdgeTreatmentSize, resizedImportedMeshPositions, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import { pointerReach } from "@/lib/pointerReach";
import { outwardFaceNormal } from "@/lib/layFlat";
import { axisLockedPoint, axisPointsOnPlane, axisPointsOnSegment, circleOfEdgePoints, TAPE_AXIS_TOLERANCE, closedRoundEdge, cornerOnRoundEdge, perpendicularFootOnPlane, perpendicularFootOnSegment, perpendicularPointsOnCircle, pointAcrossCircle, regularPolygonLoops, roundArcsOfEdgePath, roundEdgeMeasure } from "@/lib/tapeCircle";
import { planarFaces } from "@/lib/faceCentre";
import { fastEdgesGeometry } from "@/lib/fastEdgesGeometry";
import { wallThicknessAt } from "@/lib/tapeThickness";
import { triangleRim, type TapeElement, type Triangle, type Vec3 } from "@/lib/tapeElements";
import { aimPickRay, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { type ThreeState, type TapeAttachment, type TapeEdgeAttachment, type TapeModel, type TapeCandidate, type TapeCentre, type TapeCentreKind, activeClippingPlanes, hasActiveClipping, pointCutAway, projectPolylineToScreenRuns, projectSegmentToScreen, projectToScreenInFront, tapeShapeDimensions, formatMeasure, findShapeObject, worldPointHidden, opaqueShapeSurfaces, tapeEdgeWorldPoints, disposeObject } from "@/components/workplane/ViewportOverlays";
import { clamp, createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "./viewportShapeObjects";
import { matchTapeEdges, type TapeEdgeMatch } from "@/lib/tapeFollow";

/**
 * Raycasts only visible `THREE.Mesh` descendants of `targets`, skipping edge `LineSegments` (which lack a BVH)
 * and disabling `raycaster.firstHitOnly` while a section plane is active so cut-away front faces do not block interior walls.
 */
function intersectTargetMeshes(state: ThreeState, targets: readonly THREE.Object3D[]): THREE.Intersection[] {
  const meshes: THREE.Mesh[] = [];
  for (const target of targets) {
    if (!target.visible) continue;
    target.traverseVisible((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child);
    });
  }
  if (meshes.length === 0) return [];
  const raycaster = state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean };
  const previousFirstHitOnly = raycaster.firstHitOnly;
  if (hasActiveClipping(state) && previousFirstHitOnly) raycaster.firstHitOnly = false;
  try {
    return raycaster.intersectObjects(meshes, false);
  } finally {
    raycaster.firstHitOnly = previousFirstHitOnly;
  }
}

export function tapeAttachmentFromWorld(state: ThreeState, shapeId: string, world: THREE.Vector3, kind: TapeAttachment["kind"] = "surface"): TapeAttachment | null {
  const object = findShapeObject(state, shapeId);
  if (!object) return null;
  const dimensions = tapeShapeDimensions(object);
  const local = object.worldToLocal(world.clone());
  return {
    shapeId,
    kind,
    topologyKey: object.userData.tapeTopologyKey as string | undefined,
    normalized: [
      local.x / Math.max(0.001, dimensions[0]),
      local.y / Math.max(0.001, dimensions[1]),
      local.z / Math.max(0.001, dimensions[2]),
    ],
  };
}

/**
 * Line segments chained into paths where they run on, turning less than `tangentDegrees` from one to the next. The
 * search for arcs chains a coarse round edge too, whose sides turn further (Antigravity on #2497).
 */
export function chainTapeLineSegments(segments: Array<[THREE.Vector3, THREE.Vector3]>, tangentDegrees = 20) {
  if (segments.length <= 1) return segments.map(([a, b]) => [a, b]);
  const bounds = new THREE.Box3();
  segments.forEach(([a, b]) => {
    bounds.expandByPoint(a);
    bounds.expandByPoint(b);
  });
  const tolerance = Math.max(1e-6, bounds.getSize(new THREE.Vector3()).length() * 1e-5);
  const tangentLimit = Math.cos(THREE.MathUtils.degToRad(tangentDegrees));
  const unused = new Set(segments.map((_, index) => index));
  const paths: THREE.Vector3[][] = [];

  // Which segments end near a point, by grid cell: a dense mesh has thousands of segments, and
  // looking through all of them for every step of every path took seconds.
  const cell = tolerance * 2;
  const cellKey = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const grid = new Map<string, number[]>();
  segments.forEach(([a, b], index) => {
    [a, b].forEach((point) => {
      const key = cellKey(Math.floor(point.x / cell), Math.floor(point.y / cell), Math.floor(point.z / cell));
      const list = grid.get(key);
      if (list) {
        if (list[list.length - 1] !== index) list.push(index);
      } else {
        grid.set(key, [index]);
      }
    });
  });
  const near = (point: THREE.Vector3, into: Set<number>) => {
    const cx = Math.floor(point.x / cell);
    const cy = Math.floor(point.y / cell);
    const cz = Math.floor(point.z / cell);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          grid.get(cellKey(cx + dx, cy + dy, cz + dz))?.forEach((index) => {
            if (unused.has(index)) into.add(index);
          });
        }
      }
    }
  };

  while (unused.size > 0) {
    const firstIndex = unused.values().next().value as number;
    unused.delete(firstIndex);
    const path = [segments[firstIndex][0].clone(), segments[firstIndex][1].clone()];
    let extended = true;
    while (extended) {
      extended = false;
      const end = path[path.length - 1];
      const start = path[0];
      const candidates = new Set<number>();
      near(end, candidates);
      near(start, candidates);
      // The lowest index that fits wins, as when every unused segment was tried in turn.
      for (const index of [...candidates].sort((x, y) => x - y)) {
        const [a, b] = segments[index];
        const endDirection = end.clone().sub(path[path.length - 2]).normalize();
        const endOther = a.distanceTo(end) <= tolerance ? b : b.distanceTo(end) <= tolerance ? a : null;
        if (endOther && endDirection.dot(endOther.clone().sub(end).normalize()) >= tangentLimit) {
          path.push(endOther.clone());
          unused.delete(index);
          extended = true;
          break;
        }
        const startDirection = start.clone().sub(path[1]).normalize();
        const startOther = a.distanceTo(start) <= tolerance ? b : b.distanceTo(start) <= tolerance ? a : null;
        if (startOther && startDirection.dot(startOther.clone().sub(start).normalize()) >= tangentLimit) {
          path.unshift(startOther.clone());
          unused.delete(index);
          extended = true;
          break;
        }
      }
    }
    paths.push(path);
  }
  return paths;
}

type TapeLineCacheStamp = {
  geometry: THREE.BufferGeometry;
  position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  version: number;
  count: number;
  matrix: Float64Array;
};

function lineAttributeVersion(position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): number {
  return (position as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute
    ? (position as THREE.InterleavedBufferAttribute).data.version
    : ((position as THREE.BufferAttribute).version ?? 0);
}

function sameMatrixElements(a: Float64Array, b: readonly number[]) {
  for (let index = 0; index < 16; index += 1) {
    if (a[index] !== b[index]) return false;
  }
  return true;
}

function copyMatrixElements(elements: readonly number[]): Float64Array {
  const matrix = new Float64Array(16);
  for (let i = 0; i < 16; i += 1) matrix[i] = elements[i];
  return matrix;
}

function matchesLineStamp(stamp: TapeLineCacheStamp, child: THREE.Line, position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): boolean {
  if (stamp.geometry !== child.geometry || stamp.position !== position) return false;
  if (stamp.version !== lineAttributeVersion(position) || stamp.count !== position.count) return false;
  return sameMatrixElements(stamp.matrix, child.matrixWorld.elements);
}

function captureLineStamp(child: THREE.Line, position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): TapeLineCacheStamp {
  return {
    geometry: child.geometry,
    position,
    version: lineAttributeVersion(position),
    count: position.count,
    matrix: copyMatrixElements(child.matrixWorld.elements),
  };
}

export const tapePathCache = new WeakMap<THREE.Object3D, TapeLineCacheStamp & { paths: THREE.Vector3[][] }>();

/** The edge paths of a line in world space, chained where they run on; kept while the line and its matrix stay as they are. */
export function tapeWorldPaths(child: THREE.Line, position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.Vector3[][] {
  const cached = tapePathCache.get(child);
  if (cached && matchesLineStamp(cached, child, position)) {
    return cached.paths;
  }
  const paths: THREE.Vector3[][] = [];
  if ((child as THREE.LineSegments).isLineSegments) {
    const segments: Array<[THREE.Vector3, THREE.Vector3]> = [];
    for (let index = 0; index + 1 < position.count; index += 2) {
      segments.push([
        new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(child.matrixWorld),
        new THREE.Vector3().fromBufferAttribute(position, index + 1).applyMatrix4(child.matrixWorld),
      ]);
    }
    paths.push(...chainTapeLineSegments(segments));
  } else {
    const path: THREE.Vector3[] = [];
    for (let index = 0; index < position.count; index += 1) path.push(new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(child.matrixWorld));
    if ((child as THREE.LineLoop).isLineLoop && path.length > 2) path.push(path[0].clone());
    paths.push(path);
  }
  tapePathCache.set(child, { ...captureLineStamp(child, position), paths });
  return paths;
}

/** How close, in pixels, the pointer has to come to a perpendicular foot for it to catch (#589). */
export const TAPE_PERPENDICULAR_SNAP_PIXELS = 16;

export function surfaceHitWorldNormal(state: ThreeState, hit: THREE.Intersection): THREE.Vector3 | null {
  if (!hit.face || !(hit.object instanceof THREE.Mesh)) return null;
  const mesh = hit.object as THREE.Mesh<THREE.BufferGeometry>;
  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.getAttribute("position");
  if (!position) return null;
  const corner = (index: number) => new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld);
  const normal = outwardFaceNormal(corner(hit.face.a), corner(hit.face.b), corner(hit.face.c), state.raycaster.ray.direction);
  return normal ? new THREE.Vector3(normal.x, normal.y, normal.z).normalize() : null;
}

/** Whether a point lies on the surface of a mesh, at a face with this normal, and not where the section view cuts away. */
export function tapePointOnSurface(state: ThreeState, object: THREE.Object3D, point: THREE.Vector3, normal: THREE.Vector3) {
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(RENDER_LAYER_SHAPES);
  const notClipped = (at: THREE.Vector3) => !pointCutAway(state, at);
  const unit = normal.clone().normalize();
  for (const sign of [1, -1]) {
    raycaster.set(point.clone().addScaledVector(unit, 0.05 * sign), unit.clone().multiplyScalar(-sign));
    const hit = raycaster.intersectObject(object, false).find((entry) => entry.distance <= 0.1 && notClipped(entry.point));
    if (hit) return true;
  }
  return false;
}

/**
 * When the first point of a measurement has been placed, the foot of the perpendicular onto the
 * hovered face (or along the first face's normal across a bore) catches the pointer when it comes
 * near, or anywhere on the face while Shift is held (#589).
 */
export function snapSurfacePerpendicularPoint(
  state: ThreeState,
  surfaceHit: THREE.Intersection,
  hitNormal: THREE.Vector3 | null,
  startWorld: THREE.Vector3,
  startNormal: THREE.Vector3 | null,
  pointerX: number,
  pointerY: number,
  rect: DOMRect,
  shiftKey: boolean,
): THREE.Vector3 | null {
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(RENDER_LAYER_SHAPES);
  const notClipped = (point: THREE.Vector3) => !pointCutAway(state, point);
  const pointLiesOnMesh = (point: THREE.Vector3, normal: THREE.Vector3) => tapePointOnSurface(state, surfaceHit.object, point, normal);

  const candidates: THREE.Vector3[] = [];
  if (startNormal && startNormal.lengthSq() > 1e-12) {
    const direction = startNormal.clone().normalize();
    if (surfaceHit.point.clone().sub(startWorld).dot(direction) < 0) direction.negate();
    raycaster.set(startWorld.clone().addScaledVector(direction, 1e-3), direction);
    const hits = raycaster.intersectObject(surfaceHit.object, false).filter((entry) => notClipped(entry.point));
    if (hits.length > 0) {
      hits.sort((a, b) => a.point.distanceToSquared(surfaceHit.point) - b.point.distanceToSquared(surfaceHit.point));
      candidates.push(hits[0].point.clone());
    }
  }
  if (hitNormal) {
    const foot = perpendicularFootOnPlane(startWorld, surfaceHit.point, hitNormal);
    if (foot && pointLiesOnMesh(foot, hitNormal)) {
      candidates.push(foot);
    }
  }

  const projected = new THREE.Vector3();
  const snapReach = pointerReach(TAPE_PERPENDICULAR_SNAP_PIXELS);
  let best: { point: THREE.Vector3; screenDistance: number } | null = null;
  for (const candidate of candidates) {
    projected.copy(candidate).project(state.camera);
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) continue;
    const sx = ((projected.x + 1) / 2) * rect.width;
    const sy = ((1 - projected.y) / 2) * rect.height;
    const screenDistance = Math.hypot(pointerX - sx, pointerY - sy);
    if (screenDistance <= snapReach || shiftKey) {
      if (!best || screenDistance < best.screenDistance) {
        best = { point: candidate, screenDistance };
      }
    }
  }
  if (best) return best.point;

  if (shiftKey && hitNormal) {
    const baseInPlane = perpendicularFootOnPlane(startWorld, surfaceHit.point, hitNormal) ?? startWorld;
    const locked = axisLockedPoint(baseInPlane, surfaceHit.point, hitNormal);
    if (locked.distanceToSquared(startWorld) > 1e-12 && pointLiesOnMesh(locked, hitNormal)) {
      return locked;
    }
  }
  return null;
}

/** How close, in pixels, the pointer has to come to the centre of a face or of a round edge for it to catch (Discussion #610). */
export const TAPE_CENTRE_SNAP_PIXELS = 14;
/**
 * A mesh with more triangles than this has its faces' centres left out. Its faces are found once, the first time the
 * pointer is over it, as the picking tree of a large mesh is built on the first ray: about a third of a second at a
 * million triangles, and more the bigger the mesh.
 */
const TAPE_FACE_MAX_TRIANGLES = 1_000_000;

const tapeFaceCache = new WeakMap<THREE.BufferGeometry, {
  position: THREE.BufferAttribute;
  positionVersion: number;
  index: THREE.BufferAttribute | null;
  indexVersion: number;
  faces: ReturnType<typeof planarFaces>;
}>();

/**
 * The flat faces of a body's mesh, found the first time the tape measure points at it and kept while the mesh stays
 * as it is, so the pointer can go from face to face on a large mesh without it being searched again (Discussion #610).
 * Read in the mesh's own triangle order, the one a ray's hit names: a picking tree puts an index in front of an
 * imported mesh, or reorders the one there, the first time a ray is cast against it.
 */
export function tapeMeshFaces(mesh: THREE.Mesh) {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  if (!position || position.itemSize !== 3 || (position as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) return null;
  const index = geometry.index;
  const cached = tapeFaceCache.get(geometry);
  if (cached && cached.position === position && cached.positionVersion === position.version && cached.index === index && cached.indexVersion === (index?.version ?? -1)) {
    return cached.faces;
  }
  const faces = planarFaces(position.array, index?.array ?? null, TAPE_FACE_MAX_TRIANGLES);
  tapeFaceCache.set(geometry, { position, positionVersion: position.version, index, indexVersion: index?.version ?? -1, faces });
  return faces;
}

/**
 * A closed round edge in the room: the rim of a hole, of a cylinder, of a boss. `open` and `through` are worked out
 * when it is first offered (`through` means no face of the same body lies behind the opening along its axis, unlike a
 * blind pocket or cup). `inner`: a regular polygon's rim, such as a hexagon hole's, reaches in to the middle of its
 * sides, this far from its middle; `radius` is then the distance to its corners (Discussion #2464).
 */
export type TapeRim = { center: THREE.Vector3; radius: number; normal: THREE.Vector3; open?: boolean; through?: boolean; inner?: number };

const tapeRimCache = new WeakMap<THREE.Vector3[][], TapeRim[]>();
const tapeCadEdgeRimCache = new WeakMap<THREE.Object3D, {
  count: number;
  firstGeometry: THREE.BufferGeometry;
  firstVersion: number;
  lastGeometry: THREE.BufferGeometry;
  lastVersion: number;
  matrix: Float64Array;
  rims: TapeRim[];
}>();

/** Same full-circle check as `roundEdgeMeasure(points)?.full`, calling `circleOfEdgePoints` once instead of twice. */
function closedCircleRim(points: readonly THREE.Vector3[]): TapeRim | null {
  if (points.length < 4) return null;
  const circle = circleOfEdgePoints(points);
  if (!circle) return null;
  let longestSide = 0;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const side = points[index].distanceTo(points[index + 1]);
    if (side > longestSide) longestSide = side;
  }
  const gap = points[0].distanceTo(points[points.length - 1]);
  if (gap > longestSide * 1.01 + Math.max(1e-6, circle.radius * 1e-4)) return null;
  return { center: circle.center, radius: circle.radius, normal: circle.normal };
}

/**
 * The closed round and regular-polygon rims across a selected exact body's separate CAD display edges:
 * each OCCT edge is its own `THREE.Line`, so straight sides of a polygon hole or two half-circle arcs
 * only form a closed rim when read together.
 */
function tapeCadEdgeRims(parent: THREE.Object3D, lines: readonly THREE.Line[]): TapeRim[] {
  const first = lines[0];
  const last = lines[lines.length - 1];
  const firstVersion = (first.geometry.getAttribute("position") as THREE.BufferAttribute | undefined)?.version ?? 0;
  const lastVersion = (last.geometry.getAttribute("position") as THREE.BufferAttribute | undefined)?.version ?? 0;
  const cached = tapeCadEdgeRimCache.get(parent);
  if (
    cached
    && cached.count === lines.length
    && cached.firstGeometry === first.geometry
    && cached.firstVersion === firstVersion
    && cached.lastGeometry === last.geometry
    && cached.lastVersion === lastVersion
    && sameMatrixElements(cached.matrix, first.matrixWorld.elements)
  ) {
    return cached.rims;
  }
  const rims: TapeRim[] = [];
  const openPaths: THREE.Vector3[][] = [];
  const openSegments: Array<[THREE.Vector3, THREE.Vector3]> = [];
  for (const child of lines) {
    const position = child.geometry.getAttribute("position");
    if (!position || position.count < 2) continue;
    for (const points of tapeWorldPaths(child, position)) {
      const closed = closedCircleRim(points);
      if (closed) {
        rims.push(closed);
        continue;
      }
      if (points.length >= 2) {
        openPaths.push(points);
        for (let index = 0; index + 1 < points.length; index += 1) {
          openSegments.push([points[index], points[index + 1]]);
        }
      }
    }
  }
  if (openSegments.length > 0) {
    for (const chained of chainTapeLineSegments(openSegments)) {
      const closed = closedCircleRim(chained);
      if (closed) rims.push(closed);
    }
    regularPolygonLoops(openPaths).forEach((loop) => rims.push({ center: loop.center, radius: loop.radius, normal: loop.normal, inner: loop.inner }));
  }
  tapeCadEdgeRimCache.set(parent, {
    count: lines.length,
    firstGeometry: first.geometry,
    firstVersion,
    lastGeometry: last.geometry,
    lastVersion,
    matrix: copyMatrixElements(first.matrixWorld.elements),
    rims,
  });
  return rims;
}

/** The closed round edges among a line's edge paths, kept with the paths, which stay while the line and its matrix do. */
function tapePathRims(paths: THREE.Vector3[][]): TapeRim[] {
  const cached = tapeRimCache.get(paths);
  if (cached) return cached;
  const rims: TapeRim[] = [];
  for (const points of paths) {
    const closed = closedCircleRim(points);
    if (closed) rims.push(closed);
  }
  // The rims of regular polygons, whose straight sides are not chained into one path (Discussion #2464).
  regularPolygonLoops(paths).forEach((loop) => rims.push({ center: loop.center, radius: loop.radius, normal: loop.normal, inner: loop.inner }));
  tapeRimCache.set(paths, rims);
  return rims;
}

const tapeGeometryBoxCache = new WeakMap<THREE.BufferGeometry, { position: unknown; version: number; count: number; box: THREE.Box3 | null }>();

function geometryLocalBox(geometry: THREE.BufferGeometry): THREE.Box3 | null {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
  if (!position || position.count === 0) return null;
  const version = lineAttributeVersion(position);
  const cached = tapeGeometryBoxCache.get(geometry);
  if (cached && cached.position === position && cached.version === version && cached.count === position.count) return cached.box;
  let box: THREE.Box3 | null;
  if (!cached && version === 0 && geometry.boundingBox && !geometry.boundingBox.isEmpty()) {
    box = geometry.boundingBox.clone();
  } else if (position instanceof THREE.BufferAttribute && (cached || version !== 0)) {
    box = new THREE.Box3().setFromBufferAttribute(position);
  } else {
    geometry.computeBoundingBox();
    box = geometry.boundingBox ? geometry.boundingBox.clone() : null;
  }
  tapeGeometryBoxCache.set(geometry, { position, version, count: position.count, box });
  return box;
}

const rimCullViewProj = new THREE.Matrix4();

/**
 * Conservative 2D screen-space reach test for a world-space AABB: returns false only when every point
 * in the box lies strictly outside the camera depth range (including completely behind the camera) or
 * outside `pad` (`fixedPad` for tight snapOnly, else `maxScreenRadius + edgeReach + 2`) of `(pointerX, pointerY)`.
 */
function worldBoxNearPointer(
  minX: number, minY: number, minZ: number,
  maxX: number, maxY: number, maxZ: number,
  vp: readonly number[],
  dScreenScale: number,
  dClipWValid: boolean,
  rectWidth: number,
  rectHeight: number,
  pointerX: number,
  pointerY: number,
  fixedPad: number | null,
  edgeReach: number,
): boolean {
  if (rectWidth <= 0 || rectHeight <= 0) return true;
  if (fixedPad === null && !dClipWValid) return true;
  if (!Number.isFinite(minX) || !Number.isFinite(maxX)
    || !Number.isFinite(minY) || !Number.isFinite(maxY)
    || !Number.isFinite(minZ) || !Number.isFinite(maxZ)) {
    return true;
  }
  const dx = maxX - minX;
  const dy = maxY - minY;
  const dz = maxZ - minZ;
  const maxSpan = dx > dy ? (dx > dz ? dx : dz) : (dy > dz ? dy : dz);
  // sqrt(3) * 0.01 < 0.018, so `maxSpan * 0.018 >= diag * 0.01` without a Math.hypot call on culled boxes.
  const margin = maxSpan * 0.018 > 1e-2 ? maxSpan * 0.018 : 1e-2;
  const minX3 = minX - margin;
  const minY3 = minY - margin;
  const minZ3 = minZ - margin;
  const maxX3 = maxX + margin;
  const maxY3 = maxY + margin;
  const maxZ3 = maxZ + margin;

  let minSX = Infinity;
  let maxSX = -Infinity;
  let minSY = Infinity;
  let maxSY = -Infinity;
  let minW = Infinity;
  let allBehindNear = true;
  let allBeyondFar = true;
  let anyNonPositiveW = false;
  for (let corner = 0; corner < 8; corner += 1) {
    const x = corner & 1 ? maxX3 : minX3;
    const y = corner & 2 ? maxY3 : minY3;
    const z = corner & 4 ? maxZ3 : minZ3;
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
    if (!Number.isFinite(w) || !Number.isFinite(cz)) return true;
    // Linear frustum depth half-spaces (valid for perspective with w = -viewZ and orthographic with w = 1):
    // cz + w < 0 means strictly in front of the near plane or behind the camera eye; w - cz < 0 means beyond far.
    if (cz + w >= 0) allBehindNear = false;
    if (w - cz >= 0) allBeyondFar = false;
    if (!(w > 1e-4)) {
      anyNonPositiveW = true;
      continue;
    }
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    const invW = 1 / w;
    const sx = ((cx * invW + 1) * 0.5) * rectWidth;
    const sy = ((1 - cy * invW) * 0.5) * rectHeight;
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return true;
    if (sx < minSX) minSX = sx;
    if (sx > maxSX) maxSX = sx;
    if (sy < minSY) minSY = sy;
    if (sy > maxSY) maxSY = sy;
    if (w < minW) minW = w;
  }
  if (allBehindNear || allBeyondFar) return false;
  if (anyNonPositiveW) return true;
  let pad: number;
  if (fixedPad !== null) {
    pad = fixedPad;
  } else {
    const halfDiag = 0.5 * Math.hypot(maxX3 - minX3, maxY3 - minY3, maxZ3 - minZ3);
    const maxR = halfDiag * 1.15 + 1e-2;
    pad = (maxR * dScreenScale) / minW + edgeReach + 2;
  }
  return pointerX >= minSX - pad && pointerX <= maxSX + pad && pointerY >= minSY - pad && pointerY <= maxSY + pad;
}

/**
 * Arvo's exact affine AABB transform followed by `worldBoxNearPointer`: handles rotations, reflections,
 * and negative scales in 18 multiplies with zero allocations.
 */
function localBoxNearPointer(
  localBox: THREE.Box3,
  matrixWorld: THREE.Matrix4,
  vp: readonly number[],
  dScreenScale: number,
  dClipWValid: boolean,
  rectWidth: number,
  rectHeight: number,
  pointerX: number,
  pointerY: number,
  fixedPad: number | null,
  edgeReach: number,
): boolean {
  const lx0 = localBox.min.x, ly0 = localBox.min.y, lz0 = localBox.min.z;
  const lx1 = localBox.max.x, ly1 = localBox.max.y, lz1 = localBox.max.z;
  const e = matrixWorld.elements;
  const xa = e[0] * lx0, xb = e[0] * lx1;
  const ya = e[4] * ly0, yb = e[4] * ly1;
  const za = e[8] * lz0, zb = e[8] * lz1;
  const wx0 = (xa < xb ? xa : xb) + (ya < yb ? ya : yb) + (za < zb ? za : zb) + e[12];
  const wx1 = (xa > xb ? xa : xb) + (ya > yb ? ya : yb) + (za > zb ? za : zb) + e[12];

  const xc = e[1] * lx0, xd = e[1] * lx1;
  const yc = e[5] * ly0, yd = e[5] * ly1;
  const zc = e[9] * lz0, zd = e[9] * lz1;
  const wy0 = (xc < xd ? xc : xd) + (yc < yd ? yc : yd) + (zc < zd ? zc : zd) + e[13];
  const wy1 = (xc > xd ? xc : xd) + (yc > yd ? yc : yd) + (zc > zd ? zc : zd) + e[13];

  const xe = e[2] * lx0, xf = e[2] * lx1;
  const ye = e[6] * ly0, yf = e[6] * ly1;
  const ze = e[10] * lz0, zf = e[10] * lz1;
  const wz0 = (xe < xf ? xe : xf) + (ye < yf ? ye : yf) + (ze < zf ? ze : zf) + e[14];
  const wz1 = (xe > xf ? xe : xf) + (ye > yf ? ye : yf) + (ze > zf ? ze : zf) + e[14];

  return worldBoxNearPointer(wx0, wy0, wz0, wx1, wy1, wz1, vp, dScreenScale, dClipWValid, rectWidth, rectHeight, pointerX, pointerY, fixedPad, edgeReach);
}

/** How far the sides of a round edge may turn for the search for arcs to chain them, a little over ARC_MAX_STEP. */
const ARC_CHAIN_DEGREES = 47;

const tapeArcCache = new WeakMap<THREE.Object3D, TapeLineCacheStamp & { arcs: Array<{ center: THREE.Vector3; radius: number; normal: THREE.Vector3 }> }>();

/**
 * The round stretches of a line's edges that are no whole circle, in world space, kept while the line and its matrix
 * stay as they are. Its segments are chained here again, further round than for the tape measure, so the end of a
 * capsule of eight or twelve sides is one path too.
 */
function tapeLineArcs(child: THREE.Line, position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const cached = tapeArcCache.get(child);
  if (cached && matchesLineStamp(cached, child, position)) return cached.arcs;
  let paths: THREE.Vector3[][];
  if ((child as THREE.LineSegments).isLineSegments) {
    const segments: Array<[THREE.Vector3, THREE.Vector3]> = [];
    for (let index = 0; index + 1 < position.count; index += 2) {
      segments.push([
        new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(child.matrixWorld),
        new THREE.Vector3().fromBufferAttribute(position, index + 1).applyMatrix4(child.matrixWorld),
      ]);
    }
    paths = chainTapeLineSegments(segments, ARC_CHAIN_DEGREES);
  } else {
    paths = tapeWorldPaths(child, position);
  }
  const arcs = paths.flatMap((points) => (roundEdgeMeasure(points)?.full ? [] : roundArcsOfEdgePath(points)));
  tapeArcCache.set(child, { ...captureLineStamp(child, position), arcs });
  return arcs;
}

/**
 * The centres of the round stretches of the bodies' edges that are no whole circle (Discussion #2497): the ends of a
 * capsule, a rounded corner. "Point to point" offers them, so the end of a capsule can be put over the end of another
 * or over the tip of a cone. Only those within `reach` pixels of the pointer, and none a body hides or the section view
 * cuts away.
 */
export function tapeArcCentres(state: ThreeState, shapeIds: readonly string[], clientX: number, clientY: number, reach: number) {
  const found: Array<{ shapeId: string; point: THREE.Vector3 }> = [];
  // The surfaces that can hide a centre, gathered once for the whole pick.
  let opaque: THREE.Mesh[] | undefined;
  const surfaces = () => (opaque ??= opaqueShapeSurfaces(state));
  const rect = state.renderer.domElement.getBoundingClientRect();
  state.camera.updateMatrixWorld();
  const projected = new THREE.Vector3();
  // Only the centres near the pointer are looked at further: whether a body hides one takes a ray each.
  const nearPointer = (point: THREE.Vector3) => {
    projected.copy(point).project(state.camera);
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) return false;
    return Math.hypot(((projected.x + 1) / 2) * rect.width - (clientX - rect.left), ((1 - projected.y) / 2) * rect.height - (clientY - rect.top)) <= reach;
  };
  shapeIds.forEach((shapeId) => {
    const object = findShapeObject(state, shapeId);
    if (!object || !object.visible) return;
    object.updateWorldMatrix(true, true);
    object.traverseVisible((child) => {
      if (!(child instanceof THREE.Line)) return;
      const position = child.geometry.getAttribute("position");
      if (!position || position.count < 4) return;
      tapeLineArcs(child, position).forEach((arc) => {
        if (!nearPointer(arc.center)) return;
        if (pointCutAway(state, arc.center)) return;
        if (!worldPointHidden(arc.center, state, undefined, surfaces())) found.push({ shapeId, point: arc.center });
      });
    });
  });
  return found;
}

function tapeRimPass(body: THREE.Object3D, rim: TapeRim): { open: boolean; through: boolean } {
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(RENDER_LAYER_SHAPES);
  const distances = (origin: THREE.Vector3, direction: THREE.Vector3) => {
    raycaster.set(origin, direction);
    const found = raycaster.intersectObject(body, true).filter((entry) => entry.object instanceof THREE.Mesh).map((entry) => entry.distance).sort((a, b) => a - b);
    return found.filter((distance, index) => index === 0 || distance - found[index - 1] > 1e-4);
  };
  let through = true;
  const openAt = (point: THREE.Vector3) => {
    const along = distances(point.clone().addScaledVector(rim.normal, -0.05), rim.normal);
    const back = distances(point.clone().addScaledVector(rim.normal, 0.05), rim.normal.clone().negate());
    if ((along[0] ?? Infinity) <= 0.1 || (back[0] ?? Infinity) <= 0.1) return false;
    if (along.length > 0 || back.length > 0) through = false;
    return along.length % 2 === 0;
  };
  if (!openAt(rim.center)) return { open: false, through: false };
  // Open all the way out to near the rim, too: round a smaller hole in its middle, the face of a nut or of a plate
  // with a square hole is filled, though its middle is open (Discussion #2464).
  const across = new THREE.Vector3(1, 0, 0).cross(rim.normal);
  if (across.lengthSq() < 1e-6) across.set(0, 1, 0).cross(rim.normal);
  across.normalize().multiplyScalar((rim.inner ?? rim.radius) * 0.85);
  const open = [0, 1, 2].every((step) => openAt(rim.center.clone().add(across.clone().applyAxisAngle(rim.normal, (step * 2 * Math.PI) / 3))));
  return { open, through: open && through };
}

/**
 * Whether the middle of a round edge is open, as in a hole, or filled, as on the top of a cylinder or at the foot of
 * a boss standing on a plate: a face across the middle fills it, and so does the body itself when the middle lies
 * inside it, behind an odd number of its faces along the axis. The faces are counted once where the ray meets
 * several at one spot (the middle of a fan of triangles).
 */
export function tapeRimOpen(body: THREE.Object3D, rim: TapeRim) {
  return tapeRimPass(body, rim).open;
}

/**
 * The round edge a centre is the middle of, with its radius on the screen: the rim of the hole or of the cylinder, so
 * that the pick can tell its own edges from the others (Discussion #2464).
 */
export type TapeCentreRim = { center: THREE.Vector3; normal: THREE.Vector3; radius: number; screenRadius: number; inner?: number };
export type TapeCentreSnap = { candidate: TapeCandidate; distance: number; rim?: TapeCentreRim };

/**
 * How near the middle, in pixels, the pointer has to be for a centre to win over the edges of its own rim (Discussion
 * #2464). Over half the radius it always does, as before. A hole that is small on the screen - a 3 mm bolt hole in a
 * large part, seen whole - is all rim: everywhere in it the rim was nearer than the middle, so the rim won and the
 * middle was caught only by zooming far in. The smaller the hole on the screen, the further out the middle wins, up to
 * the whole reach of a centre; the rim of a larger one keeps its click, for its diameter.
 */
export function tapeCentreOwnRimReach(screenRadius: number, reach: number) {
  return Math.min(reach, Math.max(screenRadius / 2, reach - screenRadius));
}

/**
 * How wide a rim is on the screen where it is narrowest, from its middle: a circle seen at a slant is an ellipse, and
 * near its short axis the rim lies nearer the middle than its radius seen square (Antigravity on Discussion #2464).
 */
const narrowAcross = new THREE.Vector3();
const narrowU = new THREE.Vector3();
const narrowV = new THREE.Vector3();
const narrowSample = new THREE.Vector3();

export function tapeRimNarrowestOnScreen(
  rim: Pick<TapeRim, "center" | "normal" | "radius">,
  centre: { x: number; y: number },
  screenOf: (point: THREE.Vector3) => { x: number; y: number } | null,
) {
  if (Math.abs(rim.normal.x) < 0.9) narrowAcross.set(1, 0, 0);
  else narrowAcross.set(0, 1, 0);
  narrowU.copy(narrowAcross).cross(rim.normal).normalize();
  narrowV.copy(rim.normal).cross(narrowU).normalize();
  let narrowest = Infinity;
  for (let step = 0; step < 12; step += 1) {
    const angle = (step / 12) * Math.PI;
    narrowSample.copy(rim.center).addScaledVector(narrowU, Math.cos(angle) * rim.radius).addScaledVector(narrowV, Math.sin(angle) * rim.radius);
    const at = screenOf(narrowSample);
    if (at) narrowest = Math.min(narrowest, Math.hypot(at.x - centre.x, at.y - centre.y));
  }
  return Number.isFinite(narrowest) ? narrowest : null;
}

/**
 * Whether a point lies on a rim: as far from its axis as the rim, in the rim's plane, or with `anyHeight` anywhere on
 * the round wall it belongs to - on a hole small on the screen, where the rim at its far end lies round the same
 * pixels; on a larger one, that far rim's middle must not push aside the near rim (Antigravity on Discussion #2464).
 */
export function onTapeRimWall(point: THREE.Vector3, rim: Pick<TapeCentreRim, "center" | "normal" | "radius" | "inner">, anyHeight = true) {
  const offset = point.clone().sub(rim.center);
  const along = offset.dot(rim.normal);
  const tolerance = Math.max(1e-3, rim.radius * 0.1);
  if (!anyHeight && Math.abs(along) > tolerance) return false;
  const radial = offset.addScaledVector(rim.normal, -along).length();
  // A polygon's sides lie between the middle of each side and its corners (Discussion #2464).
  return radial >= (rim.inner ?? rim.radius) - tolerance && radial <= rim.radius + tolerance;
}

/**
 * The centres the tape measure offers near the pointer (Discussion #610): the middle of the flat face under it - the
 * centre of its area, which on a round face such as a cylinder's top is the centre of the circle - and the centre of
 * a closed round edge the pointer is inside or near, the rim of a hole, of a cylinder or of a boss, as tapeCircle
 * finds it. A facet of a round surface is no face with a middle, and a centre a body hides is not offered. `snap` is
 * the nearest within reach: a point fixed to its body like a corner, so a length typed for a measurement from one
 * centre to another moves the body centre to centre. A hole cut into a group counts as the group's, whose edges are
 * the ones drawn.
 */
export type TapeCentresOptions = {
  /** Only open rims (holes, tube bores) count, skipping solid cylinder/boss caps and edge-on rims (#2926). */
  holesOnly?: boolean;
  /** Also snap when the pointer ray passes anywhere inside a through-hole's opening (drag-and-drop "always" mode). */
  insideOpening?: boolean;
  /** Caller reads only `snap.candidate` (not `offers` or `snap.rim.screenRadius`), allowing tight reach culling. */
  snapOnly?: boolean;
  /** Shapes ignored when testing whether a surface hides a rim (reference images, previews). */
  ignoreOcclusion?: ReadonlySet<string>;
};

/** A hole viewed closer to edge-on than this (~2.9°) is an invisible sliver with an ambiguous normal side. */
const HOLE_EDGE_ON_SINE = 0.05;

export function tapeCentresNear(state: ThreeState, shapeIds: string[], clientX: number, clientY: number, allEdges = false, rimsOnly = false, options?: TapeCentresOptions): { offers: TapeCentre[]; snap: TapeCentreSnap | null } {
  const holesOnly = options?.holesOnly === true;
  const insideOpening = options?.insideOpening === true;
  const snapOnly = options?.snapOnly === true;
  const ignoreOcclusion = options?.ignoreOcclusion;
  // The surfaces that can hide a rim or a face's middle, gathered once for the whole pick.
  let opaque: THREE.Mesh[] | undefined;
  const surfaces = () => (opaque ??= ignoreOcclusion?.size
    ? opaqueShapeSurfaces(state).filter((mesh) => !ignoreOcclusion.has(mesh.userData.shapeId as string))
    : opaqueShapeSurfaces(state));
  const rect = state.renderer.domElement.getBoundingClientRect();
  const pointerX = clientX - rect.left;
  const pointerY = clientY - rect.top;
  const reach = pointerReach(TAPE_CENTRE_SNAP_PIXELS);
  const edgeReach = pointerReach(12);
  const targets = shapeIds.flatMap((id) => {
    const object = findShapeObject(state, id);
    return object && object.visible ? [object] : [];
  });
  if (targets.length === 0) return { offers: [], snap: null };
  state.camera.updateMatrixWorld();
  targets.forEach((target) => target.updateWorldMatrix(true, true));
  const projected = new THREE.Vector3();
  const screenOf = (point: THREE.Vector3) => {
    projected.copy(point).project(state.camera);
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) return null;
    return { x: ((projected.x + 1) / 2) * rect.width, y: ((1 - projected.y) / 2) * rect.height };
  };
  const notClipped = (point: THREE.Vector3) => !pointCutAway(state, point);
  const cameraPosition = state.camera.getWorldPosition(new THREE.Vector3());
  // Depth along the view direction: in a flat (orthographic) view the distance from the camera grows sideways too.
  const viewDirection = state.camera.getWorldDirection(new THREE.Vector3());
  type Found = { point: THREE.Vector3; kind: TapeCentreKind; shapeId: string; normal: THREE.Vector3 | null; distance: number; depth: number; rim?: TapeCentreRim };

  // The rims around or near the pointer, the nearest first; of two the same distance away, the one in front.
  const isPerspective = state.camera instanceof THREE.PerspectiveCamera;
  const cameraRight = new THREE.Vector3().setFromMatrixColumn(state.camera.matrixWorld, 0).normalize();
  rimCullViewProj.multiplyMatrices(state.camera.projectionMatrix, state.camera.matrixWorldInverse);
  const vp = rimCullViewProj.elements;
  const dClipX = vp[0] * cameraRight.x + vp[4] * cameraRight.y + vp[8] * cameraRight.z;
  const dClipY = vp[1] * cameraRight.x + vp[5] * cameraRight.y + vp[9] * cameraRight.z;
  const dClipW = vp[3] * cameraRight.x + vp[7] * cameraRight.y + vp[11] * cameraRight.z;
  const dClipWValid = Math.abs(dClipW) <= 1e-6;
  const dScreenScale = Math.hypot(dClipX * rect.width * 0.5, dClipY * rect.height * 0.5);
  const tmpSight = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();
  const tmpDelta = new THREE.Vector3();
  const tmpRayDelta = new THREE.Vector3();
  let rayOrigin: THREE.Vector3 | null = null;
  let rayDir: THREE.Vector3 | null = null;
  if (insideOpening) {
    aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
    rayOrigin = state.raycaster.ray.origin.clone();
    rayDir = state.raycaster.ray.direction.clone();
  }
  const rims: Array<{ rim: TapeRim; target: THREE.Object3D; distance: number; depth: number; screenRadius: number }> = [];
  const insideRims: Array<{ entry: (typeof rims)[number]; t: number; hit: THREE.Vector3 }> = [];
  const tightSnapCull = snapOnly && !insideOpening;
  const fixedPad = tightSnapCull ? reach + 3 : null;
  const rectWidth = rect.width;
  const rectHeight = rect.height;
  const considerRim = (rim: TapeRim, target: THREE.Object3D) => {
    if (!notClipped(rim.center)) return;
    if (holesOnly) {
      const sight = isPerspective ? tmpSight.copy(rim.center).sub(cameraPosition).normalize() : viewDirection;
      if (Math.abs(rim.normal.dot(sight)) < HOLE_EDGE_ON_SINE) return;
    }
    const centre = screenOf(rim.center);
    if (!centre) return;
    const distance = Math.hypot(pointerX - centre.x, pointerY - centre.y);
    // With snapOnly (and not insideOpening), only rims within reach + 2 px can ever snap or beat a coaxial rim.
    if (tightSnapCull && distance > reach + 2) return;
    const side = screenOf(tmpSide.copy(rim.center).addScaledVector(cameraRight, rim.radius));
    if (!side) return;
    const screenRadius = Math.hypot(side.x - centre.x, side.y - centre.y);
    let insideHitPoint: { t: number; hit: THREE.Vector3 } | null = null;
    if (insideOpening && rayOrigin && rayDir) {
      const denom = rim.normal.dot(rayDir);
      if (Math.abs(denom) >= 1e-6) {
        const t = tmpRayDelta.copy(rim.center).sub(rayOrigin).dot(rim.normal) / denom;
        if (t > 0) {
          const hit = rayOrigin.clone().addScaledVector(rayDir, t);
          if (hit.distanceTo(rim.center) <= (rim.inner ?? rim.radius) && notClipped(hit)) {
            insideHitPoint = { t, hit };
          }
        }
      }
    }
    if (distance > screenRadius + edgeReach && !insideHitPoint) return;
    const narrowRadius = snapOnly
      ? screenRadius
      : (tapeRimNarrowestOnScreen({ ...rim, radius: rim.inner ?? rim.radius }, centre, screenOf) ?? screenRadius);
    const entry = { rim, target, distance, depth: tmpDelta.copy(rim.center).sub(cameraPosition).dot(viewDirection), screenRadius: narrowRadius };
    if (distance <= screenRadius + edgeReach) rims.push(entry);
    if (insideHitPoint) insideRims.push({ entry, t: insideHitPoint.t, hit: insideHitPoint.hit });
  };
  const hasVisibleSiblingLine = (mesh: THREE.Mesh) => {
    const siblings = mesh.parent?.children;
    if (!siblings) return false;
    for (let i = 0; i < siblings.length; i += 1) {
      const sibling = siblings[i];
      if (sibling instanceof THREE.Line && sibling.visible) return true;
    }
    return false;
  };
  const acceptedLines: THREE.Line[] = [];
  const acceptedMeshes: THREE.Mesh[] = [];
  let cadMinX = Infinity, cadMinY = Infinity, cadMinZ = Infinity;
  let cadMaxX = -Infinity, cadMaxY = -Infinity, cadMaxZ = -Infinity;
  let cadCount = 0;
  let cadHasBox = false;
  let cadHasNonFinite = false;
  const scanTarget = (node: THREE.Object3D) => {
    if (!node.visible) return;
    if (node instanceof THREE.Line) {
      if (node.userData.cadDisplayEdge && node.parent) {
        cadCount += 1;
        const box = geometryLocalBox(node.geometry as THREE.BufferGeometry);
        if (box && !box.isEmpty()) {
          const lx0 = box.min.x, ly0 = box.min.y, lz0 = box.min.z;
          const lx1 = box.max.x, ly1 = box.max.y, lz1 = box.max.z;
          if (!Number.isFinite(lx0) || !Number.isFinite(lx1)
            || !Number.isFinite(ly0) || !Number.isFinite(ly1)
            || !Number.isFinite(lz0) || !Number.isFinite(lz1)) {
            cadHasNonFinite = true;
          } else {
            const e = node.matrixWorld.elements;
            const xa = e[0] * lx0, xb = e[0] * lx1;
            const ya = e[4] * ly0, yb = e[4] * ly1;
            const za = e[8] * lz0, zb = e[8] * lz1;
            const wx0 = (xa < xb ? xa : xb) + (ya < yb ? ya : yb) + (za < zb ? za : zb) + e[12];
            const wx1 = (xa > xb ? xa : xb) + (ya > yb ? ya : yb) + (za > zb ? za : zb) + e[12];
            const xc = e[1] * lx0, xd = e[1] * lx1;
            const yc = e[5] * ly0, yd = e[5] * ly1;
            const zc = e[9] * lz0, zd = e[9] * lz1;
            const wy0 = (xc < xd ? xc : xd) + (yc < yd ? yc : yd) + (zc < zd ? zc : zd) + e[13];
            const wy1 = (xc > xd ? xc : xd) + (yc > yd ? yc : yd) + (zc > zd ? zc : zd) + e[13];
            const xe = e[2] * lx0, xf = e[2] * lx1;
            const ye = e[6] * ly0, yf = e[6] * ly1;
            const ze = e[10] * lz0, zf = e[10] * lz1;
            const wz0 = (xe < xf ? xe : xf) + (ye < yf ? ye : yf) + (ze < zf ? ze : zf) + e[14];
            const wz1 = (xe > xf ? xe : xf) + (ye > yf ? ye : yf) + (ze > zf ? ze : zf) + e[14];
            if (wx0 < cadMinX) cadMinX = wx0;
            if (wy0 < cadMinY) cadMinY = wy0;
            if (wz0 < cadMinZ) cadMinZ = wz0;
            if (wx1 > cadMaxX) cadMaxX = wx1;
            if (wy1 > cadMaxY) cadMaxY = wy1;
            if (wz1 > cadMaxZ) cadMaxZ = wz1;
            cadHasBox = true;
          }
        }
      } else {
        const box = geometryLocalBox(node.geometry as THREE.BufferGeometry);
        if (box && !box.isEmpty() && localBoxNearPointer(box, node.matrixWorld, vp, dScreenScale, dClipWValid, rectWidth, rectHeight, pointerX, pointerY, fixedPad, edgeReach)) {
          acceptedLines.push(node);
        }
      }
    } else if (allEdges && node instanceof THREE.Mesh && !node.userData.shapeDecoration) {
      if (!hasVisibleSiblingLine(node)) {
        const box = geometryLocalBox(node.geometry as THREE.BufferGeometry);
        if (box && !box.isEmpty() && localBoxNearPointer(box, node.matrixWorld, vp, dScreenScale, dClipWValid, rectWidth, rectHeight, pointerX, pointerY, fixedPad, edgeReach)) {
          acceptedMeshes.push(node);
        }
      }
    }
    const children = node.children;
    for (let i = 0; i < children.length; i += 1) {
      scanTarget(children[i]);
    }
  };
  const collectCadEdges = (node: THREE.Object3D, into: Map<THREE.Object3D, THREE.Line[]>) => {
    if (!node.visible) return;
    if (node instanceof THREE.Line && node.userData.cadDisplayEdge && node.parent) {
      const group = into.get(node.parent);
      if (group) group.push(node);
      else into.set(node.parent, [node]);
    }
    const children = node.children;
    for (let i = 0; i < children.length; i += 1) {
      collectCadEdges(children[i], into);
    }
  };
  for (let tIndex = 0; tIndex < targets.length; tIndex += 1) {
    const target = targets[tIndex];
    acceptedLines.length = 0;
    acceptedMeshes.length = 0;
    cadCount = 0;
    cadMinX = Infinity; cadMinY = Infinity; cadMinZ = Infinity;
    cadMaxX = -Infinity; cadMaxY = -Infinity; cadMaxZ = -Infinity;
    cadHasBox = false;
    cadHasNonFinite = false;
    scanTarget(target);
    for (let i = 0; i < acceptedLines.length; i += 1) {
      const child = acceptedLines[i];
      const position = child.geometry.getAttribute("position");
      if (!position || position.count < 4) continue;
      tapePathRims(tapeWorldPaths(child, position)).forEach((rim) => considerRim(rim, target));
    }
    for (let i = 0; i < acceptedMeshes.length; i += 1) {
      const line = tapeEdgeLineForMesh(acceptedMeshes[i]);
      if (!line) continue;
      const position = line.geometry.getAttribute("position");
      if (!position || position.count < 4) continue;
      tapePathRims(tapeWorldPaths(line, position)).forEach((rim) => considerRim(rim, target));
    }
    if (cadCount > 0 && (cadHasNonFinite || (cadHasBox && worldBoxNearPointer(cadMinX, cadMinY, cadMinZ, cadMaxX, cadMaxY, cadMaxZ, vp, dScreenScale, dClipWValid, rectWidth, rectHeight, pointerX, pointerY, fixedPad, edgeReach)))) {
      const cadByParent = new Map<THREE.Object3D, THREE.Line[]>();
      collectCadEdges(target, cadByParent);
      cadByParent.forEach((cadLines, parent) => {
        tapeCadEdgeRims(parent, cadLines).forEach((rim) => considerRim(rim, target));
      });
    }
  }
  // Of two round one middle in one plane, the smaller: the hole in a nut, not the nut's own outline.
  rims.sort((a, b) => Math.round(a.distance) - Math.round(b.distance) || a.depth - b.depth || a.rim.radius - b.rim.radius);
  // The rims at the two ends of one hole, seen along it, lie round almost the same pixel: the one in front goes first,
  // whichever rounds a pixel nearer to the pointer (Discussion #2464).
  const coaxial = (a: TapeRim, b: TapeRim) => {
    if (Math.abs(a.radius - b.radius) > Math.max(1e-3, a.radius * 0.02) || Math.abs(a.normal.dot(b.normal)) < 0.9999) return false;
    const offset = b.center.clone().sub(a.center);
    return offset.addScaledVector(a.normal, -offset.dot(a.normal)).length() <= Math.max(1e-3, a.radius * 0.02);
  };
  let rimFound: Found | null = null;
  // A polygon only as the rim of a hole: the top of a box or a prism has the middle of its face already.
  // With holesOnly, solid cylinder/boss caps are left out too so flat faces keep their own placement snap (#2926).
  // Walk past hidden or closed rims instead of truncating at 4, stopping once no coaxial front rim can still be within 2 px.
  const needsOpen = (rim: TapeRim) => holesOnly || rim.inner !== undefined;
  const checkRim = (target: THREE.Object3D, rim: TapeRim) => {
    if (rim.open === undefined || rim.through === undefined) {
      const pass = tapeRimPass(target, rim);
      rim.open = pass.open;
      rim.through = pass.through;
    }
  };
  let first: (typeof rims)[number] | undefined;
  let chosen: (typeof rims)[number] | undefined;
  for (const entry of rims) {
    if (first && Math.round(entry.distance) - Math.round(first.distance) > 3) break;
    if (first && (entry.target !== first.target || !coaxial(first.rim, entry.rim) || Math.abs(entry.distance - first.distance) > 2 || entry.depth >= chosen!.depth)) continue;
    if (needsOpen(entry.rim) && entry.rim.open === false) continue;
    if (worldPointHidden(entry.rim.center, state, undefined, surfaces())) continue;
    if (needsOpen(entry.rim)) {
      checkRim(entry.target, entry.rim);
      if (!entry.rim.open) continue;
    }
    if (!first) first = entry;
    chosen = entry;
  }
  let insideSnap = false;
  if (insideOpening && (!chosen || chosen.distance > reach) && insideRims.length > 0) {
    insideRims.sort((a, b) => a.t - b.t || a.entry.rim.radius - b.entry.rim.radius);
    for (const candidate of insideRims) {
      const { entry, hit } = candidate;
      if (entry.rim.open === false || entry.rim.through === false) continue;
      if (worldPointHidden(entry.rim.center, state, undefined, surfaces()) || worldPointHidden(hit, state, undefined, surfaces())) continue;
      checkRim(entry.target, entry.rim);
      if (!entry.rim.open || !entry.rim.through) continue;
      chosen = entry;
      insideSnap = true;
      break;
    }
  }
  for (const entry of chosen ? [chosen] : []) {
    checkRim(entry.target, entry.rim);
    rimFound = {
      point: entry.rim.center,
      kind: entry.rim.open ? "hole" : "circle",
      shapeId: entry.target.userData.shapeId as string,
      normal: entry.rim.normal,
      distance: entry.distance,
      depth: entry.depth,
      rim: { center: entry.rim.center, normal: entry.rim.normal, radius: entry.rim.radius, screenRadius: entry.screenRadius, ...(entry.rim.inner !== undefined ? { inner: entry.rim.inner } : {}) },
    };
  }

  // The flat face under the pointer.
  let faceFound: Found | null = null;
  // Placing a shape asks for rims only: it has a face snap of its own, and finding a big mesh's faces takes time.
  if (!rimsOnly) aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = rimsOnly ? undefined : intersectTargetMeshes(state, targets).find((entry) => notClipped(entry.point));
  if (hit && hit.faceIndex !== undefined && hit.faceIndex !== null) {
    const mesh = hit.object as THREE.Mesh;
    const face = tapeMeshFaces(mesh)?.faceOf(hit.faceIndex);
    if (face && !face.curved) {
      mesh.updateWorldMatrix(true, false);
      const point = new THREE.Vector3(...face.centre).applyMatrix4(mesh.matrixWorld);
      const screen = notClipped(point) ? screenOf(point) : null;
      const normal = surfaceHitWorldNormal(state, hit);
      if (screen && !worldPointHidden(point, state, undefined, surfaces())) {
        faceFound = {
          point,
          kind: "face",
          shapeId: mesh.userData.shapeId as string,
          normal,
          distance: Math.hypot(pointerX - screen.x, pointerY - screen.y),
          depth: point.clone().sub(cameraPosition).dot(viewDirection),
        };
      }
    }
  }

  // A side of a hole is no face to measure from: the middle of a flat wall of a hexagon hole, seen at a slant, lay
  // nearer the pointer than the middle of the hole (Discussion #2464).
  if (faceFound && rimFound?.kind === "hole" && rimFound.rim && faceFound.shapeId === rimFound.shapeId && onTapeRimWall(faceFound.point, rimFound.rim)) {
    faceFound = null;
  }
  // The top of a cylinder has its middle twice, as a face and as a rim: shown once, a hole's first.
  const found: Found[] = [];
  if (faceFound && rimFound && faceFound.point.distanceTo(rimFound.point) <= 1e-3) {
    found.push(rimFound.kind === "hole" ? rimFound : { ...faceFound, distance: Math.min(faceFound.distance, rimFound.distance), rim: rimFound.rim });
  } else {
    if (faceFound) found.push(faceFound);
    if (rimFound) found.push(rimFound);
  }
  const offers = found.map((entry) => ({ x: entry.point.x, y: entry.point.y, z: entry.point.z, kind: entry.kind }));
  const nearest = found
    .filter((entry) => entry.distance <= reach || (insideSnap && entry === rimFound))
    .sort((a, b) => Math.round(a.distance) - Math.round(b.distance) || a.depth - b.depth)[0];
  const attachment = nearest ? tapeAttachmentFromWorld(state, nearest.shapeId, nearest.point) : null;
  if (!nearest || !attachment) return { offers, snap: null };
  const normal = nearest.normal;
  return {
    offers,
    snap: {
      distance: nearest.distance,
      ...(nearest.rim ? { rim: nearest.rim } : {}),
      candidate: {
        x: nearest.point.x,
        y: nearest.point.y,
        z: nearest.point.z,
        attachment,
        centre: nearest.kind,
        ...(normal ? { surfaceNormal: [normal.x, normal.y, normal.z] as [number, number, number] } : {}),
      },
    },
  };
}

/** Whether two lists of centres on offer are the same, so a move of the pointer that changes nothing redraws nothing. */
export function sameTapeCentres(a: readonly TapeCentre[] | undefined, b: readonly TapeCentre[] | undefined) {
  const first = a ?? [];
  const second = b ?? [];
  return first.length === second.length && first.every((centre, index) => centre.kind === second[index].kind
    && Math.hypot(centre.x - second[index].x, centre.y - second[index].y, centre.z - second[index].z) < 0.0001);
}

/**
 * The points of the face under the pointer that lie straight along X, Y or Z from the first point of a measurement and
 * within `reach` pixels of the pointer (Discussion #2464), as points on that body, nearest first.
 */
function straightOnFace(state: ThreeState, targets: THREE.Object3D[], clientX: number, clientY: number, startWorld: THREE.Vector3, startNormal: THREE.Vector3 | null, reach: number) {
  const notClipped = (point: THREE.Vector3) => !pointCutAway(state, point);
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = intersectTargetMeshes(state, targets).find((entry) => notClipped(entry.point));
  const normal = hit ? surfaceHitWorldNormal(state, hit) : null;
  if (!hit || !normal) return [];
  const rect = state.renderer.domElement.getBoundingClientRect();
  const shapeId = hit.object.userData.shapeId as string;
  const surfaceNormal: [number, number, number] = [normal.x, normal.y, normal.z];
  const found: Array<{ distance: number; candidate: TapeCandidate }> = [];
  for (const point of axisPointsOnPlane(startWorld, hit.point, normal)) {
    if (!notClipped(point)) continue;
    const projected = point.clone().project(state.camera);
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) continue;
    const distance = Math.hypot(clientX - rect.left - ((projected.x + 1) / 2) * rect.width, clientY - rect.top - ((1 - projected.y) / 2) * rect.height);
    if (distance > reach || !tapePointOnSurface(state, hit.object, point, normal)) continue;
    const attachment = tapeAttachmentFromWorld(state, shapeId, point);
    if (attachment) found.push({ distance, candidate: { x: point.x, y: point.y, z: point.z, attachment, surfaceNormal } });
  }
  found.sort((a, b) => a.distance - b.distance);
  // The foot of the right angle on this face, when the pointer is nearer to it, wins as before: on a slanted face the
  // two lie apart (Antigravity on Discussion #2464).
  if (found.length > 0) {
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    const square = snapSurfacePerpendicularPoint(state, hit, normal, startWorld, startNormal, pointerX, pointerY, rect, false);
    if (square && square.distanceTo(new THREE.Vector3(found[0].candidate.x, found[0].candidate.y, found[0].candidate.z)) > TAPE_AXIS_TOLERANCE) {
      const projected = square.clone().project(state.camera);
      if (Number.isFinite(projected.x) && Number.isFinite(projected.y) && projected.z >= -1 && projected.z <= 1
        && Math.hypot(pointerX - ((projected.x + 1) / 2) * rect.width, pointerY - ((1 - projected.y) / 2) * rect.height) < found[0].distance) return [];
    }
  }
  return found;
}

/** A mesh of more triangles than this gets no edges made for measuring: they would take too long to find. */
const TAPE_EDGES_MAX_TRIANGLES = 200_000;
// Plain bodies share one unit geometry: its edges are found once, each mesh gets a line of its own to stand where it does.
const tapeMadeEdges = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const tapeMadeLines = new WeakMap<THREE.Mesh, THREE.LineSegments>();

function tapeEdgeLineForMesh(mesh: THREE.Mesh): THREE.LineSegments | null {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const triangles = (geometry.index?.count ?? geometry.getAttribute("position")?.count ?? 0) / 3;
  if (triangles === 0 || triangles > TAPE_EDGES_MAX_TRIANGLES) return null;
  let edgeGeometry = tapeMadeEdges.get(geometry);
  if (!edgeGeometry) {
    edgeGeometry = fastEdgesGeometry(geometry, 25);
    tapeMadeEdges.set(geometry, edgeGeometry);
  }
  let line = tapeMadeLines.get(mesh);
  if (!line || line.geometry !== edgeGeometry) {
    line = new THREE.LineSegments(edgeGeometry);
    line.matrixAutoUpdate = false;
    line.matrixWorldAutoUpdate = false;
    tapeMadeLines.set(mesh, line);
  }
  line.matrixWorld.copy(mesh.matrixWorld);
  return line;
}

/**
 * The lines the tape measure catches on: the edge lines a body shows. With `allEdges`, a body that shows none - a plain
 * box that is not selected - gets the sharp edges of its mesh, made once, never drawn and never added to the scene.
 */
function tapeLinesOf(target: THREE.Object3D, allEdges: boolean): THREE.Line[] {
  const lines: THREE.Line[] = [];
  const meshes: THREE.Mesh[] = [];
  target.traverseVisible((child) => {
    if (child instanceof THREE.Line) {
      lines.push(child);
    } else if (allEdges && child instanceof THREE.Mesh && !child.userData.shapeDecoration) {
      meshes.push(child);
    }
  });
  for (const mesh of meshes) {
    if (mesh.parent?.children.some((sibling) => sibling instanceof THREE.Line && sibling.visible)) continue;
    const line = tapeEdgeLineForMesh(mesh);
    if (line) lines.push(line);
  }
  return lines;
}

const tapeShapeEdgePaths = new WeakMap<WorkplaneShape, THREE.Vector3[][]>();

/** Up to here the edges of a mesh are worked out when its body changes; a finer one is left to the check of before. */
const TAPE_FOLLOW_MAX_TRIANGLES = 30_000;
/** Fewer for one that keeps its bands: it changes at every step of a drag, a hollowed one only once it is hollowed again. */
const TAPE_FOLLOW_MAX_TRIANGLES_EACH_STEP = 4_000;
/** The same for the number of its edges. */
const TAPE_FOLLOW_MAX_EDGES = 3_000;

/**
 * A body of a mesh whose walls, fillets or chamfers keep their measure when its size changes (Discussion #3234): a hollowed
 * body is hollowed again, and one with treated edges keeps the bands along them. The corners inside it then lie at other
 * parts of its size. One that is tapered or twisted on top of that is left out.
 */
function keepsMeasuresInMesh(shape: WorkplaneShape) {
  const banded = preservesEdgeTreatmentSize(shape);
  return Boolean(shape.edgeTreatmentHistory?.length || banded)
    && (shape.importedMesh?.positions.length ?? 0) / 9 <= (banded ? TAPE_FOLLOW_MAX_TRIANGLES_EACH_STEP : TAPE_FOLLOW_MAX_TRIANGLES)
    && !shapeHasShapeDeform(shape);
}

/** The sharp edges of such a body, read from its mesh at its size: without its paint, which would cut its faces up. */
function edgesOfMeshBody(shape: WorkplaneShape): THREE.Vector3[][] {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(resizedImportedMeshPositions(shape), 3));
  geometry.translate(0, -shape.height / 2, 0);
  const edges = fastEdgesGeometry(geometry, 25);
  const paths = tapeWorldPaths(new THREE.LineSegments(edges), edges.getAttribute("position"));
  geometry.dispose();
  edges.dispose();
  return paths.length <= TAPE_FOLLOW_MAX_EDGES ? paths : [];
}

/**
 * The sharp edges of a body as it is described, whether drawn or not, in its own axes and in millimetres from its middle:
 * what matchTapeEdges compares when the body changes (Discussion #3165). The lines on the screen would not do: a chosen
 * body shows more of them than another, and the old body is no longer drawn. A body made of other bodies or of a mesh is
 * only stretched when its size changes, so its measurements need none of this; it has no edges here, unless its mesh is
 * made anew or keeps its bands (keepsMeasuresInMesh). Nor has a ruler, a stretched box, or a knurl, whose near two
 * thousand edges change in number and take a tenth of a second at every step.
 */
export function tapeEdgesOfShape(shape: WorkplaneShape): THREE.Vector3[][] {
  if ((shape.importedMesh && !keepsMeasuresInMesh(shape)) || shape.groupedShapes?.length || shape.kind === "ruler" || shape.kind === "knurl") return [];
  const known = tapeShapeEdgePaths.get(shape);
  if (known) return known;
  if (shape.importedMesh) {
    const paths = edgesOfMeshBody(shape);
    tapeShapeEdgePaths.set(shape, paths);
    return paths;
  }
  // Without its id, or a body whose tag is just shown turned over would be made turned over too; without its picture, which
  // would be loaded for nothing.
  const object = createShapeObject({
    ...shape, id: "", imagePlate: undefined, x: 0, z: 0, elevation: -shape.height / 2, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false,
  }, false, undefined, false, undefined, 0, true);
  object.updateMatrixWorld(true);
  const paths: THREE.Vector3[][] = [];
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || child.userData.shapeDecoration) return;
    const line = tapeEdgeLineForMesh(child);
    if (line) paths.push(...tapeWorldPaths(line, line.geometry.getAttribute("position")));
  });
  disposeObject(object);
  // Where two parts of a body touch, both have the edge: once is enough, and twice could not be told apart.
  const seen = new Set<string>();
  const single = paths.filter((path) => {
    const places = path.map((point) => point.toArray().map((value) => Math.round(value * 1e4) || 0).join(","));
    const key = places[0] <= places[places.length - 1] ? places.join(" ") : places.reverse().join(" ");
    return !seen.has(key) && Boolean(seen.add(key));
  });
  tapeShapeEdgePaths.set(shape, single);
  return single;
}

/**
 * The model with the form each measurement was taken on written to it where that is missing, as in a design saved while
 * long keys were left out: without one it counts as fitting any body. The same model when nothing was missing.
 */
export function withTapeTopologyKeys(model: TapeModel, shapeOf: (id: string) => WorkplaneShape | undefined): TapeModel {
  let filled = false;
  const keyed = <T extends { shapeId: string; topologyKey?: string }>(attachment: T): T => {
    const shape = attachment.topologyKey ? undefined : shapeOf(attachment.shapeId);
    if (!shape) return attachment;
    filled = true;
    return { ...attachment, topologyKey: tapeShapeTopologyKey(shape) };
  };
  const points = model.points.map((point) => (point.attachment ? { ...point, attachment: keyed(point.attachment) } : point));
  const segments = model.segments.map((segment) => (segment.edge ? { ...segment, edge: keyed(segment.edge) } : segment));
  return filled ? { ...model, points, segments } : model;
}

const sizeOfShape = (shape: WorkplaneShape): [number, number, number] => [shapeWidth(shape), shape.height, shapeDepth(shape)];

/**
 * What a change to the measured bodies does to the measurements (Discussion #3165): the places of the points on their
 * corners and edges as the bodies are now, by point id, and the edges measured whole, by segment id. `before` holds each
 * body as it was, when the measurements fitted it. A point on a face, a body without edges of its own and a body of
 * another form are left out; for those the caller decides.
 */
export function followTapeEdges(model: Pick<TapeModel, "points" | "segments">, before: ReadonlyMap<string, WorkplaneShape>, now: ReadonlyMap<string, WorkplaneShape>) {
  const matches = new Map<string, { match: TapeEdgeMatch; from: [number, number, number]; to: [number, number, number] } | null>();
  const matchOf = (id: string) => {
    const known = matches.get(id);
    if (known !== undefined) return known;
    const was = before.get(id);
    const is = now.get(id);
    // The same mesh at another size is only stretched, as a hollowed body is until it has been hollowed again.
    const stretched = was?.importedMesh && was.importedMesh === is?.importedMesh && !preservesEdgeTreatmentSize(was) && !preservesEdgeTreatmentSize(is);
    const changed = was && is && was !== is && !stretched && was.kind === is.kind && shapeGeometrySignature(was) !== shapeGeometrySignature(is);
    const match = changed ? matchTapeEdges(tapeEdgesOfShape(was), tapeEdgesOfShape(is)) : null;
    const found = match && was && is ? { match, from: sizeOfShape(was), to: sizeOfShape(is) } : null;
    matches.set(id, found);
    return found;
  };
  const inMillimetres = (place: readonly number[], size: readonly number[]) => new THREE.Vector3(place[0] * size[0], place[1] * size[1], place[2] * size[2]);
  const inParts = (place: THREE.Vector3, size: readonly number[]): [number, number, number] => [
    place.x / Math.max(0.001, size[0]), place.y / Math.max(0.001, size[1]), place.z / Math.max(0.001, size[2]),
  ];
  const places = new Map<string, [number, number, number]>();
  model.points.forEach(({ id, attachment }) => {
    if (!attachment || attachment.kind === "surface" || !attachment.kind) return;
    const body = matchOf(attachment.shapeId);
    const place = body?.match.point(inMillimetres(attachment.normalized, body.from), attachment.kind === "vertex");
    if (body && place) places.set(id, inParts(place, body.to));
  });
  const edges = new Map<string, Array<[number, number, number]>>();
  model.segments.forEach(({ id, edge }) => {
    const body = edge ? matchOf(edge.shapeId) : null;
    const points = edge && body?.match.edge(edge.normalizedPoints.map((place) => inMillimetres(place, body.from)));
    if (body && points) edges.set(id, points.map((point) => inParts(point, body.to)));
  });
  return { places, edges };
}

const tapeFaceElements = new WeakMap<readonly number[], { place: string; triangles: Triangle[]; boundary: Array<[Vec3, Vec3]> }>();

/** A face of more triangles than this is taken as the point pointed at: its rim would take too long on every move. */
const TAPE_ELEMENT_MAX_TRIANGLES = 20_000;

/**
 * The element a tape candidate stands for, for the distance between two elements and for highlighting what a point
 * was put on: the whole edge, the whole flat face, or the point itself. A full circle stands for its centre, as the
 * measure tools of slicers and CAD programs take it.
 */
export function tapeElementOf(state: ThreeState, candidate: TapeCandidate, clientX: number, clientY: number, between: boolean): TapeElement {
  const at: Vec3 = [candidate.x, candidate.y, candidate.z];
  if (candidate.centre || candidate.pointId || candidate.attachment?.kind === "vertex") return { kind: "point", at };
  const edge = candidate.circleEdge ?? candidate.edge;
  if (edge) {
    const points = tapeEdgeWorldPoints(state, edge);
    // An edge the section view cuts into reaches where nothing is seen, as a face does: only the point is taken.
    if (points.length < 2 || (hasActiveClipping(state) && points.some((point) => pointCutAway(state, point)))) return { kind: "point", at };
    const path = points.map((point): Vec3 => [point.x, point.y, point.z]);
    const circle = points[0].distanceTo(points[points.length - 1]) < 1e-3 ? circleOfEdgePoints(points) : null;
    // Between two elements the circle stands for its centre; a point of an ordinary measurement stays where it was put.
    if (circle) return { kind: "point", at: between ? [circle.center.x, circle.center.y, circle.center.z] : at, outline: path };
    return { kind: "line", at, path };
  }
  if (candidate.attachment?.kind !== "surface") return { kind: "point", at };
  const object = findShapeObject(state, candidate.attachment.shapeId);
  if (!object) return { kind: "point", at };
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = intersectTargetMeshes(state, [object]).find((entry) => !pointCutAway(state, entry.point));
  if (!hit || hit.faceIndex === undefined || hit.faceIndex === null) return { kind: "point", at };
  const mesh = hit.object as THREE.Mesh;
  const faces = tapeMeshFaces(mesh);
  const face = faces?.faceOf(hit.faceIndex);
  if (!faces || !face || face.curved) return { kind: "point", at };
  const indices = faces.trianglesOf(hit.faceIndex);
  if (indices.length === 0 || indices.length > TAPE_ELEMENT_MAX_TRIANGLES) return { kind: "point", at };
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const index = geometry.index;
  mesh.updateWorldMatrix(true, false);
  const corner = new THREE.Vector3();
  const vertex = (triangle: number, step: number): Vec3 => {
    const slot = triangle * 3 + step;
    corner.fromBufferAttribute(position, index ? index.getX(slot) : slot).applyMatrix4(mesh.matrixWorld);
    return [corner.x, corner.y, corner.z];
  };
  const place = mesh.matrixWorld.elements.join(",");
  let made = tapeFaceElements.get(indices);
  if (!made || made.place !== place) {
    const triangles = indices.map((triangle): Triangle => [vertex(triangle, 0), vertex(triangle, 1), vertex(triangle, 2)]);
    made = { place, triangles, boundary: triangleRim(triangles) };
    tapeFaceElements.set(indices, made);
  }
  // A face the section view cuts into reaches where nothing is seen: only the point pointed at is taken.
  if (hasActiveClipping(state) && made.boundary.some(([end]) => pointCutAway(state, corner.set(...end)))) return { kind: "point", at };
  const normal = surfaceHitWorldNormal(state, hit);
  if (!normal) return { kind: "point", at };
  return { kind: "face", at, normal: [normal.x, normal.y, normal.z], triangles: made.triangles, boundary: made.boundary };
}

export function pickModelTapeCandidate(
  state: ThreeState,
  shapeIds: string[],
  clientX: number,
  clientY: number,
  startWorld?: THREE.Vector3 | null,
  startNormal?: THREE.Vector3 | null,
  shiftKey = false,
  /** Leave out corners and edges a body hides, so a click lands on what is seen (the protractor, #1228). */
  skipHidden = false,
  /** Measuring whole edges: a round rim wins over a corner that only sits on it (the end of a cylinder's side line). */
  preferRoundRim = false,
  /** The centre of a face or a round edge within reach (Discussion #610), from tapeCentresNear. */
  centre: TapeCentreSnap | null = null,
  /** Offer the edges and corners of bodies that show no edge lines too: between two elements any body is measured. */
  allEdges = false,
): TapeCandidate | null {
  const rect = state.renderer.domElement.getBoundingClientRect();
  const pointerX = clientX - rect.left;
  const pointerY = clientY - rect.top;
  // A finger reaches further than a mouse pointer (#337).
  const vertexReach = pointerReach(9);
  const edgeReach = pointerReach(12);
  const perpReach = pointerReach(TAPE_PERPENDICULAR_SNAP_PIXELS);
  const targets = shapeIds.flatMap((id) => {
    const object = findShapeObject(state, id);
    return object && object.visible ? [object] : [];
  });
  if (targets.length === 0) return null;

  state.camera.updateMatrixWorld();
  targets.forEach((target) => target.updateWorldMatrix(true, true));
  const vertexCandidates: Array<{ distance: number; candidate: TapeCandidate }> = [];
  const edgeCandidates: Array<{ distance: number; perpendicular?: boolean; pointerDistance?: number; candidate: TapeCandidate; round?: ReturnType<typeof closedRoundEdge> }> = [];
  // The second point straight along X, Y or Z from the first, on an edge near the pointer (Discussion #2464).
  const straightOnEdges: Array<{ distance: number; candidate: TapeCandidate }> = [];
  const straightAlong = Boolean(startWorld) && !shiftKey;
  const projected = new THREE.Vector3();
  // A corner or an edge the section view has cut away is not drawn, so no point goes there either: the pick goes on to
  // what is seen, as for faces (Antigravity on Discussion #2123).
  const notClipped = (point: THREE.Vector3) => !pointCutAway(state, point);

  targets.forEach((target) => {
    const shapeId = target.userData.shapeId as string;
    tapeLinesOf(target, allEdges).forEach((child) => {
      const position = child.geometry.getAttribute("position");
      if (!position || position.count < 2) return;
      // The chained edge paths only change with the line or its matrix, not with the pointer;
      // rebuilding them on every move took seconds on a dense imported mesh.
      const paths = tapeWorldPaths(child, position);

      paths.forEach((worldPoints, pathIndex) => {
        if (worldPoints.length < 2) return;
        // One rect and one matrix update for the whole pick: projectToScreen reads the layout for every point.
        const screenOf = (point: THREE.Vector3) => {
          projected.copy(point).project(state.camera);
          if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) return null;
          return { x: ((projected.x + 1) / 2) * rect.width, y: ((1 - projected.y) / 2) * rect.height };
        };
        const screens = worldPoints.map(screenOf);
        // Anything near the pointer? Only then are the attachments of this path worth building.
        // Only the part of the path the section view leaves counts: with Shift, a pointer near a cut-away piece would
        // otherwise snap across to the far side of the body (Antigravity on Discussion #2123).
        const planes = activeClippingPlanes(state);
        const closeToPointer = screens.some((screen, index) => {
          if (screen && Math.hypot(pointerX - screen.x, pointerY - screen.y) <= vertexReach && notClipped(worldPoints[index])) return true;
          const next = screens[index + 1];
          if (!screen || !next) return false;
          if (planes.length === 0) return distanceToScreenSegment(pointerX, pointerY, screen.x, screen.y, next.x, next.y) <= edgeReach;
          let a = worldPoints[index];
          let b = worldPoints[index + 1];
          let clipped = false;
          for (const plane of planes) {
            const da = plane.distanceToPoint(a);
            const db = plane.distanceToPoint(b);
            if (da < -0.001 && db < -0.001) return false;
            if (da < -0.001 || db < -0.001) {
              // Cut where the plane's own margin lies, kept on the edge: one that runs almost along the plane would otherwise
              // reach far off the screen (Antigravity, round 3).
              const cutPoint = a.clone().lerp(b, clamp((da + 0.001) / (da - db), 0, 1));
              if (da < -0.001) a = cutPoint;
              else b = cutPoint;
              clipped = true;
            }
          }
          const from = clipped ? screenOf(a) : screen;
          const to = clipped ? screenOf(b) : next;
          if (!from || !to) return false;
          return distanceToScreenSegment(pointerX, pointerY, from.x, from.y, to.x, to.y) <= edgeReach;
        });
        if (!closeToPointer) return;
        const attachments = worldPoints.map((point) => tapeAttachmentFromWorld(state, shapeId, point, "edge"));
        if (attachments.some((attachment) => !attachment)) return;
        const normalizedPoints = attachments.map((attachment) => (attachment as TapeAttachment).normalized);
        const edge: TapeEdgeAttachment = {
          key: `${shapeId}:${child.uuid}:${pathIndex}`,
          shapeId,
          normalizedPoints,
          topologyKey: target.userData.tapeTopologyKey as string | undefined,
        };
        const endpointIndexes = worldPoints[0].distanceToSquared(worldPoints[worldPoints.length - 1]) < 1e-10 ? [0] : [0, worldPoints.length - 1];
        endpointIndexes.forEach((index) => {
          const screen = screens[index];
          if (!screen) return;
          const distance = Math.hypot(pointerX - screen.x, pointerY - screen.y);
          if (distance <= vertexReach && notClipped(worldPoints[index])) {
            vertexCandidates.push({
              distance,
              candidate: {
                x: worldPoints[index].x,
                y: worldPoints[index].y,
                z: worldPoints[index].z,
                attachment: { ...(attachments[index] as TapeAttachment), kind: "vertex" },
              },
            });
          }
        });

        let snappedPerpendicular = false;
        if (startWorld) {
          let bestPerp: {
            screenDistance: number;
            edgeDistance: number;
            world: THREE.Vector3;
            normalized: [number, number, number];
          } | null = null;

          const circle = circleOfEdgePoints(worldPoints);
          if (circle) {
            const across = pointAcrossCircle(circle, startWorld);
            const radialPoints = [
              ...perpendicularPointsOnCircle(circle, startWorld),
              ...(across ? [across] : []),
            ];
            for (const radial of radialPoints) {
              const radialScreen = screenOf(radial);
              if (!radialScreen) continue;
              const screenDistance = Math.hypot(pointerX - radialScreen.x, pointerY - radialScreen.y);
              if ((screenDistance <= perpReach || shiftKey) && notClipped(radial)) {
                const attachment = tapeAttachmentFromWorld(state, shapeId, radial, "edge");
                if (attachment && (!bestPerp || screenDistance < bestPerp.screenDistance)) {
                  bestPerp = {
                    screenDistance,
                    edgeDistance: screenDistance <= perpReach ? 0 : Math.min(edgeReach, screenDistance),
                    world: radial,
                    normalized: attachment.normalized,
                  };
                }
              }
            }
          }

          for (let index = 0; index + 1 < worldPoints.length; index += 1) {
            const foot = perpendicularFootOnSegment(startWorld, worldPoints[index], worldPoints[index + 1]);
            if (!foot) continue;
            const footScreen = screenOf(foot.point);
            if (!footScreen) continue;
            const screenDistance = Math.hypot(pointerX - footScreen.x, pointerY - footScreen.y);
            if ((screenDistance <= perpReach || shiftKey) && notClipped(foot.point)) {
              const normalizedA = normalizedPoints[index];
              const normalizedB = normalizedPoints[index + 1];
              const normalized: [number, number, number] = [
                normalizedA[0] + (normalizedB[0] - normalizedA[0]) * foot.amount,
                normalizedA[1] + (normalizedB[1] - normalizedA[1]) * foot.amount,
                normalizedA[2] + (normalizedB[2] - normalizedA[2]) * foot.amount,
              ];
              const aScreen = screens[index];
              const bScreen = screens[index + 1];
              if (!bestPerp || screenDistance < bestPerp.screenDistance) {
                bestPerp = {
                  screenDistance,
                  edgeDistance: screenDistance <= perpReach
                    ? 0
                    : aScreen && bScreen
                      ? distanceToScreenSegment(pointerX, pointerY, aScreen.x, aScreen.y, bScreen.x, bScreen.y)
                      : screenDistance,
                  world: foot.point,
                  normalized,
                };
              }
            }
          }

          // Straight along an axis from the first point (Discussion #2464). Not on a round edge, where the point would
          // then go onto the true circle, off the straight line.
          if (straightAlong && !circle) {
            for (let index = 0; index + 1 < worldPoints.length; index += 1) {
              for (const found of axisPointsOnSegment(startWorld, worldPoints[index], worldPoints[index + 1])) {
                if (!notClipped(found.point)) continue;
                const foundScreen = screenOf(found.point);
                if (!foundScreen) continue;
                const screenDistance = Math.hypot(pointerX - foundScreen.x, pointerY - foundScreen.y);
                if (screenDistance > perpReach) continue;
                const normalizedA = normalizedPoints[index];
                const normalizedB = normalizedPoints[index + 1];
                straightOnEdges.push({
                  distance: screenDistance,
                  candidate: {
                    x: found.point.x,
                    y: found.point.y,
                    z: found.point.z,
                    attachment: {
                      shapeId,
                      kind: "edge",
                      topologyKey: target.userData.tapeTopologyKey as string | undefined,
                      normalized: [
                        normalizedA[0] + (normalizedB[0] - normalizedA[0]) * found.amount,
                        normalizedA[1] + (normalizedB[1] - normalizedA[1]) * found.amount,
                        normalizedA[2] + (normalizedB[2] - normalizedA[2]) * found.amount,
                      ],
                    },
                    edge,
                  },
                });
              }
            }
          }

          if (bestPerp) {
            snappedPerpendicular = true;
            edgeCandidates.push({
              distance: bestPerp.edgeDistance,
              perpendicular: true,
              pointerDistance: bestPerp.screenDistance,
              candidate: {
                x: bestPerp.world.x,
                y: bestPerp.world.y,
                z: bestPerp.world.z,
                attachment: {
                  shapeId,
                  kind: "edge",
                  topologyKey: target.userData.tapeTopologyKey as string | undefined,
                  normalized: bestPerp.normalized,
                },
                edge,
              },
            });
          }
        }

        if (snappedPerpendicular) return;

        const round = preferRoundRim ? closedRoundEdge(worldPoints) : null;
        for (let index = 0; index + 1 < worldPoints.length; index += 1) {
          const aScreen = screens[index];
          const bScreen = screens[index + 1];
          if (!aScreen || !bScreen) continue;
          const dx = bScreen.x - aScreen.x;
          const dy = bScreen.y - aScreen.y;
          const amount = dx * dx + dy * dy > 0.001 ? clamp(((pointerX - aScreen.x) * dx + (pointerY - aScreen.y) * dy) / (dx * dx + dy * dy), 0, 1) : 0;
          const distance = Math.hypot(pointerX - (aScreen.x + dx * amount), pointerY - (aScreen.y + dy * amount));
          const world = worldPoints[index].clone().lerp(worldPoints[index + 1], amount);
          if (distance <= edgeReach && notClipped(world)) {
            const normalizedA = normalizedPoints[index];
            const normalizedB = normalizedPoints[index + 1];
            edgeCandidates.push({
              distance,
              candidate: {
                x: world.x,
                y: world.y,
                z: world.z,
                attachment: {
                  shapeId,
                  kind: "edge",
                  topologyKey: target.userData.tapeTopologyKey as string | undefined,
                  normalized: [
                    normalizedA[0] + (normalizedB[0] - normalizedA[0]) * amount,
                    normalizedA[1] + (normalizedB[1] - normalizedA[1]) * amount,
                    normalizedA[2] + (normalizedB[2] - normalizedA[2]) * amount,
                  ],
                },
                edge,
              },
              round,
            });
          }
        }
      });
    });
  });

  vertexCandidates.sort((a, b) => a.distance - b.distance);
  edgeCandidates.sort((a, b) => a.distance - b.distance);
  let opaque: THREE.Mesh[] | undefined;
  const inView = (entry: { candidate: TapeCandidate }) => !skipHidden
    || !worldPointHidden(new THREE.Vector3(entry.candidate.x, entry.candidate.y, entry.candidate.z), state, undefined, opaque ??= opaqueShapeSurfaces(state));
  if (shiftKey && edgeCandidates[0]?.perpendicular && inView(edgeCandidates[0])) return edgeCandidates[0].candidate;
  const vertex = vertexCandidates.find(inView);
  // A centre wins over a corner or an edge farther from the pointer: in a small hole the rim lies close round its middle.
  // Near enough the middle of a hole that is small on the screen, its own rim and wall are left out of that: they lie
  // all round it, nearer than the middle almost everywhere in it (Discussion #2464).
  if (centre) {
    const rim = centre.rim;
    const reachOfCentre = pointerReach(TAPE_CENTRE_SNAP_PIXELS);
    const ownRimOut = rim && centre.distance <= tapeCentreOwnRimReach(rim.screenRadius, reachOfCentre);
    // Only the hole's own body: a corner of another body that happens to lie as far from the axis still counts.
    // What lies behind the rim is seen through the hole: its wall, its far end and whatever lies beyond. On a part full
    // of holes, the corners and edges of the holes in a wall behind took the click from the middle of the hole in front
    // (a spool's hexagon holes, Discussion #2464).
    // Along the line of sight to the rim; in a flat (orthographic) view that is the view direction everywhere.
    const sight = rim && (state.camera instanceof THREE.OrthographicCamera
      ? state.camera.getWorldDirection(new THREE.Vector3())
      : rim.center.clone().sub(state.camera.getWorldPosition(new THREE.Vector3())).normalize());
    const behindRim = (point: THREE.Vector3) => rim !== undefined && sight !== undefined && point.clone().sub(rim.center).dot(sight) > Math.max(1e-3, rim.radius * 0.1);
    const rival = (entry: { candidate: TapeCandidate }) => {
      if (!inView(entry)) return false;
      if (!ownRimOut) return true;
      const point = new THREE.Vector3(entry.candidate.x, entry.candidate.y, entry.candidate.z);
      if (centre.candidate.centre === "hole" && behindRim(point)) return false;
      return entry.candidate.attachment?.shapeId !== centre.candidate.attachment?.shapeId || !onTapeRimWall(point, rim, rim.screenRadius <= reachOfCentre / 2);
    };
    const vertexDistance = vertexCandidates.find(rival)?.distance ?? Infinity;
    // Nearest first, so that only as many are looked at, whether a body hides them, as it takes to find one.
    const edgeRival = [...edgeCandidates].sort((x, y) => (x.pointerDistance ?? x.distance) - (y.pointerDistance ?? y.distance)).find(rival);
    const edgeDistance = edgeRival ? edgeRival.pointerDistance ?? edgeRival.distance : Infinity;
    if (centre.distance <= vertexDistance && centre.distance <= edgeDistance) return centre.candidate;
  }
  // The second point straight along X, Y or Z from the first, on an edge or on the face under the pointer, when the
  // pointer comes near that point (Discussion #2464): from the end of one part to the end of another, the measurement
  // reads along that axis alone. A corner nearer to the pointer still wins, so a slanted measurement corner to corner
  // stays, and so does a right angle onto an edge that is nearer.
  if (straightAlong && startWorld) {
    const straight = [...straightOnEdges, ...straightOnFace(state, targets, clientX, clientY, startWorld, startNormal ?? null, perpReach)]
      .filter(inView)
      .sort((a, b) => a.distance - b.distance)[0];
    const square = edgeCandidates.find((entry) => entry.perpendicular && inView(entry));
    if (straight && straight.distance < (vertex?.distance ?? Infinity) && straight.distance <= (square ? square.pointerDistance ?? square.distance : Infinity)) {
      return straight.candidate;
    }
  }
  // A corner far behind gives way to an edge in front of it that is nearer the pointer, or only a few pixels away: on
  // the rim of a wide hole, the corners of what is seen through it, deep down, took the click from the rim the pointer
  // was on (Discussion #2464).
  if (vertex) {
    // Depth along the view direction: the distance from the camera grows sideways too, and in a flat (orthographic)
    // view a point off to the side would seem farther back than one nearer the middle that lies behind it.
    const cameraPosition = state.camera.getWorldPosition(new THREE.Vector3());
    const viewDirection = state.camera.getWorldDirection(new THREE.Vector3());
    const depthOf = (entry: { candidate: TapeCandidate }) => new THREE.Vector3(entry.candidate.x, entry.candidate.y, entry.candidate.z).sub(cameraPosition).dot(viewDirection);
    const vertexDepth = depthOf(vertex);
    // How far from the pointer the edge itself is: a right angle onto an edge counts its foot as nearby, though the
    // pointer may be well off it, and a corner right under the pointer keeps the click then.
    const inFront = edgeCandidates.find((entry) => ((entry.pointerDistance ?? entry.distance) < vertex.distance || (entry.pointerDistance ?? entry.distance) <= pointerReach(4))
      && vertexDepth - depthOf(entry) > Math.max(1, depthOf(entry) * 0.02) && inView(entry));
    if (inFront) return inFront.candidate;
  }
  if (vertex) {
    // A corner that only sits on a round rim within reach (the end of a cylinder's side line) gives way to the rim.
    const corner = new THREE.Vector3(vertex.candidate.x, vertex.candidate.y, vertex.candidate.z);
    const rim = preferRoundRim ? edgeCandidates.find((entry) => entry.round && inView(entry) && cornerOnRoundEdge(corner, entry.round)) : undefined;
    return (rim ?? vertex).candidate;
  }
  const edgeCandidate = edgeCandidates.find(inView);
  if (edgeCandidate) return edgeCandidate.candidate;

  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const surfaceHit = intersectTargetMeshes(state, targets).find(
    (entry) => !pointCutAway(state, entry.point),
  );
  if (!surfaceHit) return null;
  const shapeId = surfaceHit.object.userData.shapeId as string;
  if (skipHidden && worldPointHidden(surfaceHit.point, state, shapeId, opaque ??= opaqueShapeSurfaces(state))) {
    return null;
  }
  const hitNormal = surfaceHitWorldNormal(state, surfaceHit);
  const surfaceNormal: [number, number, number] | undefined = hitNormal ? [hitNormal.x, hitNormal.y, hitNormal.z] : undefined;
  if (startWorld) {
    const snappedPoint = snapSurfacePerpendicularPoint(
      state,
      surfaceHit,
      hitNormal,
      startWorld,
      startNormal ?? null,
      pointerX,
      pointerY,
      rect,
      shiftKey,
    );
    if (snappedPoint && (!skipHidden || !worldPointHidden(snappedPoint, state, shapeId, opaque ??= opaqueShapeSurfaces(state)))) {
      const snappedAttachment = tapeAttachmentFromWorld(state, shapeId, snappedPoint);
      if (snappedAttachment) {
        return { x: snappedPoint.x, y: snappedPoint.y, z: snappedPoint.z, attachment: snappedAttachment, surfaceNormal };
      }
    }
  }
  const attachment = tapeAttachmentFromWorld(state, shapeId, surfaceHit.point);
  if (!attachment) return null;
  // Before the first point is placed, a face also says how thick the body is under the pointer (Discussion #1820).
  const body = !startWorld && hitNormal ? findShapeObject(state, shapeId) : null;
  const wall = body && hitNormal ? wallThicknessAt(body, surfaceHit.point, hitNormal, RENDER_LAYER_SHAPES) : null;
  const thickness = wall ? { exit: wall.exit.toArray(), value: wall.thickness } : undefined;
  return { x: surfaceHit.point.x, y: surfaceHit.point.y, z: surfaceHit.point.z, attachment, surfaceNormal, ...(thickness ? { thickness } : {}) };
}

/**
 * Picks on the selected bodies first; where the pointer finds nothing on them, on every visible body, so a point over
 * a body that is not selected lands on that body and not on the plate under it (Discussion #2123). With nothing
 * selected, or everything, it picks once on all of them.
 */
export function pickTapeSelectionFirst<T extends { candidate: unknown }>(
  selectedIds: string[],
  visibleIds: string[],
  pickOn: (shapeIds: string[]) => T,
  /** Joins what the selection offered (its centre marks) to the pick on the other bodies. */
  merge: (onSelection: T, onOthers: T) => T = (_onSelection, onOthers) => onOthers,
): T {
  if (selectedIds.length === 0) return pickOn(visibleIds);
  const onSelection = pickOn(selectedIds);
  if (onSelection.candidate) return onSelection;
  // The selected bodies have been searched already: only the others are, not every body twice.
  const selected = new Set(selectedIds);
  const otherIds = visibleIds.filter((id) => !selected.has(id));
  return otherIds.length > 0 ? merge(onSelection, pickOn(otherIds)) : onSelection;
}

export function distanceToScreenSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const amount = lengthSq > 0.0001 ? clamp(((x - ax) * dx + (y - ay) * dy) / lengthSq, 0, 1) : 0;
  return Math.hypot(x - (ax + dx * amount), y - (ay + dy * amount));
}

export type SectionMeasureModel = {
  axis: SectionPlaneAxis;
  offset: number;
  /** The frame of a turned plane (#644); the points are in its terms. */
  frame: SectionFrame | null;
  loops: SectionLoop[];
  a: SectionPoint | null;
  b: SectionPoint | null;
  hover: SectionSnap | null;
};

export type SectionMeasureOverlayState = {
  signature: string;
  outlines: string[];
  a: { x: number; y: number } | null;
  b: { x: number; y: number } | null;
  line: { x1: number; y1: number; x2: number; y2: number } | null;
  hover: { x: number; y: number; kind: SectionSnap["kind"] } | null;
  label: { x: number; y: number; text: string } | null;
  /** The centres of round outlines: marked so it shows that they snap. */
  centers: Array<{ x: number; y: number }>;
  /** With the first point on a round outline and the second still open: the point across, for the diameter (#2123). */
  across: Array<{ x: number; y: number; line: { x1: number; y1: number; x2: number; y2: number } | null; pointShown: boolean }>;
};

/** Ø in front of a diameter and R in front of a radius, so the number says what it measures. */
export function sectionMeasureLabel(result: ReturnType<typeof sectionMeasurement>, accuracy: MeasurementAccuracy) {
  const prefix = result.circle === "diameter" ? "Ø " : result.circle === "radius" ? "R " : "";
  return `${prefix}${formatMeasure(result.distance, accuracy)}`;
}

/** The cut's outlines and the measurement on screen; nothing in the scene itself. */
export function syncSectionMeasureOverlay(
  state: ThreeState,
  active: boolean,
  model: SectionMeasureModel,
  overlayRef: MutableRefObject<SectionMeasureOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<SectionMeasureOverlayState | null>>,
  accuracy: MeasurementAccuracy,
) {
  if (!active) {
    if (overlayRef.current) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }
  const toWorld = (point: SectionPoint) => {
    const [x, y, z] = sectionPointFromFrame(sectionPointToWorld(point, model.axis, model.offset), model.frame);
    return new THREE.Vector3(x, y, z);
  };
  const toScreen = (point: SectionPoint) => projectToScreenInFront(toWorld(point), state);
  const outlines = model.loops.flatMap((loop) => {
    const worldPoints = loop.points.map(toWorld);
    if (loop.closed && worldPoints.length > 0) worldPoints.push(worldPoints[0]);
    return projectPolylineToScreenRuns(worldPoints, state).map((run) =>
      run.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" "),
    );
  });
  const worldA = model.a ? toWorld(model.a) : null;
  const worldB = model.b ? toWorld(model.b) : null;
  const a = worldA ? projectToScreenInFront(worldA, state) : null;
  const b = worldB ? projectToScreenInFront(worldB, state) : null;
  const line = worldA && worldB ? projectSegmentToScreen(worldA, worldB, state) : null;
  const hoverScreen = model.hover ? toScreen(model.hover.point) : null;
  const label = model.a && model.b && line
    ? { x: (line.x1 + line.x2) / 2, y: (line.y1 + line.y2) / 2 - 18, text: sectionMeasureLabel(sectionMeasurement(model.a, model.b, model.axis, model.offset, model.loops, model.frame), accuracy) }
    : null;
  const centers = model.loops.flatMap((loop) =>
    circlesOfLoop(loop)
      .map((circle) => toScreen(circle.center))
      .filter((screen): screen is { x: number; y: number } => screen !== null),
  );
  const across = model.a && !model.b && worldA
    ? sectionPointsAcross(model.a, model.loops).flatMap((point) => {
        const targetWorld = toWorld(point);
        const targetScreen = projectToScreenInFront(targetWorld, state);
        const acrossLine = projectSegmentToScreen(worldA, targetWorld, state);
        if (!targetScreen && !acrossLine) return [];
        return [{
          x: targetScreen?.x ?? acrossLine!.x2,
          y: targetScreen?.y ?? acrossLine!.y2,
          line: acrossLine,
          pointShown: targetScreen !== null,
        }];
      })
    : [];
  const next: SectionMeasureOverlayState = {
    signature: "",
    outlines,
    a,
    b,
    line,
    hover: hoverScreen && model.hover ? { ...hoverScreen, kind: model.hover.kind } : null,
    label,
    centers,
    across,
  };
  next.signature = JSON.stringify([outlines, a, b, line, next.hover, label?.text, label?.x, label?.y, centers.map((center) => `${center.x.toFixed(0)},${center.y.toFixed(0)}`).join(" "), across.map((point) => `${point.x.toFixed(0)},${point.y.toFixed(0)},${point.pointShown ? 1 : 0}`).join(" ")]);
  if (overlayRef.current?.signature === next.signature) return;
  overlayRef.current = next;
  setOverlay(next);
}
