import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { describe, expect, it } from "vitest";

/*
 * The print check's thin walls and the mold's undercuts shoot a ray from each triangle and ask whether what it hits
 * is that same triangle (`hit.faceIndex === tri`). A MeshBVH built without `indirect` sorts the triangles, so a hit's
 * faceIndex is a place in the sorted list and the question compared two different numberings: a far face that sat at
 * the triangle's own number was taken for the triangle itself. With `indirect: true` the tree leaves the triangles in
 * their order. This holds the library to that, for a mesh with an index (printCheck.ts) and one without (moldTool.ts).
 */
function ownNumbers(indexed: boolean, indirect: boolean) {
  const source = new THREE.BoxGeometry(10, 10, 10, 4, 4, 4);
  const geometry = indexed ? source : source.toNonIndexed();
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const triangles = index ? index.count / 3 : position.count / 3;
  // The middle of every triangle as the mesh has it before the tree is built.
  const middles: THREE.Vector3[] = [];
  for (let tri = 0; tri < triangles; tri += 1) {
    const middle = new THREE.Vector3();
    for (let corner = 0; corner < 3; corner += 1) {
      const vertex = index ? index.getX(tri * 3 + corner) : tri * 3 + corner;
      middle.add(new THREE.Vector3(position.getX(vertex), position.getY(vertex), position.getZ(vertex)));
    }
    middles.push(middle.multiplyScalar(1 / 3));
  }
  const bvh = new MeshBVH(geometry, indirect ? { indirect: true } : {});
  const ray = new THREE.Ray();
  let own = 0;
  middles.forEach((middle, tri) => {
    // From outside straight at the triangle's middle: the first thing hit is that triangle.
    const outward = middle.clone().normalize();
    ray.origin.copy(middle).addScaledVector(outward, 5);
    ray.direction.copy(outward).negate();
    if (bvh.raycastFirst(ray, THREE.DoubleSide)?.faceIndex === tri) own += 1;
  });
  return { own, triangles };
}

describe("a hit's faceIndex and the triangle's own number", () => {
  it("are the same with indirect: true, with an index and without", () => {
    for (const indexed of [true, false]) {
      const { own, triangles } = ownNumbers(indexed, true);
      expect(triangles).toBe(192);
      expect(own).toBe(triangles);
    }
  });

  it("are not without it: the tree sorts the triangles", () => {
    // Should this ever pass with all 192, the option is no longer needed; until then it is.
    for (const indexed of [true, false]) expect(ownNumbers(indexed, false).own).toBeLessThan(192);
  });
});
