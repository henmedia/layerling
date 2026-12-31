import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { useCallback, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { WorkplaneShape } from "@/types/layerling";
import { hasActiveClipping, pointCutAway, projectShapesExtent, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { flushDepthRanks, shapeBulk } from "@/lib/flushOrder";
import { outwardFaceNormal } from "@/lib/layFlat";
import type { PaintLassoView } from "@/lib/paintMesh";
import { facetOfCurvedSurface } from "@/lib/protractor";
import { planarFaceCentroid, planarFaceTriangles, snapsToWalls, type PivotPoint } from "@/lib/rotationPivot";
import { roundFaceTriangles, type RoundFaceAxis } from "@/lib/roundFaceAxis";
import { setPickRayFromCamera } from "@/lib/cameraRay";
import { isSyntheticCameraDragRelease } from "@/lib/rightClick";
import type { ModelSplitPlane } from "@/lib/modelSplit";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import { wallsInBand, wallTargetsFromHits, type MoveWallSnap, type SideWalls, type SnapBox, type WallHit } from "@/lib/objectSnap";

/**
 * Finding what is under the pointer in the 3D view: the ray from the camera
 * through the pointer, the body it hits first, the pick-only clicks of the
 * History view, and the rays that find the walls a moved or resized part
 * snaps to.
 */

export const RENDER_LAYER_SHAPES = 1;
/** How far beside a body a press may land and still mean it, in screen pixels: a fingertip covers more than a mouse pointer. */
const PICK_TOLERANCE_PIXELS = 6;
const PICK_TOLERANCE_PIXELS_TOUCH = 16;
const PICK_TOLERANCE_RAYS = 8;
/** Two surfaces this far apart along the ray (mm) are the same spot: bodies lying exactly on one another, a copy on its original. */
const PICK_TIE_DISTANCE = 0.01;
/** How far a press may travel and still be a click rather than a turn of the view, in screen pixels. */
const PICK_ONLY_CLICK_PIXELS = 5;

type PickRayState = Pick<ThreeState, "renderer" | "pointer" | "raycaster" | "camera">;

/**
 * Points the raycaster from the camera through a spot on the screen and, when
 * a layer is given, makes it see only that layer. Returns the canvas rectangle
 * for callers that aim more rays around the same spot.
 */
export function aimPickRay(state: PickRayState, clientX: number, clientY: number, layer?: number) {
  const rect = state.renderer.domElement.getBoundingClientRect();
  state.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  state.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  setPickRayFromCamera(state.raycaster, state.pointer, state.camera);
  if (layer !== undefined) state.raycaster.layers.set(layer);
  return rect;
}

/** The ray from the camera through a spot on the screen. */
export function pointerRayFor(state: PickRayState, clientX: number, clientY: number) {
  aimPickRay(state, clientX, clientY);
  return state.raycaster.ray;
}

/** Number of unselected depth-bias steps (matches UNSELECTED_DEPTH_BIAS_LEVELS in viewportShapeObjects.ts). */
const FLUSH_DEPTH_BIAS_LEVELS = 4;

function drawnDepthBias(entry: THREE.Intersection): { biased: boolean; units: number } {
  if (!(entry.object instanceof THREE.Mesh)) return { biased: false, units: 0 };
  const raw = entry.object.material;
  const material = Array.isArray(raw) ? (raw[entry.face?.materialIndex ?? 0] ?? raw[0]) : raw;
  if (!material || !material.polygonOffset) return { biased: false, units: 0 };
  return { biased: true, units: material.polygonOffsetUnits };
}

/**
 * The body under the pointer, as a click means it: only surfaces count, a body
 * cut away by the section view does not, and neither do image plates or
 * previews. A press that just misses still finds the body next to it.
 */
/**
 * The hits as a press means them: among surfaces met at one spot a hole first (#774), then a preferred body (#484)
 * that is actually drawn at the selected step (not one yielded behind another selected body), then the smaller one,
 * which is also the one drawn there (flushDepthRanks, Discussion #2406), then the drawn depth step so rebuilt records
 * stay aligned with the shape list, and finally list order. The ray's own order between them is mere rounding and
 * changed from pixel to pixel.
 */
function inPressOrder(
  hits: readonly THREE.Intersection[],
  shapes: readonly WorkplaneShape[],
  preferIds: readonly string[] = [],
) {
  let shapeById: Map<string, { shape: WorkplaneShape; index: number }> | null = null;
  let flushRanks: Map<string, number> | undefined;
  const lookup = (id: string) => {
    if (!shapeById) {
      shapeById = new Map();
      shapes.forEach((shape, index) => shapeById!.set(shape.id, { shape, index }));
    }
    return shapeById.get(id);
  };
  const result: THREE.Intersection[] = [];
  for (let start = 0; start < hits.length;) {
    let end = start + 1;
    while (end < hits.length && hits[end].distance - hits[start].distance <= PICK_TIE_DISTANCE) end += 1;
    const tied = hits.slice(start, end);
    if (tied.length > 1) {
      const biases = tied.map(drawnDepthBias);
      // A selected body behind a smaller selected one is drawn with its own step (0 or more), not the selected one (-1).
      // One drawn without any step (the flicker setting, a preview) is asked for in the ranks themselves.
      const yields = (id: string, { biased, units }: { biased: boolean; units: number }) => {
        if (preferIds.length < 2) return false;
        if (biased) return units >= 0;
        flushRanks ??= flushDepthRanks(shapes, new Set(preferIds), FLUSH_DEPTH_BIAS_LEVELS);
        return (flushRanks.get(id) ?? 0) >= FLUSH_DEPTH_BIAS_LEVELS;
      };
      const ranks = new Map(tied.map((entry, idx) => {
        const id = entry.object.userData.shapeId as string;
        const found = lookup(id);
        const shape = found?.shape;
        const preferred = preferIds.includes(id) && !yields(id, biases[idx]);
        return [
          entry,
          [
            shape?.hole ? 0 : 1,
            preferred ? 0 : 1,
            shape ? shapeBulk(shape) : Infinity,
            biases[idx].units,
            found ? found.index : -1,
          ],
        ];
      }));
      tied.sort((a, b) => ranks.get(a)!.reduce((found, value, index) => found || Math.sign(value - ranks.get(b)![index]) || 0, 0));
    }
    result.push(...tied);
    start = end;
  }
  return result;
}

/**
 * `inPressOrder` for the bodies the viewport has on screen. Without a body asked for, the selected ones are
 * preferred, as they are drawn in front: the tools (lay flat, mate, pivot, ruler) then mean what one sees.
 */
function recordPressOrder(state: ThreeState, hits: readonly THREE.Intersection[], preferIds: readonly string[] = []) {
  const records = [...(state.shapeRecords?.values() ?? [])];
  // While an edge treatment draws the view there are no records, only the list it draws from.
  const shapes = records.length > 0 ? records.map((record) => record.shape) : state.officialShapes ?? [];
  const preferred = preferIds.length > 0 ? preferIds : records.filter((record) => record.selected).map((record) => record.shape.id);
  return inPressOrder(hits, shapes, preferred);
}

/** Whether a ray hit picks a body: its surface, in front of the section plane, and not a locked reference image or a preview. */
function pickableShapeHit(state: ThreeState, shapes: readonly WorkplaneShape[]) {
  return (entry: THREE.Intersection) => {
    // Only surfaces pick a body. Its edge lines count as hit within 1.15 mm of the ray, so
    // through a slot narrower than about 3 mm the rim always won over the body behind it (#193).
    if (!(entry.object instanceof THREE.Mesh)) return false;
    if (cutAway(state, entry.point)) return false;
    const shapeId = entry.object.userData.shapeId;
    if (typeof shapeId !== "string") return false;
    const shape = shapes.find((candidate) => candidate.id === shapeId);
    // A reference image (#680) is picked where no body lies over it, unless it is locked: then clicks go through to the plate.
    return shape ? !(shape.imagePlate && shape.locked) && !shape.previewOnly : false;
  };
}

/**
 * Intersects `state.shapeLayer.children` with `state.raycaster`. When a section plane is active,
 * BVH `firstHitOnly` must be disabled so a cut-away front hit does not hide visible faces behind it.
 */
export function intersectShapeLayer(state: ThreeState): THREE.Intersection[] {
  const raycaster = state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean };
  const previousFirstHitOnly = raycaster.firstHitOnly;
  if (hasActiveClipping(state) && previousFirstHitOnly) raycaster.firstHitOnly = false;
  try {
    return raycaster.intersectObjects(state.shapeLayer.children, true);
  } finally {
    raycaster.firstHitOnly = previousFirstHitOnly;
  }
}

/** Every body the ray under the pointer passes through, front to back, each once: what "Select other" lists (#804). */
export function shapesUnderPointer(state: ThreeState, shapes: readonly WorkplaneShape[], clientX: number, clientY: number) {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const ids: string[] = [];
  const hits = intersectShapeLayer(state).filter(pickableShapeHit(state, shapes));
  for (const entry of inPressOrder(hits, shapes)) {
    const id = entry.object.userData.shapeId as string;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** What a press means: the surface under it, or `beside` it the nearest one within the pointer's reach. */
function pressedSurface(
  state: ThreeState,
  shapes: readonly WorkplaneShape[],
  clientX: number,
  clientY: number,
  pointerType: string,
  preferIds: readonly string[],
): { hit: THREE.Intersection; beside: boolean } | null {
  const tolerance = pointerType === "touch" ? PICK_TOLERANCE_PIXELS_TOUCH : PICK_TOLERANCE_PIXELS;
  const rect = aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);

  const pickable = pickableShapeHit(state, shapes);
  const pickableHits = intersectShapeLayer(state).filter(pickable);
  if (pickableHits.length > 0) {
    // A copy lies exactly on its original, a hole the height of its plate is flush with it (#484, #774, #2406).
    return { hit: inPressOrder(pickableHits, shapes, preferIds)[0], beside: false };
  }

  // A press that just misses still means the body next to it: a thin wall or
  // a small part is hard to hit exactly. So the same test runs once more on
  // a small ring around the pointer - but no further. The middle of a bore
  // or the gap between two parts of a group is empty space and stays so.
  let nearest: THREE.Intersection | null = null;
  for (let step = 0; step < PICK_TOLERANCE_RAYS; step += 1) {
    const angle = (step / PICK_TOLERANCE_RAYS) * Math.PI * 2;
    state.pointer.x = ((clientX + Math.cos(angle) * tolerance - rect.left) / rect.width) * 2 - 1;
    state.pointer.y = -((clientY + Math.sin(angle) * tolerance - rect.top) / rect.height) * 2 + 1;
    setPickRayFromCamera(state.raycaster, state.pointer, state.camera);
    const nearHits = intersectShapeLayer(state).filter(pickable);
    const near = nearHits.length > 0 ? inPressOrder(nearHits, shapes, preferIds)[0] : undefined;
    if (near && (!nearest || near.distance < nearest.distance)) nearest = near;
  }

  return nearest && { hit: nearest, beside: true };
}

export function pickShapeAt(
  state: ThreeState,
  shapes: readonly WorkplaneShape[],
  clientX: number,
  clientY: number,
  pointerType = "mouse",
  /** The selected bodies: where several lie at the same spot, the press means the one already selected (#484). */
  preferIds: readonly string[] = [],
) {
  return (pressedSurface(state, shapes, clientX, clientY, pointerType, preferIds)?.hit.object.userData.shapeId as string | undefined) ?? null;
}

/**
 * Where a press on this body took hold of it: the spot under the pointer or, for a press just beside the body that
 * still means it (pickShapeAt), the point on the pointer's own ray as deep as the ring hit. Null where the pointer
 * is on another body.
 */
export function pressedSpotOf(
  state: ThreeState,
  shapes: readonly WorkplaneShape[],
  clientX: number,
  clientY: number,
  pointerType: string,
  shapeId: string,
): THREE.Vector3 | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state);
  if (hit?.object.userData.shapeId === shapeId) return hit.point;
  const pressed = pressedSurface(state, shapes, clientX, clientY, pointerType, [shapeId]);
  if (!pressed?.beside || pressed.hit.object.userData.shapeId !== shapeId) return null;
  const ray = pointerRayFor(state, clientX, clientY);
  const view = state.camera.getWorldDirection(new THREE.Vector3());
  const facing = view.dot(ray.direction);
  if (!(facing > 1e-6)) return pressed.hit.point;
  return ray.at(view.dot(pressed.hit.point.clone().sub(ray.origin)) / facing, new THREE.Vector3());
}

