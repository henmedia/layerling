import * as THREE from "three";

/** More triangles than this are not walked for the cut line: the plane is drawn all the same, and the line is left out. */
export const SPLIT_OUTLINE_MAX_TRIANGLES = 600_000;

/** A corner this close to the plane (mm) lies on it. */
const ON_PLANE = 1e-5;

/**
 * Where a plane meets the surfaces of some meshes: pairs of points (x, y, z, x, y, z) in world space, one pair
 * for each triangle the plane crosses. The cut line of the split tool (#615). A plane laid exactly on a face - a
 * lid cut at its plate's thickness (#1263) - meets the walls along their edges: those edges are the line.
 */
export function planeCrossingSegments(meshes: readonly THREE.Mesh[], origin: readonly [number, number, number], planeNormal: readonly [number, number, number]): number[] {
  const points: number[] = [];
  let triangles = 0;
  for (const mesh of meshes) {
    const geometry = mesh.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute("position");
    if (position) triangles += geometry.index ? geometry.index.count / 3 : position.count / 3;
  }
  if (triangles > SPLIT_OUTLINE_MAX_TRIANGLES) return points;

  const normal = new THREE.Vector3(...planeNormal).normalize();
  const start = new THREE.Vector3(...origin);
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const distance = [0, 0, 0];
  const crossing = new THREE.Vector3();
  for (const mesh of meshes) {
    const geometry = mesh.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute("position");
    if (!position) continue;
    mesh.updateWorldMatrix(true, false);
    const e = mesh.matrixWorld.elements;
    const lnx = normal.x * e[0] + normal.y * e[1] + normal.z * e[2];
    const lny = normal.x * e[4] + normal.y * e[5] + normal.z * e[6];
    const lnz = normal.x * e[8] + normal.y * e[9] + normal.z * e[10];
    const ld = normal.x * (e[12] - start.x) + normal.y * (e[13] - start.y) + normal.z * (e[14] - start.z);
    const reject = ON_PLANE * 2;
    const index = geometry.index;
    const count = Math.floor((index ? index.count : position.count) / 3);
    const directPos = !(position as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && !position.normalized ? position.array : null;
    const idxArr = index ? index.array : null;
    for (let triangle = 0; triangle < count; triangle += 1) {
      const base = triangle * 3;
      const v0 = idxArr ? idxArr[base] : base;
      const v1 = idxArr ? idxArr[base + 1] : base + 1;
      const v2 = idxArr ? idxArr[base + 2] : base + 2;
      let d0: number, d1: number, d2: number;
      if (directPos) {
        const p0 = v0 * 3, p1 = v1 * 3, p2 = v2 * 3;
        d0 = lnx * directPos[p0] + lny * directPos[p0 + 1] + lnz * directPos[p0 + 2] + ld;
        d1 = lnx * directPos[p1] + lny * directPos[p1 + 1] + lnz * directPos[p1 + 2] + ld;
        d2 = lnx * directPos[p2] + lny * directPos[p2 + 1] + lnz * directPos[p2 + 2] + ld;
      } else {
        d0 = lnx * position.getX(v0) + lny * position.getY(v0) + lnz * position.getZ(v0) + ld;
        d1 = lnx * position.getX(v1) + lny * position.getY(v1) + lnz * position.getZ(v1) + ld;
        d2 = lnx * position.getX(v2) + lny * position.getY(v2) + lnz * position.getZ(v2) + ld;
      }
      if ((d0 > reject && d1 > reject && d2 > reject) || (d0 < -reject && d1 < -reject && d2 < -reject)) continue;
      corner[0].fromBufferAttribute(position, v0).applyMatrix4(mesh.matrixWorld);
      corner[1].fromBufferAttribute(position, v1).applyMatrix4(mesh.matrixWorld);
      corner[2].fromBufferAttribute(position, v2).applyMatrix4(mesh.matrixWorld);
      for (let k = 0; k < 3; k += 1) {
        distance[k] = normal.dot(crossing.copy(corner[k]).sub(start));
        if (Math.abs(distance[k]) < ON_PLANE) distance[k] = 0;
      }
      if ((distance[0] > 0 && distance[1] > 0 && distance[2] > 0) || (distance[0] < 0 && distance[1] < 0 && distance[2] < 0)) continue;
      const onPlane = [0, 1, 2].filter((k) => distance[k] === 0);
      // A triangle lying in the plane draws nothing; its border is drawn by the walls round it.
      if (onPlane.length === 3) continue;
      if (onPlane.length === 2) {
        const [a, b] = onPlane;
        points.push(corner[a].x, corner[a].y, corner[a].z, corner[b].x, corner[b].y, corner[b].z);
        continue;
      }
      const found: number[] = [];
      for (let k = 0; k < 3; k += 1) {
        const next = (k + 1) % 3;
        const a = distance[k];
        const b = distance[next];
        if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
          crossing.copy(corner[k]).lerp(corner[next], a / (a - b));
          found.push(crossing.x, crossing.y, crossing.z);
        } else if (a === 0 && b !== 0) {
          found.push(corner[k].x, corner[k].y, corner[k].z);
        }
      }
      if (found.length >= 6) points.push(found[0], found[1], found[2], found[3], found[4], found[5]);
    }
  }
  return points;
}
