import * as THREE from "three";

/** Closer than this to the point, in mm, a crossing is the face the point lies on itself, not the other side. */
const SAME_FACE = 1e-3;
/** Crossings this close on the same mesh and direction are two triangles sharing an edge hit by one ray. */
const SAME_HIT = 1e-4;

export type WallThickness = {
  /** Where the straight line into the body comes out again. */
  exit: THREE.Vector3;
  /** How much material lies between the point and there, in mm. */
  thickness: number;
};

function materialHasSingleSide(material: THREE.Material | THREE.Material[]): boolean {
  return Array.isArray(material)
    ? material.some((entry) => entry.side !== THREE.DoubleSide)
    : material.side !== THREE.DoubleSide;
}

/**
 * How thick a body is at a point on its surface (Discussion #1820): the way from the point straight in, square to
 * the face it lies on, to where the material ends. On a hollowed box that is the wall, on a solid block all of the
 * block, on a cylinder's side its diameter.
 *
 * The line is followed from the point inward across every part of the body: entering an overlapping part adds one,
 * leaving a surface subtracts one, and thickness is where the count drops to zero. For open or inverted meshes where
 * the count never reaches zero, it falls back to the nearest crossing. Only surfaces count, not the edge lines.
 *
 * `layer`: the render layer the body's surfaces are on, when the scene sorts its objects into layers.
 */
export function wallThicknessAt(body: THREE.Object3D, point: THREE.Vector3, outwardNormal: THREE.Vector3, layer?: number): WallThickness | null {
  if (outwardNormal.lengthSq() < 1e-12) return null;
  const outward = outwardNormal.clone().normalize();
  body.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(body);
  if (box.isEmpty()) return null;
  // Far enough back to start outside the body wherever the point lies on it.
  const reach = box.getSize(new THREE.Vector3()).length() + 1;

  // DoubleSide meshes report both entry and exit faces on one ray; FrontSide meshes only report faces pointing
  // against the ray, so cast an inward ray too when any surface uses a single-sided material.
  let needsInwardRay = false;
  body.traverse((child) => {
    if (needsInwardRay || !(child instanceof THREE.Mesh)) return;
    if (layer !== undefined && !child.layers.isEnabled(layer)) return;
    if (materialHasSingleSide(child.material)) needsInwardRay = true;
  });

  const fromFar = new THREE.Raycaster(point.clone().addScaledVector(outward, -reach), outward, 0, reach + SAME_FACE);
  if (layer !== undefined) fromFar.layers.set(layer);
  const farHits = fromFar.intersectObject(body, true);

  const inward = outward.clone().negate();
  let inwardHits: THREE.Intersection[] = [];
  if (needsInwardRay) {
    const fromPoint = new THREE.Raycaster(point.clone().addScaledVector(outward, SAME_FACE), inward, 0, reach + SAME_FACE);
    if (layer !== undefined) fromPoint.layers.set(layer);
    inwardHits = fromPoint.intersectObject(body, true);
  }

  const normalMatrices = new Map<THREE.Mesh, THREE.Matrix3>();
  const worldNormal = new THREE.Vector3();
  const faceDot = (hit: THREE.Intersection): number => {
    if (!hit.face) return 0;
    const mesh = hit.object as THREE.Mesh;
    let matrix = normalMatrices.get(mesh);
    if (!matrix) {
      matrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
      normalMatrices.set(mesh, matrix);
    }
    worldNormal.copy(hit.face.normal).applyMatrix3(matrix).normalize();
    return worldNormal.dot(outward);
  };

  type Crossing = { mesh: THREE.Mesh; depth: number; delta: 1 | -1; point: THREE.Vector3 };
  const raw: Crossing[] = [];
  let nearestFallback: { depth: number; point: THREE.Vector3 } | null = null;

  const collect = (hits: readonly THREE.Intersection[], depthOf: (hit: THREE.Intersection) => number, fallbackEligible: boolean) => {
    for (const hit of hits) {
      if (!(hit.object instanceof THREE.Mesh)) continue;
      const depth = depthOf(hit);
      if (fallbackEligible && depth > SAME_FACE && (!nearestFallback || depth < nearestFallback.depth)) {
        nearestFallback = { depth, point: hit.point };
      }
      const dot = faceDot(hit);
      if (Math.abs(dot) < 1e-6) continue;
      // Outward normal pointing back toward `point` enters a solid (+1); pointing away exits one (-1).
      raw.push({ mesh: hit.object, depth, delta: dot > 0 ? 1 : -1, point: hit.point });
    }
  };
  collect(farHits, (hit) => reach - hit.distance, true);
  if (inwardHits.length) collect(inwardHits, (hit) => hit.distance - SAME_FACE, false);

  const fallback = nearestFallback as { depth: number; point: THREE.Vector3 } | null;
  if (!fallback && !raw.length) return null;

  // Merge duplicate hits of the same mesh, depth and direction (e.g. a ray along a shared triangle edge, or seen by both rays).
  raw.sort((a, b) => a.depth - b.depth);
  const crossings: Crossing[] = [];
  for (const crossing of raw) {
    let duplicate = false;
    for (let i = crossings.length - 1; i >= 0 && crossing.depth - crossings[i].depth <= SAME_HIT; i -= 1) {
      if (crossings[i].mesh === crossing.mesh && crossings[i].delta === crossing.delta) {
        duplicate = true;
        break;
      }
    }
    if (!duplicate) crossings.push(crossing);
  }

  // Count how many distinct parts have an entry face right at `point` (e.g. a letter flush with a plate's top).
  let entriesAtStart = 0;
  let index = 0;
  while (index < crossings.length && crossings[index].depth <= SAME_FACE) {
    if (crossings[index].delta === 1) entriesAtStart += 1;
    index += 1;
  }

  let inside = Math.max(1, entriesAtStart);
  while (index < crossings.length) {
    const clusterDepth = crossings[index].depth;
    let end = index + 1;
    while (end < crossings.length && crossings[end].depth - clusterDepth <= SAME_HIT) end += 1;
    // Process exits before entries at equal depth so parts that only touch stop where the first part ends.
    for (let i = index; i < end; i += 1) {
      if (crossings[i].delta === -1) {
        inside -= 1;
        if (inside === 0) {
          return { exit: crossings[i].point.clone(), thickness: crossings[i].depth };
        }
      }
    }
    for (let i = index; i < end; i += 1) {
      if (crossings[i].delta === 1) inside += 1;
    }
    index = end;
  }

  return fallback ? { exit: fallback.point.clone(), thickness: fallback.depth } : null;
}