/** Lifts `workplane` along its normal to pass through `point`. */
export function liftedDragWorkplane(workplane: PlacementWorkplane, point: THREE.Vector3): PlacementWorkplane {
  const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
  const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  const lift = normal.dot(point.clone().sub(origin));
  if (!(Math.abs(lift) > 1e-6)) return workplane;
  origin.addScaledVector(normal, lift);
  return { ...workplane, origin: { x: origin.x, y: origin.y, z: origin.z } };
}

/**
 * The first body surface the aimed ray meets that the section view has not cut
 * away: only meshes count, not edge lines. `needsFace` asks for a hit that
 * knows its triangle; `skip` passes through these bodies. `throughSeeThrough`
 * looks past transparent bodies and holes to a solid one behind them, and
 * takes the first see-through one only when nothing solid is there. `throughImages` passes through every reference
 * image, not only a locked one.
 */
export function firstShapeHit(state: ThreeState, options: { needsFace?: boolean; skip?: ReadonlySet<string>; throughSeeThrough?: boolean; throughImages?: boolean; prefer?: string | readonly string[] } = {}) {
  const hits = intersectShapeLayer(state).filter((entry) => {
    if (cutAway(state, entry.point)) return false;
    if (!(entry.object instanceof THREE.Mesh)) return false;
    const shapeId = entry.object.userData.shapeId;
    if (typeof shapeId !== "string" || options.skip?.has(shapeId)) return false;
    // While an edge treatment draws the view there are no records, only the list it draws from.
    const shape = state.shapeRecords?.get(shapeId)?.shape ?? state.officialShapes?.find((candidate) => candidate.id === shapeId);
    if (shape && ((shape.imagePlate && (shape.locked || options.throughImages)) || shape.previewOnly)) return false;
    return !options.needsFace || Boolean(entry.face);
  });
  const ordered = recordPressOrder(state, hits, options.prefer === undefined ? [] : typeof options.prefer === "string" ? [options.prefer] : options.prefer);
  if (!options.throughSeeThrough) return ordered[0];
  return ordered.find((entry) => !seeThrough(entry.object as THREE.Mesh)) ?? ordered[0];
}

