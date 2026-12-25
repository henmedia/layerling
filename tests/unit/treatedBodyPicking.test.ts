import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BVH_PICKING_TRIANGLE_THRESHOLD, enableLazyMeshPicking, TREATED_BVH_TRIANGLE_THRESHOLD, TREATED_PLAIN_RAYS } from "@/components/workplane/viewportShapeObjects";

type TreeGeometry = THREE.BufferGeometry & { boundsTree?: unknown };

function hits(mesh: THREE.Mesh) {
  const found: number[] = [];
  for (let index = 0; index < 40; index += 1) {
    const raycaster = new THREE.Raycaster(new THREE.Vector3(Math.sin(index) * 12, Math.cos(index * 1.3) * 12, 100), new THREE.Vector3(0, 0, -1));
    const first = raycaster.intersectObject(mesh)[0];
    found.push(first ? Math.round(first.distance * 1e6) / 1e6 : -1);
  }
  return found;
}

describe("picking a body with edge treatments", () => {
  it("builds the tree of a large mesh at the first ray and hits the same points", () => {
    const geometry: TreeGeometry = new THREE.SphereGeometry(20, 160, 80).toNonIndexed();
    expect(geometry.getAttribute("position").count / 3).toBeGreaterThanOrEqual(TREATED_BVH_TRIANGLE_THRESHOLD);
    const material = new THREE.MeshBasicMaterial();
    const expected = hits(new THREE.Mesh(geometry, material));
    const mesh = new THREE.Mesh(geometry, material);
    enableLazyMeshPicking(mesh, geometry);
    expect(geometry.boundsTree).toBeUndefined();
    expect(hits(mesh)).toEqual(expected);
    expect(geometry.boundsTree).toBeDefined();
  });

  it("leaves a small mesh to the plain ray test", () => {
    const geometry: TreeGeometry = new THREE.SphereGeometry(20, 16, 12).toNonIndexed();
    expect(geometry.getAttribute("position").count / 3).toBeLessThan(BVH_PICKING_TRIANGLE_THRESHOLD);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    const plain = mesh.raycast;
    enableLazyMeshPicking(mesh, geometry);
    expect(mesh.raycast).toBe(plain);
    hits(mesh);
    expect(geometry.boundsTree).toBeUndefined();
  });

  // Package 125: bodies between the two sizes never got a tree. Building one costs about five plain rays.
  it("gives a mesh in between a tree once a sixth ray meets it, and hits the same triangles as before", () => {
    const geometry: TreeGeometry = new THREE.TorusKnotGeometry(12, 4, 120, 20).toNonIndexed();
    const triangles = geometry.getAttribute("position").count / 3;
    expect(triangles).toBeGreaterThan(BVH_PICKING_TRIANGLE_THRESHOLD);
    expect(triangles).toBeLessThan(TREATED_BVH_TRIANGLE_THRESHOLD);
    // Two colours, as a painted body has them: a tree of its own for each group.
    geometry.addGroup(0, 3000, 0);
    geometry.addGroup(3000, triangles * 3 - 3000, 1);
    const materials = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];
    const plain = new THREE.Mesh(geometry, materials);
    const mesh = new THREE.Mesh(geometry, materials);
    enableLazyMeshPicking(mesh, geometry);
    const cast = (on: THREE.Mesh, x: number, y: number, firstHitOnly = false) => {
      const raycaster = new THREE.Raycaster(new THREE.Vector3(x, y, 100), new THREE.Vector3(0.01, 0.02, -1).normalize());
      (raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = firstHitOnly;
      return raycaster.intersectObject(on).map((hit) => [hit.faceIndex, hit.face?.materialIndex, hit.distance]);
    };
    // Rays that pass it by, however many, are no reason for a tree.
    for (let index = 0; index < 20; index += 1) cast(mesh, 200 + index, 0);
    expect(geometry.boundsTree).toBeUndefined();
    for (let index = 0; index < TREATED_PLAIN_RAYS; index += 1) expect(cast(mesh, index, 9)).toEqual(cast(plain, index, 9));
    expect(geometry.boundsTree).toBeUndefined();
    let met = 0;
    for (let index = 0; index < 400; index += 1) {
      const x = Math.sin(index * 7.1) * 16;
      const y = Math.cos(index * 3.3) * 16;
      const expected = cast(plain, x, y);
      expect(cast(mesh, x, y)).toEqual(expected);
      expect(cast(mesh, x, y, true)).toEqual(expected.slice(0, 1));
      met += expected.length;
    }
    expect(met).toBeGreaterThan(300);
    expect(geometry.boundsTree).toBeDefined();
    // The triangles stay in the order faces are counted by.
    expect(geometry.index).toBeNull();
  });
});
