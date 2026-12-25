import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";

/** A body as it is drawn: three corners a face, the normal at each, and a tree to find the face at a point. */
export type DrawnSurface = { positions: Float32Array; normals: Float32Array; tree: MeshBVH; reach: number; /** The faces by the place of their middle: most faces are none that was cut. */ faces: Map<number, number> };

/** A number for a place, the same for places that lie closer than a thousandth of a millimetre, mostly. */
const placeKey = (x: number, y: number, z: number) => (Math.imul(Math.round(x * 1000), 73856093) ^ Math.imul(Math.round(y * 1000), 19349663) ^ Math.imul(Math.round(z * 1000), 83492791)) | 0;

/** How far a face of the body cut anew may lie off the drawn one: both are rounded to other numbers. In mm, and as a share of the body. */
const REACH = 0.02;
const REACH_SHARE = 1e-3;

/** The drawn `geometry`, stretched and moved by `matrix`, as normalsFromSurface asks for it. */
export function drawnSurface(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): DrawnSurface | null {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const normal = flat.getAttribute("normal");
  if (!position || !normal || position.count < 3) return null;
  const copy = new THREE.BufferGeometry();
  copy.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(position.array), 3));
  copy.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(normal.array), 3));
  if (flat !== geometry) flat.dispose();
  copy.applyMatrix4(matrix);
  // Indirect: the faces keep their order, a hit's face is the one in the lists.
  const tree = new MeshBVH(copy, { indirect: true });
  const size = copy.boundingBox ?? new THREE.Box3().setFromBufferAttribute(copy.getAttribute("position") as THREE.BufferAttribute);
  const positions = copy.getAttribute("position").array as Float32Array;
  const faces = new Map<number, number>();
  for (let face = 0; face * 9 + 8 < positions.length; face += 1) {
    const n = face * 9;
    faces.set(placeKey((positions[n] + positions[n + 3] + positions[n + 6]) / 3, (positions[n + 1] + positions[n + 4] + positions[n + 7]) / 3, (positions[n + 2] + positions[n + 5] + positions[n + 8]) / 3), face);
  }
  return {
    positions,
    faces,
    normals: copy.getAttribute("normal").array as Float32Array,
    tree,
    reach: Math.min(REACH, REACH_SHARE * size.getSize(new THREE.Vector3()).length()),
  };
}

/**
 * Lights a body whose faces were cut into smaller ones (paint) as it is drawn without the cuts: each corner takes the
 * normal the drawn face below it has there. Working them out anew from the angles between the faces drew edges on a body
 * that has none, or blurred those it has. `geometry` has three corners of its own for every face. Returns the faces no drawn
 * one lies under; those are lit flat.
 */
export function normalsFromSurface(geometry: THREE.BufferGeometry, surface: DrawnSurface): number[] {
  const corners = geometry.getAttribute("position").array;
  const result = new Float32Array(corners.length);
  const { positions, normals, tree, reach, faces } = surface;
  const lost: number[] = [];
  const own = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const drawn = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [middle, facing, drawnFacing, point, share] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const target = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  /** The drawn face at a point that faces the way this one does, set in `drawn`; -1 without one. */
  const faceAt = (at: THREE.Vector3) => {
    const hit = tree.closestPointToPoint(at, target, 0, reach);
    if (!hit || hit.distance > reach) return -1;
    drawn.forEach((corner, index) => corner.fromArray(positions, hit.faceIndex * 9 + index * 3));
    THREE.Triangle.getNormal(drawn[0], drawn[1], drawn[2], drawnFacing);
    return drawnFacing.dot(facing) > 0.9 ? hit.faceIndex : -1;
  };
  /** Takes the normals of the same face as it is drawn, whichever corner it starts with. */
  const takeWhole = (face: number) => {
    const n = face * 9;
    const same = faces.get(placeKey((corners[n] + corners[n + 3] + corners[n + 6]) / 3, (corners[n + 1] + corners[n + 4] + corners[n + 7]) / 3, (corners[n + 2] + corners[n + 5] + corners[n + 8]) / 3));
    if (same === undefined) return false;
    const m = same * 9;
    const near = reach / 20;
    for (let turn = 0; turn < 9; turn += 3) {
      let fits = true;
      for (let at = 0; at < 9 && fits; at += 1) fits = Math.abs(corners[n + at] - positions[m + ((at + turn) % 9)]) <= near;
      if (!fits) continue;
      for (let at = 0; at < 9; at += 1) result[n + at] = normals[m + ((at + turn) % 9)];
      return true;
    }
    return false;
  };
  for (let face = 0; face * 9 + 8 < corners.length; face += 1) {
    if (takeWhole(face)) continue;
    own.forEach((corner, index) => corner.fromArray(corners, face * 9 + index * 3));
    THREE.Triangle.getNormal(own[0], own[1], own[2], facing);
    middle.copy(own[0]).add(own[1]).add(own[2]).divideScalar(3);
    const below = faceAt(middle);
    if (below < 0) lost.push(face);
    let from = below;
    for (let index = 0; index < 3; index += 1) {
      const to = face * 9 + index * 3;
      if (below < 0) {
        facing.toArray(result, to);
        continue;
      }
      if (from !== below) {
        from = below;
        drawn.forEach((corner, at) => corner.fromArray(positions, below * 9 + at * 3));
      }
      let within = THREE.Triangle.getBarycoord(own[index], drawn[0], drawn[1], drawn[2], share);
      // The cut face reaches over several drawn ones, as the two halves of a cylinder's side: the one at this corner.
      if (!within || Math.min(share.x, share.y, share.z) < -1e-3) {
        const beside = faceAt(point.copy(own[index]).lerp(middle, 1e-3));
        if (beside >= 0) from = beside;
        else drawn.forEach((corner, at) => corner.fromArray(positions, below * 9 + at * 3));
        within = THREE.Triangle.getBarycoord(own[index], drawn[0], drawn[1], drawn[2], share);
      }
      if (!within) {
        facing.toArray(result, to);
        continue;
      }
      share.set(Math.max(0, share.x), Math.max(0, share.y), Math.max(0, share.z));
      const n = from * 9;
      point.set(
        normals[n] * share.x + normals[n + 3] * share.y + normals[n + 6] * share.z,
        normals[n + 1] * share.x + normals[n + 4] * share.y + normals[n + 7] * share.z,
        normals[n + 2] * share.x + normals[n + 5] * share.y + normals[n + 8] * share.z,
      );
      (point.lengthSq() > 1e-12 ? point.normalize() : point.copy(facing)).toArray(result, to);
    }
  }
  geometry.setAttribute("normal", new THREE.BufferAttribute(result, 3));
  return lost;
}