/** A body drawn see-through: a transparent solid or a hole. */
function seeThrough(mesh: THREE.Mesh) {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return materials.every((material) => material.transparent && material.opacity < 1);
}

/** Whether the section view or layer view's lower cut has cut `point` away. */
function cutAway(state: ThreeState, point: THREE.Vector3) {
  return pointCutAway(state, point);
}

/** Where the rays that find walls start, across a side and up its height, as parts of each from its middle. */
export const WALL_RAYS_ACROSS = [-0.4, -0.2, 0, 0.2, 0.4];
export const WALL_RAYS_UP = [-0.4, 0, 0.4];

/**
 * Every surface met by rays along `axis` right across the scene, beside a part being moved, spread as a resize sends
 * them from a side handle. Each ray counts every surface it crosses, so the inner wall of a box is found from outside
 * it too. `skip` holds the moved and the hidden bodies.
 */
export function castWallHits(state: ThreeState, box: SnapBox, height: { min: number; max: number }, axis: "x" | "z", skip: ReadonlySet<string>): WallHit[] {
  const across = axis === "x" ? "z" : "x";
  const [crossMin, crossMax] = axis === "x" ? [box.minZ, box.maxZ] : [box.minX, box.maxX];
  const strip = new THREE.Box3(new THREE.Vector3(-Infinity, height.min, -Infinity), new THREE.Vector3(Infinity, height.max, Infinity));
  strip.min[across] = crossMin;
  strip.max[across] = crossMax;
  // Only the bodies the rays can meet, so a heavy body off to the side costs nothing. A treated body that has no tree
  // yet gets one here once, indirect, so its triangles keep the order face picking counts them by.
  const meshes: THREE.Mesh[] = [];
  const reach = new THREE.Box3();
  const bounds = new THREE.Box3();
  state.shapeLayer.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh) || typeof object.userData.shapeId !== "string" || skip.has(object.userData.shapeId)) return;
    if (!object.layers.isEnabled(RENDER_LAYER_SHAPES)) return;
    object.updateWorldMatrix(true, false);
    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
    if (!bounds.copy(object.geometry.boundingBox!).applyMatrix4(object.matrixWorld).intersectsBox(strip)) return;
    if (!object.geometry.boundsTree && object.raycast !== acceleratedRaycast) {
      computeBoundsTree.call(object.geometry, { targetLeafSize: 12, indirect: true });
    }
    meshes.push(object);
    reach.union(bounds);
  });
  if (meshes.length === 0) return [];
  const direction = new THREE.Vector3();
  direction[axis] = 1;
  const normalMatrix = new THREE.Matrix3();
  const hits: WallHit[] = [];
  // A raycaster of its own: the shared one stops at the first hit of a bounds tree.
  const raycaster = new THREE.Raycaster();
  for (const side of WALL_RAYS_ACROSS) {
    for (const up of WALL_RAYS_UP) {
      const origin = new THREE.Vector3();
      // A millimetre before the first body, so every face is met from outside.
      origin[axis] = reach.min[axis] - 1;
      origin[across] = (crossMin + crossMax) / 2 + side * (crossMax - crossMin);
      origin.y = (height.min + height.max) / 2 + up * (height.max - height.min);
      raycaster.set(origin, direction);
      const found: THREE.Intersection[] = [];
      meshes.forEach((mesh) => acceleratedRaycast.call(mesh, raycaster, found));
      found.forEach((entry) => {
        if (!entry.face || cutAway(state, entry.point)) return;
        // The face's own normal, not the one turned towards the ray: which way a wall faces is the point.
        const normal = entry.face.normal.clone().applyMatrix3(normalMatrix.getNormalMatrix(entry.object.matrixWorld)).normalize();
        hits.push({ point: entry.point, normal });
      });
    }
  }
  return hits;
}

