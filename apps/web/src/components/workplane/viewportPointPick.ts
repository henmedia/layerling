import * as THREE from "three";
import { fastEdgesGeometry } from "@/lib/fastEdgesGeometry";
import { pointerReach } from "@/lib/pointerReach";
import { findShapeObject, opaqueShapeSurfaces, worldPointHidden, type ThreeState } from "./ViewportOverlays";

const creaseEdgesByGeometry = new WeakMap<THREE.BufferGeometry, Float32Array>();

/**
 * The 25° crease edges of a geometry, in its own space, as pairs of points: worked out once per geometry and shared
 * by the point pick here and the face snap of placing on a face (placementFeatureSnap), which ask for the same lines.
 * Null for a big imported mesh, which would stall the pointer while its edges are worked out.
 */
export function creaseEdgePositions(geometry: THREE.BufferGeometry): Float32Array | null {
  if ((geometry.index?.count ?? geometry.getAttribute("position")?.count ?? 0) > 600_000) return null;
  const cached = creaseEdgesByGeometry.get(geometry);
  if (cached) return cached;
  const edgeGeometry = fastEdgesGeometry(geometry, 25);
  // Its own Float32Array, never handed to the graphics card: kept as it is, no copy needed.
  const positions = edgeGeometry.getAttribute("position").array as Float32Array;
  edgeGeometry.dispose();
  creaseEdgesByGeometry.set(geometry, positions);
  return positions;
}

/** The crease edges of a mesh, in its own space. */
function creaseEdges(mesh: THREE.Mesh<THREE.BufferGeometry>): Float32Array | null {
  return creaseEdgePositions(mesh.geometry);
}

export type MeshFeature = { kind: "vertex" | "edge"; shapeId: string; point: THREE.Vector3; distance: number };

/**
 * The corner of one of these bodies nearest to the pointer, or else the nearest spot on one of their edges, within
 * reach on the screen (Discussion #1491). The corners and edges come from the meshes themselves (25° crease), so a
 * body that is not selected - which draws no edge lines - has them too, and one a body in front hides is left out.
 * `shapeId` is the id asked for, also when the mesh belongs to a part inside a group.
 */
export function meshFeatureNear(state: ThreeState, shapeIds: readonly string[], clientX: number, clientY: number): MeshFeature | null {
  const rect = state.renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const pointerX = clientX - rect.left;
  const pointerY = clientY - rect.top;
  const vertexReach = pointerReach(10);
  const edgeReach = pointerReach(8);
  state.camera.updateMatrixWorld();
  const vertices: MeshFeature[] = [];
  const edges: MeshFeature[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const aScreen = { x: 0, y: 0 };
  const bScreen = { x: 0, y: 0 };
  // Into `out`, or false for a point behind the camera or outside the depth range.
  const screen = (point: THREE.Vector3, out: { x: number; y: number }) => {
    projected.copy(point).project(state.camera);
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) return false;
    out.x = ((projected.x + 1) / 2) * rect.width;
    out.y = ((1 - projected.y) / 2) * rect.height;
    return true;
  };
  const reach = Math.max(vertexReach, edgeReach);
  const corner = new THREE.Vector3();
  const cornerScreen = { x: 0, y: 0 };
  // Every edge lies in the mesh's box: when all its corners are in front of the camera, the box's outline on the
  // screen holds every edge, so a mesh whose outline is farther than reach from the pointer has nothing to give.
  const outOfReach = (mesh: THREE.Mesh<THREE.BufferGeometry>) => {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box || box.isEmpty()) return false;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let at = 0; at < 8; at += 1) {
      corner.set(at & 1 ? box.max.x : box.min.x, at & 2 ? box.max.y : box.min.y, at & 4 ? box.max.z : box.min.z).applyMatrix4(mesh.matrixWorld);
      if (!screen(corner, cornerScreen)) return false;
      minX = Math.min(minX, cornerScreen.x);
      minY = Math.min(minY, cornerScreen.y);
      maxX = Math.max(maxX, cornerScreen.x);
      maxY = Math.max(maxY, cornerScreen.y);
    }
    return pointerX < minX - reach || pointerX > maxX + reach || pointerY < minY - reach || pointerY > maxY + reach;
  };
  shapeIds.forEach((shapeId) => {
    const object = findShapeObject(state, shapeId);
    if (!object || !object.visible) return;
    object.updateWorldMatrix(true, true);
    const notClipped = (point: THREE.Vector3) => !state.sectionPlane || state.sectionPlane.distanceToPoint(point) >= -0.001;
    object.traverseVisible((child) => {
      if (!(child instanceof THREE.Mesh) || !child.visible || !child.layers.isEnabled(1)) return;
      const mesh = child as THREE.Mesh<THREE.BufferGeometry>;
      if (outOfReach(mesh)) return;
      const positions = creaseEdges(mesh);
      if (!positions) return;
      for (let index = 0; index + 5 < positions.length; index += 6) {
        a.set(positions[index], positions[index + 1], positions[index + 2]).applyMatrix4(child.matrixWorld);
        b.set(positions[index + 3], positions[index + 4], positions[index + 5]).applyMatrix4(child.matrixWorld);
        if (!screen(a, aScreen) || !screen(b, bScreen)) continue;
        const aDistance = Math.hypot(aScreen.x - pointerX, aScreen.y - pointerY);
        if (aDistance <= vertexReach && notClipped(a)) vertices.push({ kind: "vertex", shapeId, point: a.clone(), distance: aDistance });
        const bDistance = Math.hypot(bScreen.x - pointerX, bScreen.y - pointerY);
        if (bDistance <= vertexReach && notClipped(b)) vertices.push({ kind: "vertex", shapeId, point: b.clone(), distance: bDistance });
        const dx = bScreen.x - aScreen.x;
        const dy = bScreen.y - aScreen.y;
        const lengthSq = dx * dx + dy * dy;
        if (lengthSq < 1) continue;
        const amount = Math.min(1, Math.max(0, ((pointerX - aScreen.x) * dx + (pointerY - aScreen.y) * dy) / lengthSq));
        const distance = Math.hypot(pointerX - (aScreen.x + dx * amount), pointerY - (aScreen.y + dy * amount));
        if (distance <= edgeReach) {
          const edgePoint = a.clone().lerp(b, amount);
          if (notClipped(edgePoint)) edges.push({ kind: "edge", shapeId, point: edgePoint, distance });
        }
      }
    });
  });
  // A corner shared by several edges comes once per edge: its hiding is cast once.
  const hidden = new Set<string>();
  let surfaces: THREE.Mesh[] | null = null;
  const inView = (feature: MeshFeature) => {
    const key = `${feature.point.x},${feature.point.y},${feature.point.z}`;
    if (hidden.has(key)) return false;
    surfaces ??= opaqueShapeSurfaces(state);
    if (!worldPointHidden(feature.point, state, undefined, surfaces)) return true;
    hidden.add(key);
    return false;
  };
  vertices.sort((first, second) => first.distance - second.distance);
  const vertex = vertices.find(inView);
  if (vertex) return vertex;
  edges.sort((first, second) => first.distance - second.distance);
  return edges.find(inView) ?? null;
}
