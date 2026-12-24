import * as THREE from "three";
import { houseRoofFaces, type HouseRoofBox, type HouseRoofFields } from "@/lib/houseRoof";

/** The house roof as the view draws it, and the mesh the editor's other tools take (Discussion #2924). */
export function createHouseRoofGeometry(shape: HouseRoofFields & HouseRoofBox): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const face of houseRoofFaces(shape, shape)) {
    // Every face is convex: a fan from its first corner fills it.
    for (let i = 2; i < face.length; i += 1) {
      for (const p of [face[0], face[i - 1], face[i]]) positions.push(p.x, p.y, p.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
