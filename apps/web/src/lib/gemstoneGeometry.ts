import * as THREE from "three";
import { cabochonMeshData, gemstoneFaces, type GemstoneSpec } from "@/lib/gemstone";

/**
 * Display and boolean BufferGeometry for all six gemstone cuts:
 * - Faceted cuts: non-indexed with flat face normals so every facet reads crisply.
 * - Cabochon: smooth indexed ellipsoid dome with sharp bottom edge.
 */
export function createGemstoneGeometry(spec: GemstoneSpec): THREE.BufferGeometry {
  const faces = gemstoneFaces(spec);
  if (!faces) {
    const { positions, normals, indices } = cabochonMeshData(spec);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  let triCount = 0;
  for (const face of faces) {
    if (face.length >= 3) triCount += face.length - 2;
  }
  const positions = new Float32Array(triCount * 9);
  let cursor = 0;
  const push = (p: { x: number; y: number; z: number }) => {
    positions[cursor] = p.x;
    positions[cursor + 1] = p.y;
    positions[cursor + 2] = p.z;
    cursor += 3;
  };
  for (const face of faces) {
    for (let i = 1; i + 1 < face.length; i += 1) {
      push(face[0]);
      push(face[i]);
      push(face[i + 1]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
