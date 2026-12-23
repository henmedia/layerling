import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { frameBounds, syncViewCube } from "@/components/workplane/cameraRig";
import { clearanceFocusBox } from "@/components/workplane/ClearanceMarkOverlay";
import { RENDER_LAYER_HELPERS, setObjectRenderLayer, type ThreeState } from "@/components/workplane/ViewportOverlays";
import type { ClearanceBox } from "@/lib/clearanceCheck";
import type { FindingLevel } from "@/lib/findings";

/*
 * What the layer view of the layer check (Druckanalyse) draws in the 3D view. The bodies are cut at the top of the layer
 * shown, with the section view's plane (only the bodies' own materials are cut, as by the section view); "only this
 * layer" and "from - to" cut away what lies below as well, with a plane for the whole view. Over the cut lies the layer's
 * cross-section, filled, so the cut bodies do not look hollow; the places a finding marks are painted on their layers,
 * yellow for a hint and red for a problem; the layers still to come may show as faint outlines.
 */

/** Polygons in the kernel's frame (x, and the scene's -z), flat lists of points, at a height `z` (the scene's y). */
export type LayerViewPolygons = { z: number; polygons: number[][] };

export type LayerView = {
  /** The bodies are cut away above this height (the top of the layer shown). */
  top: number;
  /** And below this one, for "only this layer" and "from - to"; null keeps everything under the top. */
  bottom: number | null;
  /** The cross-section of the layer shown, at its top. */
  cap: LayerViewPolygons | null;
  /** Places to paint: each finding's outline on its layers. */
  marks: Array<LayerViewPolygons & { level: FindingLevel; active: boolean }>;
  /** Outlines of the layers still to come, faint; empty when the shadow is off. */
  ghost: LayerViewPolygons[];
  /** Where the camera goes; `request` counts the jumps, each one brings the camera there. */
  focus: ClearanceBox | null;
  request: number;
};

const CAP_COLOR = "#8fb3e0";
const HINT_COLOR = "#f2c230";
const PROBLEM_COLOR = "#e5484d";
const GHOST_COLOR = "#9aa4b2";

type Saved = { position: THREE.Vector3; target: THREE.Vector3; zoom: number; up: THREE.Vector3; flat: boolean };
const groups = new WeakMap<ThreeState, THREE.Group>();
const savedCameras = new WeakMap<ThreeState, Saved>();
const lowerPlanes = new WeakMap<ThreeState, THREE.Plane>();

function signedArea(flat: number[]) {
  let area = 0;
  for (let index = 0; index < flat.length; index += 2) {
    const next = (index + 2) % flat.length;
    area += flat[index] * flat[next + 1] - flat[next] * flat[index + 1];
  }
  return area / 2;
}

function insidePolygon(x: number, y: number, flat: number[]) {
  let inside = false;
  for (let index = 0, previous = flat.length - 2; index < flat.length; previous = index, index += 2) {
    const [xi, yi, xj, yj] = [flat[index], flat[index + 1], flat[previous], flat[previous + 1]];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * The polygons filled as triangles in the scene's frame at height `z`: Manifold gives outer outlines counter-clockwise
 * and holes clockwise; each hole goes with the smallest outline round it.
 */
export function layerFillPositions(polygons: readonly number[][], z: number): number[] {
  const outers = polygons.filter((flat) => flat.length >= 6 && signedArea(flat) > 0);
  const holes = polygons.filter((flat) => flat.length >= 6 && signedArea(flat) < 0);
  const holesOf = new Map<number[], number[][]>(outers.map((outer) => [outer, []]));
  // Each outline's box and area once; a hole is only tested against outlines whose box holds its first point
  // (Antigravity round 33). The same owner as before: the smallest outline round it.
  const outerInfo = outers.map((outer) => {
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let index = 0; index + 1 < outer.length; index += 2) {
      const [x, y] = [outer[index], outer[index + 1]];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    return { outer, area: Math.abs(signedArea(outer)), minX, maxX, minY, maxY };
  });
  for (const hole of holes) {
    const [x, y] = [hole[0], hole[1]];
    let owner: (typeof outerInfo)[number] | null = null;
    for (const info of outerInfo) {
      if (x < info.minX || x > info.maxX || y < info.minY || y > info.maxY) continue;
      if (owner && info.area >= owner.area) continue;
      if (insidePolygon(x, y, info.outer)) owner = info;
    }
    if (owner) holesOf.get(owner.outer)!.push(hole);
  }
  const positions: number[] = [];
  const vectors = (flat: number[]) => {
    const points: THREE.Vector2[] = [];
    for (let index = 0; index < flat.length; index += 2) points.push(new THREE.Vector2(flat[index], flat[index + 1]));
    return points;
  };
  for (const outer of outers) {
    const contour = vectors(outer);
    const inner = holesOf.get(outer)!.map(vectors);
    const all = [...contour, ...inner.flat()];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, inner)) {
      for (const point of [all[a], all[b], all[c]]) positions.push(point.x, z, -point.y);
    }
  }
  return positions;
}

