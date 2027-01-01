import * as THREE from "three";
import { boxInSceneReach, orthographicZoomRange, stepCameraTurn, cameraMaxDistanceOf } from "@/components/workplane/cameraRig";
import { hasActiveClipping, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { overhangUniforms } from "@/components/workplane/viewportShapeObjects";
import { explodedShifts, type ExplodedPart } from "@/lib/explodedShifts";
import type { ExplodedDirection } from "@/lib/explodedView";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The parts pulled apart in the presentation (Discussion #3129). They are moved for the frame that is being drawn and
 * back right after it, so everything else - the design, its picture, the second view, the pointer - finds them where they are.
 */

type Part = { key: string; object: THREE.Object3D; hole: boolean };

export type PartsApart = {
  percent: number;
  direction: ExplodedDirection;
  /** What stands together on each build plate, where there are several: each plate comes apart by itself. */
  plates?: () => readonly (readonly string[])[] | undefined;
  /** What the shifts were worked out for, to see when it is no longer so. */
  drawn: unknown[];
  shifts: Shift[];
};

type Shift = { object: THREE.Object3D; box: THREE.Box3; shift: THREE.Vector3; plate: number };

/** What of the design is a part of its own: a bundle counts as the parts it holds, a group as one. */
function partsOf(shape: WorkplaneShape, object: THREE.Object3D, key: string): Part[] {
  if (shape.hidden || shape.previewOnly || !object.visible || isNonSolidShape(shape)) return [];
  const content = shape.groupOperation === "bundle" && !shape.hole ? object.children.find((child) => child.userData.groupedShapeContent) : undefined;
  const held = (shape.groupedShapes ?? []).flatMap((child) => {
    const childObject = content?.children.find((entry) => entry.userData.groupChildId === child.id);
    return childObject ? partsOf(child, childObject, `${key}/${child.id}`) : [];
  });
  return held.length ? held : [{ key, object, hole: Boolean(shape.hole) }];
}

function meshesOf(object: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  object.traverseVisible((child) => {
    if ((child as THREE.Mesh).isMesh && (child as THREE.Mesh).geometry.getAttribute("position")) meshes.push(child as THREE.Mesh);
  });
  return meshes;
}

/** Measured on its points: a turned body is smaller than the box round its own turned box. */
function boxOf(object: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const mesh of meshesOf(object)) {
    const position = mesh.geometry.getAttribute("position");
    for (let index = 0; index < position.count; index += 1) box.expandByPoint(point.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld));
  }
  return box;
}

function trianglesOf(object: THREE.Object3D): Float32Array {
  const meshes = meshesOf(object);
  const cornersOf = ({ geometry }: THREE.Mesh) => geometry.index?.count ?? geometry.getAttribute("position").count;
  const out = new Float32Array(meshes.reduce((sum, mesh) => sum + Math.floor(cornersOf(mesh) / 3) * 9, 0));
  const corner = new THREE.Vector3();
  let at = 0;
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute("position");
    const corners = Math.floor(cornersOf(mesh) / 3) * 3;
    for (let index = 0; index < corners; index += 1, at += 3) {
      corner.fromBufferAttribute(position, mesh.geometry.index ? mesh.geometry.index.getX(index) : index).applyMatrix4(mesh.matrixWorld).toArray(out, at);
    }
  }
  return out;
}

/** The bodies and shapes that are drawn now: another list means that the shifts are out of date. */
function drawnNow(state: Pick<ThreeState, "shapeRecords">, plateOf: ReadonlyMap<string, number>) {
  const drawn: unknown[] = [];
  state.shapeRecords.forEach(({ shape, object }, id) => {
    drawn.push(shape, object, object.visible, plateOf.get(id) ?? 0);
    // A body can come after its shape, as the kernel needs time for it.
    object.traverse((child) => { if ((child as THREE.Mesh).isMesh) drawn.push((child as THREE.Mesh).geometry); });
  });
  return drawn;
}