/** The bodies the rays that find walls pass through: the moved and the hidden ones. */
export function wallRaySkip(shapes: WorkplaneShape[], moved: Set<string>) {
  return new Set([...moved, ...shapes.filter((entry) => entry.hidden || entry.previewOnly).map((entry) => entry.id)]);
}

/**
 * What finding the walls beside a moved selection starts from, or undefined unless every part of it snaps to walls
 * (snapsToWalls).
 */
export function wallSnapForSelection(shapes: WorkplaneShape[], moved: Set<string>): MoveWallSnap | undefined {
  const selected = shapes.filter((entry) => moved.has(entry.id));
  if (selected.length === 0 || !selected.every(snapsToWalls)) return undefined;
  const { min, max } = projectShapesExtent(selected, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3());
  // No stretch covered yet, so the first move casts.
  const uncast = () => ({ min: [], max: [], from: Infinity, to: -Infinity });
  return { height: { min: min.y, max: max.y }, skip: wallRaySkip(shapes, moved), x: uncast(), z: uncast() };
}

/**
 * The walls beside `box` along `axes`: found with rays the first time, and again once the selection's middle has left
 * the stretch they were found over, so rays are not sent on every move.
 */
export function moveSnapWalls(state: ThreeState, wallSnap: MoveWallSnap, box: SnapBox, axes: readonly ("x" | "z")[]): SideWalls {
  axes.forEach((axis) => {
    const [from, to] = axis === "x" ? [box.minZ, box.maxZ] : [box.minX, box.maxX];
    const centre = (from + to) / 2;
    if (centre >= wallSnap[axis].from && centre <= wallSnap[axis].to) return;
    wallSnap[axis] = { ...wallTargetsFromHits(castWallHits(state, box, wallSnap.height, axis, wallSnap.skip), axis), from, to };
  });
  return wallsInBand(wallSnap, box);
}