function outlinePositions(polygons: readonly number[][], z: number, into: number[]) {
  for (const flat of polygons) {
    for (let index = 0; index < flat.length; index += 2) {
      const next = (index + 2) % flat.length;
      into.push(flat[index], z, -flat[index + 1], flat[next], z, -flat[next + 1]);
    }
  }
}

function fillMesh(positions: number[], color: string, opacity: number, order: number) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  // No normals: an unlit MeshBasicMaterial does not read them.
  const material = new THREE.MeshBasicMaterial({
    color, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -(order + 2),
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1000 + order;
  return mesh;
}

function clearGroup(state: ThreeState) {
  const group = groups.get(state);
  if (!group) return;
  state.scene.remove(group);
  group.traverse((child) => {
    const object = child as THREE.Mesh;
    object.geometry?.dispose();
    (object.material as THREE.Material | undefined)?.dispose?.();
  });
  groups.delete(state);
}

/** Draws the layer view, replacing what it drew before; null takes it away and gives the camera back. */
export function syncLayerViewOverlay(state: ThreeState, view: LayerView | null) {
  clearGroup(state);
  if (!view) {
    state.renderer.clippingPlanes = [];
    lowerPlanes.delete(state);
    state.needsRender = true;
    return;
  }
  // The lower cut, for the whole view: the bodies' materials hold the section view's plane.
  if (view.bottom !== null) {
    let plane = lowerPlanes.get(state);
    if (!plane) {
      plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      lowerPlanes.set(state, plane);
    }
    plane.constant = -view.bottom + 1e-4;
    state.renderer.clippingPlanes = [plane];
  } else {
    state.renderer.clippingPlanes = [];
  }
  const group = new THREE.Group();
  group.name = "LayerView";
  if (view.cap?.polygons.length) {
    const fill = layerFillPositions(view.cap.polygons, view.cap.z - 0.002);
    if (fill.length) group.add(fillMesh(fill, CAP_COLOR, 1, 1));
    const lines: number[] = [];
    outlinePositions(view.cap.polygons, view.cap.z, lines);
    const outline = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: "#2f5f9e" }));
    outline.renderOrder = 1004;
    group.add(outline);
  }
  view.marks.forEach((mark, index) => {
    const fill = layerFillPositions(mark.polygons, mark.z);
    if (!fill.length) return;
    group.add(fillMesh(fill, mark.level === "problem" ? PROBLEM_COLOR : HINT_COLOR, mark.active ? 0.95 : 0.6, 2 + Math.min(index, 4)));
  });
  if (view.ghost.length) {
    const lines: number[] = [];
    for (const layer of view.ghost) outlinePositions(layer.polygons, layer.z, lines);
    const ghost = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)),
      new THREE.LineBasicMaterial({ color: GHOST_COLOR, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    ghost.renderOrder = 999;
    group.add(ghost);
  }
  group.traverse((child) => setObjectRenderLayer(child, RENDER_LAYER_HELPERS));
  state.scene.add(group);
  groups.set(state, group);
  state.needsRender = true;
}

/** Keeps the camera as it was when the layer view opened, once. */
export function saveLayerViewCamera(state: ThreeState) {
  if (savedCameras.has(state)) return;
  const camera = state.camera;
  savedCameras.set(state, { position: camera.position.clone(), target: state.controls.target.clone(), zoom: camera.zoom, up: camera.up.clone(), flat: Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera) });
}

/** Puts the camera back where it was when the layer view opened. */
export function restoreLayerViewCamera(state: ThreeState) {
  const saved = savedCameras.get(state);
  savedCameras.delete(state);
  if (!saved) return;
  state.cameraTurn = null;
  state.camera.position.copy(saved.position);
  state.camera.up.copy(saved.up);
  // A flat camera's zoom is its size on screen; put on a perspective camera (the projection switched while the layer
  // view was open) it blew the view up several times over (Antigravity, round 31). Only the same kind of camera takes it.
  if (saved.flat === Boolean((state.camera as THREE.OrthographicCamera).isOrthographicCamera)) state.camera.zoom = saved.zoom;
  state.controls.target.copy(saved.target);
  state.camera.lookAt(saved.target);
  state.camera.updateProjectionMatrix();
  state.controls.update();
  state.needsRender = true;
}

/** A finding clicked brings the camera to its place, as in the print check; moving through the layers leaves it alone. */
export function useLayerViewFocus(stateRef: RefObject<ThreeState | null>, viewCubeRef: RefObject<HTMLDivElement | null>, view: LayerView | null) {
  const focusRef = useRef<LayerView["focus"]>(null);
  // Opened again by its button, the view shows the last finding still, but nobody clicked: the camera stays.
  const handledRef = useRef(0);
  focusRef.current = view?.focus ?? null;
  const request = view?.focus ? view.request : 0;
  useEffect(() => {
    const state = stateRef.current;
    const focus = focusRef.current;
    if (!state || !focus || !request || request === handledRef.current) return;
    handledRef.current = request;
    frameBounds(state, clearanceFocusBox({ box: focus }));
    syncViewCube(state, viewCubeRef.current);
    state.needsRender = true;
  }, [request, stateRef, viewCubeRef]);
}