function measure(state: ThreeState, apart: PartsApart) {
  const plateOf = new Map((apart.plates?.() ?? []).flatMap((ids, plate) => ids.map((id) => [id, plate] as const)));
  const drawn = [...drawnNow(state, plateOf), apart.direction];
  if (drawn.length === apart.drawn.length && drawn.every((each, index) => each === apart.drawn[index])) return;
  apart.drawn = drawn;
  state.scene.updateMatrixWorld();
  const measured = [...state.shapeRecords]
    .flatMap(([id, { shape, object }]) => partsOf(shape, object, id).map((part) => ({ ...part, plate: plateOf.get(id) ?? 0 })))
    .map((part) => ({ ...part, box: boxOf(part.object) }))
    .filter(({ box }) => boxInSceneReach(box));
  apart.shifts = [...new Set(measured.map(({ plate }) => plate))].flatMap((plate) => shiftsOf(measured.filter((part) => part.plate === plate), apart.direction));
}

function shiftsOf(measured: Array<Part & Omit<Shift, "shift">>, direction: ExplodedDirection): Shift[] {
  const solids = measured.filter(({ hole }) => !hole);
  const shifts = explodedShifts(solids.map(({ key, object, box }): ExplodedPart => {
    let triangles: Float32Array | null = null;
    return { key, box, triangles: () => (triangles ??= trianglesOf(object)) };
  }), direction);
  const shared = new THREE.Box3();
  const size = new THREE.Vector3();
  return measured.map(({ key, object, hole, box, plate }) => {
    if (!hole) return { object, box, plate, shift: shifts.get(key)! };
    // A loose hole goes with the body it reaches into the most.
    let shift = new THREE.Vector3();
    let most = 0;
    for (const solid of solids) {
      const volume = shared.copy(box).intersect(solid.box).isEmpty() ? 0 : shared.getSize(size).x * size.y * size.z;
      if (volume > most) [most, shift] = [volume, shifts.get(solid.key)!];
    }
    return { object, box, plate, shift };
  });
}

/**
 * Shows the bodies whole for one frame. The materials keep their cut: taking it off them and putting it back asks for
 * every shader again, twice a frame, and for the next frame as well.
 */
function withoutCut(state: ThreeState): () => void {
  const { renderer, sectionPlane } = state;
  const { clippingPlanes, localClippingEnabled } = renderer;
  const hidden = [state.sectionCapGroup, state.sectionPlaneHelper].filter((object): object is NonNullable<typeof object> => Boolean(object?.visible));
  state.sectionPlane = null;
  renderer.clippingPlanes = [];
  renderer.localClippingEnabled = false;
  hidden.forEach((object) => { object.visible = false; });
  return () => {
    state.sectionPlane = sectionPlane;
    renderer.clippingPlanes = clippingPlanes;
    renderer.localClippingEnabled = localClippingEnabled;
    hidden.forEach((object) => { object.visible = true; });
  };
}

/**
 * Runs `draw` with the parts where the exploded view has them; with the slider at 0 % it just runs. A film passes the
 * `apart` it began with, null for none, so the slider does not move the parts while it is being made.
 */
export function withPartsApart<T>(state: ThreeState, draw: () => T, apart: PartsApart | null | undefined = state.partsApart): T {
  if (!apart?.percent) return draw();
  measure(state, apart);
  // A cut through the design, its filled face, the layer looked at, the marks on faces and the stripes of the overhangs
  // belong to where the parts really are.
  const cutBack = hasActiveClipping(state) ? withoutCut(state) : null;
  const overhangs = overhangUniforms.uOverhangOn.value;
  overhangUniforms.uOverhangOn.value = 0;
  const marks = [state.flushHatchLayer, state.scene.getObjectByName("LayerView")].filter((layer): layer is THREE.Group => Boolean(layer?.visible));
  marks.forEach((layer) => { layer.visible = false; });
  const before: Array<{ object: THREE.Object3D; matrix: THREE.Matrix4; auto: boolean }> = [];
  const move = new THREE.Matrix4();
  const toParent = new THREE.Matrix4();
  try {
    for (const { object, shift } of apart.shifts) {
      if (shift.lengthSq() === 0 || !object.parent) continue;
      if (object.matrixAutoUpdate) object.updateMatrix();
      before.push({ object, matrix: object.matrix.clone(), auto: object.matrixAutoUpdate });
      object.matrixAutoUpdate = false;
      // The way in the scene, whatever turned or stretched bundle the part hangs in.
      const parent = object.parent.matrixWorld;
      move.makeTranslation(shift.x * apart.percent / 100, shift.y * apart.percent / 100, shift.z * apart.percent / 100);
      object.matrix.premultiply(toParent.copy(parent).invert().multiply(move).multiply(parent));
      object.updateMatrixWorld(true);
    }
    return draw();
  } finally {
    for (const { object, matrix, auto } of before) {
      object.matrix.copy(matrix);
      object.matrixAutoUpdate = auto;
      object.updateMatrixWorld(true);
    }
    marks.forEach((layer) => { layer.visible = true; });
    overhangUniforms.uOverhangOn.value = overhangs;
    cutBack?.();
  }
}