/** The first body the ray meets, whatever it is, without the near-miss ring. */
export function pickShapeIdAt(state: ThreeState, clientX: number, clientY: number, prefer?: string): string | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state, { prefer });
  return hit ? (hit.object.userData.shapeId as string) : null;
}

/** Where the ray meets one reference image (#680), through anything in front of it: a point to calibrate it by. */
export function pickImagePoint(state: ThreeState, shapeId: string, clientX: number, clientY: number): { x: number; y: number; z: number } | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = state.raycaster.intersectObjects(state.shapeLayer.children, true)
    .find((entry) => entry.object instanceof THREE.Mesh && entry.object.userData.shapeId === shapeId);
  return hit ? { x: hit.point.x, y: hit.point.y, z: hit.point.z } : null;
}

export type LayFlatPick = { shapeId: string; normal: { x: number; y: number; z: number }; point: { x: number; y: number; z: number }; axis?: RoundFaceAxis | null };

/** What the world triangles of a geometry were read from, to tell whether they still hold. */
type WorldTriangles = {
  position: unknown;
  positionArray: unknown;
  positionVersion: number;
  index: unknown;
  indexArray: unknown;
  indexVersion: number;
  tree: unknown;
  matrix: number[];
  positions: Float64Array;
};

const worldTriangles = new WeakMap<THREE.BufferGeometry, WorldTriangles>();
/** The one geometry whose triangles are kept: 72 bytes a triangle (29 MB for 400,000) are too many to keep for every body touched. */
let worldTrianglesOf: WeakRef<THREE.BufferGeometry> | null = null;
/** So many corners, spread over the mesh, are read again and compared before kept triangles are handed out. */
const WORLD_TRIANGLE_PROBES = 16;

/**
 * The mesh's triangles in world space, nine numbers per triangle, as the face searches take them. Nobody writes
 * into the list: asked again for the same geometry in the same place (a pointer moving over one body), the same
 * list comes back. It is read anew when the geometry's corners or its index were swapped or marked as changed,
 * when it got another picking tree (building one sorts the index in place), or when the body moved.
 */