function boxApart(state: ThreeState, plate: number): THREE.Box3 {
  const { percent, shifts } = state.partsApart!;
  return shifts.filter((each) => each.plate === plate).reduce((all, { box, shift }) => all.union(box.clone().translate(shift.clone().multiplyScalar(percent / 100))), new THREE.Box3());
}

/**
 * Pulls the parts apart by so many percent, that way, and lets the view go along: what filled the picture before still
 * fills it, from the same side. Returns whether any part moves.
 */
export function pullPartsApart(state: ThreeState, percent: number, direction: ExplodedDirection, plates?: PartsApart["plates"]): boolean {
  const apart = (state.partsApart ??= { percent: 0, direction, drawn: [], shifts: [] });
  if (!percent && !apart.percent) {
    apart.direction = direction;
    return false;
  }
  apart.plates = plates;
  measure(state, apart);
  // Of several plates the one looked at counts.
  const away = (box: THREE.Box3) => box.distanceToPoint(state.controls.target);
  const plate = apart.shifts.reduce<Shift | null>((near, each) => (near && away(near.box) <= away(each.box) ? near : each), null)?.plate ?? 0;
  const from = boxApart(state, plate);
  Object.assign(apart, { percent, direction });
  measure(state, apart);
  const to = boxApart(state, plate);
  state.needsRender = true;
  if (boxInSceneReach(from) && boxInSceneReach(to)) followBox(state, from, to);
  return apart.shifts.some(({ shift }) => shift.lengthSq() > 0);
}

/** The parts together at once, with the view left as it is: the presentation puts it back itself. */
export function partsTogether(state: ThreeState) {
  state.partsApart = undefined;
  state.needsRender = true;
}

/** How much of the picture's height the box asks for from this side, its width counted by the shape of the picture. */
function heightInView({ camera }: ThreeState, box: THREE.Box3): number {
  camera.updateMatrixWorld();
  const seen = box.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(camera.quaternion).invert()).getSize(new THREE.Vector3());
  const aspect = camera instanceof THREE.OrthographicCamera ? (camera.right - camera.left) / (camera.top - camera.bottom) : camera.aspect;
  return Math.max(seen.y, seen.x / aspect, 1e-6);
}

function followBox(state: ThreeState, from: THREE.Box3, to: THREE.Box3) {
  const [middle, next] = [from.getCenter(new THREE.Vector3()), to.getCenter(new THREE.Vector3())];
  if (from.equals(to)) return;
  // The turntable's slide to the middle is done first: it goes to where the middle was.
  if (state.cameraTurn) stepCameraTurn(state, Number.POSITIVE_INFINITY);
  const { camera, controls } = state;
  const scale = heightInView(state, to) / heightInView(state, from);
  const place = (point: THREE.Vector3) => point.sub(middle).multiplyScalar(scale).add(next);
  const offset = camera.position.clone().sub(controls.target);
  place(controls.target);
  // The view may look beside the plate and back off as far as the parts reach now (constrainCamera).
  state.focusReach = (state.focusReach?.clone() ?? new THREE.Box3()).union(to).expandByPoint(controls.target);
  if (camera instanceof THREE.OrthographicCamera) {
    const range = orthographicZoomRange(camera, cameraMaxDistanceOf(state));
    camera.position.copy(controls.target).add(offset);
    camera.zoom = Math.min(range.max, camera.zoom / scale);
    controls.minZoom = Math.min(controls.minZoom, camera.zoom);
    camera.updateProjectionMatrix();
  } else {
    offset.multiplyScalar(scale);
    camera.position.copy(controls.target).add(offset);
    controls.maxDistance = Math.max(controls.maxDistance, offset.length());
  }
}