export function worldTrianglePositions(mesh: THREE.Mesh<THREE.BufferGeometry>): Float64Array {
  mesh.updateWorldMatrix(true, false);
  const geometry = mesh.geometry;
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const cornerCount = index ? index.count : position.count;
  const tree = (geometry as THREE.BufferGeometry & { boundsTree?: unknown }).boundsTree;
  const corner = new THREE.Vector3();
  const read = (offset: number) => corner.fromBufferAttribute(position, index ? index.getX(offset) : offset).applyMatrix4(mesh.matrixWorld);
  // Only plain attributes count their changes in `version`.
  const plain = position instanceof THREE.BufferAttribute && (!index || index instanceof THREE.BufferAttribute);
  const positionVersion = position instanceof THREE.BufferAttribute ? position.version : -1;
  const kept = plain ? worldTriangles.get(geometry) : undefined;
  if (
    kept &&
    kept.position === position && kept.positionArray === position.array && kept.positionVersion === positionVersion &&
    kept.index === index && kept.indexArray === (index ? index.array : null) && kept.indexVersion === (index ? index.version : -1) &&
    kept.tree === tree &&
    kept.positions.length === cornerCount * 3 &&
    kept.matrix.every((value, at) => Object.is(value, mesh.matrixWorld.elements[at]))
  ) {
    let same = true;
    const step = Math.max(1, Math.floor(cornerCount / WORLD_TRIANGLE_PROBES));
    for (let offset = 0; offset < cornerCount && same; offset += step) {
      read(offset);
      same = Object.is(kept.positions[offset * 3], corner.x) && Object.is(kept.positions[offset * 3 + 1], corner.y) && Object.is(kept.positions[offset * 3 + 2], corner.z);
    }
    if (same) return kept.positions;
  }
  const positions = new Float64Array(cornerCount * 3);
  for (let offset = 0; offset < cornerCount; offset += 1) {
    read(offset);
    positions[offset * 3] = corner.x;
    positions[offset * 3 + 1] = corner.y;
    positions[offset * 3 + 2] = corner.z;
  }
  if (plain && typeof WeakRef === "function") {
    const before = worldTrianglesOf?.deref();
    if (before && before !== geometry) worldTriangles.delete(before);
    worldTriangles.set(geometry, {
      position,
      positionArray: position.array,
      positionVersion,
      index,
      indexArray: index ? index.array : null,
      indexVersion: index ? index.version : -1,
      tree,
      matrix: mesh.matrixWorld.elements.slice(),
      positions,
    });
    if (before !== geometry) worldTrianglesOf = new WeakRef(geometry);
  }
  return positions;
}

/** The middle of the face a pivot click hit, as drawn, and the face itself, for a group whose face is read from its parts joined. */
export function pickRotationPivot(state: ThreeState, clientX: number, clientY: number): { point: PivotPoint; face: LayFlatPick | null } | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state, { needsFace: true });
  if (!hit || hit.faceIndex === undefined || hit.faceIndex === null) return null;
  const faceIndex = hit.faceIndex;
  const mesh = hit.object as THREE.Mesh<THREE.BufferGeometry>;
  const positions = worldTrianglePositions(mesh);
  const corner = (offset: number) => new THREE.Vector3().fromArray(positions, (faceIndex * 3 + offset) * 3);
  const normal = outwardFaceNormal(corner(0), corner(1), corner(2), state.raycaster.ray.direction);
  const point = { x: hit.point.x, y: hit.point.y, z: hit.point.z };
  // The inside of a hole or the outside of a pin takes its axis, as the Shift drag does (Discussion #2338), not the clicked spot on the wall.
  const round = roundFaceTriangles(positions, faceIndex);
  if (round) return { point: { ...round.axis.point }, face: null };
  return { point: planarFaceCentroid(positions, faceIndex) ?? point, face: normal ? { shapeId: mesh.userData.shapeId as string, normal, point } : null };
}

/**
 * The middle of the flat face under the pointer, for a reference point on it (#881): the centre of the area of every
 * triangle in that plane joined to the one hit. A lone facet of a curved surface has no middle and gives null; a face of
 * one triangle that no neighbour bends gently away from has its middle (#2173).
 */
export function pickFaceCentre(state: ThreeState, clientX: number, clientY: number): PivotPoint | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state, { needsFace: true });
  if (!hit || hit.faceIndex === undefined || hit.faceIndex === null) return null;
  const positions = worldTrianglePositions(hit.object as THREE.Mesh<THREE.BufferGeometry>);
  const face = planarFaceTriangles(positions, hit.faceIndex);
  if (!face || (face.triangles.length < 2 && facetOfCurvedSurface(positions, face.triangles))) return null;
  // planarFaceCentroid's sums over the face already found, in its order, in place of a second search for it.
  let weight = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  face.triangles.forEach((triangle) => {
    const o = triangle * 9;
    const area = face.areas[triangle];
    weight += area;
    cx += area * (positions[o] + positions[o + 3] + positions[o + 6]) / 3;
    cy += area * (positions[o + 1] + positions[o + 4] + positions[o + 7]) / 3;
    cz += area * (positions[o + 2] + positions[o + 5] + positions[o + 8]) / 3;
  });
  if (!(weight > 0)) return null;
  return { x: cx / weight, y: cy / weight, z: cz / weight };
}

/** A face for "Align faces": as for Lay flat, and for a round face (a hole, a pin) its axis as well. */
export function pickMateFace(state: ThreeState, clientX: number, clientY: number): LayFlatPick | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  // One ray for both: the lay-flat face and, for a round face, its axis (round 40).
  const hit = firstShapeHit(state, { needsFace: true });
  const pick = layFlatPickFromHit(state, hit);
  if (!pick || !hit || hit.faceIndex === undefined || hit.faceIndex === null) return pick;
  const round = roundFaceTriangles(worldTrianglePositions(hit.object as THREE.Mesh<THREE.BufferGeometry>), hit.faceIndex);
  return { ...pick, axis: round?.axis ?? null };
}

/**
 * A lasso drawn for the paint tool, from its points in pixels of the view: the eye and its axes in the world,
 * and the shape on the plane one millimetre in front of the eye for a view in perspective, or in millimetres
 * across a flat view (as PaintStroke keeps it).
 */
export function paintLassoInView(state: PickRayState, points: ReadonlyArray<[number, number]>): { view: PaintLassoView; outline: Array<[number, number]> } | null {
  const camera = state.camera;
  camera.updateMatrixWorld();
  const rect = state.renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const origin = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).normalize();
  const forward = camera.getWorldDirection(new THREE.Vector3());
  const perspective = (camera as THREE.PerspectiveCamera).isPerspectiveCamera === true;
  const outline = points.map(([x, y]): [number, number] => {
    // A point on the ray through the pixel: half way into the view in perspective, on the near plane of a flat view.
    const along = new THREE.Vector3((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1, perspective ? 0.5 : -1).unproject(camera).sub(origin);
    if (!perspective) return [along.dot(right), along.dot(up)];
    const depth = Math.max(1e-9, along.dot(forward));
    return [along.dot(right) / depth, along.dot(up) / depth];
  });
  return { view: { origin, right, up, forward, perspective }, outline };
}

/**
 * Where a click lands on the body being painted, or on one of them (paint.ts): the point and the face's outward normal
 * there, when that body is the first one the ray meets; a body in front of it, or the plate, gives null.
 * A reference image in front is no body: one paints after it, as the lasso does (Discussion #3096).
 */
export function pickPaintFace(state: ThreeState, shapeIds: string | readonly string[], clientX: number, clientY: number): LayFlatPick | null {
  const ids = typeof shapeIds === "string" ? [shapeIds] : shapeIds;
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state, { needsFace: true, throughImages: true, prefer: ids });
  if (!hit || !hit.face || !ids.includes(hit.object.userData.shapeId)) return null;
  // The hit already found, not a second ray through the same pixel (round 40).
  return layFlatPickFromHit(state, hit);
}

/**
 * The colour a body shows under the pointer, as "#rrggbb", or null beside every body: its own, that of its paint there or
 * of the part of a group, a bin's letters too. For the paint tool's colour picker; any body in view will do, and holes and
 * reference images are looked past.
 */
export function pickShownColor(state: ThreeState, clientX: number, clientY: number): string | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const holes = new Set<string>();
  state.shapeRecords?.forEach((record, id) => {
    if (record.shape.hole) holes.add(id);
  });
  const hit = firstShapeHit(state, { needsFace: true, throughImages: true, skip: holes });
  if (!hit || hit.faceIndex === undefined || hit.faceIndex === null) return null;
  const { geometry, material: drawn } = hit.object as THREE.Mesh<THREE.BufferGeometry>;
  const corner = hit.faceIndex * 3;
  // By the groups themselves: a ray through a bounds tree does not always tell the material.
  const group = geometry.groups.find(({ start, count }) => corner >= start && corner < start + count);
  const material = (Array.isArray(drawn) ? drawn[group?.materialIndex ?? 0] : drawn) as THREE.MeshStandardMaterial | undefined;
  if (!material?.color) return null;
  const color = new THREE.Color().copy(material.color);
  const parts = material.vertexColors ? geometry.getAttribute("color") : undefined;
  if (parts) {
    const index = geometry.getIndex();
    color.multiply(new THREE.Color().fromBufferAttribute(parts as THREE.BufferAttribute, index ? index.getX(corner) : corner));
  }
  return `#${color.getHexString()}`;
}

export function pickLayFlatFace(state: ThreeState, clientX: number, clientY: number): LayFlatPick | null {
  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  return layFlatPickFromHit(state, firstShapeHit(state, { needsFace: true }));
}

/** The lay-flat face of a hit of the pick ray as `firstShapeHit` gave it: its outward normal (facing the ray) and the point. */
function layFlatPickFromHit(state: ThreeState, hit: ReturnType<typeof firstShapeHit>): LayFlatPick | null {
  if (!hit || !hit.face) return null;
  const mesh = hit.object as THREE.Mesh<THREE.BufferGeometry>;
  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.getAttribute("position");
  const corner = (index: number) => new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld);
  const normal = outwardFaceNormal(corner(hit.face.a), corner(hit.face.b), corner(hit.face.c), state.raycaster.ray.direction);
  return normal ? { shapeId: mesh.userData.shapeId as string, normal, point: { x: hit.point.x, y: hit.point.y, z: hit.point.z } } : null;
}

export function rayPointOnRotationPlane(state: ThreeState, clientX: number, clientY: number, pivot: THREE.Vector3, axis: THREE.Vector3) {
  aimPickRay(state, clientX, clientY);
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(axis.clone().normalize(), pivot);
  return state.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
}

export function splitAxisParameter(state: ThreeState, clientX: number, clientY: number, axisOrigin: THREE.Vector3, axisNormal: THREE.Vector3) {
  const ray = pointerRayFor(state, clientX, clientY);
  const between = new THREE.Vector3().subVectors(axisOrigin, ray.origin);
  const alignment = axisNormal.dot(ray.direction);
  const denominator = 1 - alignment * alignment;
  if (denominator < 1e-4) return null;
  return (alignment * between.dot(ray.direction) - between.dot(axisNormal)) / denominator;
}

/**
 * The point under the pointer on a split plane (Discussion #2695): where the ray meets the nearest of `planes` within the
 * rectangle the view draws for it, or null where it meets none - looking along a plane, or past its rectangle.
 */
export function splitPlanePointUnder(state: ThreeState, clientX: number, clientY: number, planes: ReadonlyArray<Pick<ModelSplitPlane, "normal" | "position" | "preview">>): [number, number, number] | null {
  const ray = pointerRayFor(state, clientX, clientY);
  let nearest: THREE.Vector3 | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const plane of planes) {
    const normal = new THREE.Vector3(...plane.normal).normalize();
    const facing = normal.dot(ray.direction);
    if (Math.abs(facing) < 1e-6) continue;
    const distance = (plane.position - normal.dot(ray.origin)) / facing;
    if (!(distance > 0) || distance >= nearestDistance) continue;
    const point = ray.origin.clone().addScaledVector(ray.direction, distance);
    const { center, u, v, width, height } = plane.preview;
    const from = point.clone().sub(new THREE.Vector3(...center));
    if (Math.abs(from.dot(new THREE.Vector3(...u))) > width / 2 || Math.abs(from.dot(new THREE.Vector3(...v))) > height / 2) continue;
    nearest = point;
    nearestDistance = distance;
  }
  return nearest ? [nearest.x, nearest.y, nearest.z] : null;
}

/**
 * Selecting without editing, for the History view: the objects of an earlier
 * state can be picked to bring them back, but nothing in the view moves.
 */
export type PickOnlySelection = {
  /** The picked objects, drawn with the selection outline. */
  ids: string[];
  /** A click on an object (or on nothing, with null). `toggle` is Shift: add or remove it. */
  onPick: (id: string | null, toggle: boolean) => void;
};

/**
 * Pointer handlers for pick-only mode. They stand in for the 3D view's own
 * handlers, so no tool, handle or drag can start. A press that is let go
 * where it started picks; a press that travels turns the view, which the
 * camera controls handle on their own.
 */
export function usePickOnlyPointer(
  selection: PickOnlySelection | null | undefined,
  pick: (clientX: number, clientY: number, pointerType: string) => string | null,
) {
  const pressRef = useRef<{ pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    pressRef.current = event.button === 0 && event.isPrimary
      ? { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
      : null;
  }, []);

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId || press.moved) return;
    const samples = typeof event.nativeEvent?.getCoalescedEvents === "function" ? event.nativeEvent.getCoalescedEvents() : [];
    if (
      samples.some((sample) => Math.hypot(sample.clientX - press.x, sample.clientY - press.y) >= PICK_ONLY_CLICK_PIXELS)
      || Math.hypot(event.clientX - press.x, event.clientY - press.y) >= PICK_ONLY_CLICK_PIXELS
    ) {
      press.moved = true;
    }
  }, []);

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    pressRef.current = null;
    const current = selectionRef.current;
    if (!current || !press || press.pointerId !== event.pointerId) return;
    // The release the camera guard makes up when a turn ends off the window is no click (2876).
    if (isSyntheticCameraDragRelease(event.nativeEvent)) return;
    if (press.moved || Math.hypot(event.clientX - press.x, event.clientY - press.y) >= PICK_ONLY_CLICK_PIXELS) return;
    current.onPick(pick(event.clientX, event.clientY, event.pointerType), event.shiftKey);
  }, [pick]);

  const onPointerCancel = useCallback(() => {
    pressRef.current = null;
  }, []);

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
}
