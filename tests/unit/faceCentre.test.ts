import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { planarFaceCentre } from "@/lib/faceCentre";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function topTriangle(geometry: THREE.BufferGeometry, height: number) {
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  const count = (index ? index.count : position.count) / 3;
  for (let tri = 0; tri < count; tri += 1) {
    const ys = [0, 1, 2].map((corner) => position.getY(index ? index.getX(tri * 3 + corner) : tri * 3 + corner));
    if (ys.every((y) => Math.abs(y - height) < 1e-6)) return tri;
  }
  return -1;
}

describe("planarFaceCentre (#823)", () => {
  it("finds the middle of the top of a box, whichever top triangle was hit", () => {
    const geometry = new THREE.BoxGeometry(40, 10, 20).translate(5, 5, -3);
    const tri = topTriangle(geometry, 10);
    const centre = planarFaceCentre(geometry.getAttribute("position").array, geometry.index!.array, tri);
    expect(centre?.centre[0]).toBeCloseTo(5);
    expect(centre?.centre[1]).toBeCloseTo(10);
    expect(centre?.centre[2]).toBeCloseTo(-3);
    expect(centre?.radius).toBeCloseTo(Math.hypot(20, 10));
  });

  it("finds the middle of a cylinder's top, also in a mesh without an index", () => {
    const geometry = new THREE.CylinderGeometry(15, 15, 30, 48).translate(-7, 15, 12).toNonIndexed();
    const tri = topTriangle(geometry, 30);
    const centre = planarFaceCentre(geometry.getAttribute("position").array, null, tri);
    expect(centre?.centre[0]).toBeCloseTo(-7);
    expect(centre?.centre[1]).toBeCloseTo(30);
    expect(centre?.centre[2]).toBeCloseTo(12);
  });

  it("keeps two separate faces in the same plane apart", () => {
    const left = new THREE.BoxGeometry(10, 10, 10).translate(-20, 5, 0).toNonIndexed();
    const right = new THREE.BoxGeometry(10, 10, 10).translate(20, 5, 0).toNonIndexed();
    const positions = new Float32Array([...left.getAttribute("position").array, ...right.getAttribute("position").array]);
    const leftCount = left.getAttribute("position").count / 3;
    const tri = leftCount + topTriangle(right, 10);
    const centre = planarFaceCentre(positions, null, tri);
    expect(centre?.centre[0]).toBeCloseTo(20);
  });

  // Issue #2173: a shape dropped on one of two triangles that meet at one corner lands in the middle of that triangle.
  it("finds the middle of a triangle, not of it and the one touching its corner", () => {
    const centre = planarFaceCentre([0, 0, 0, 0, 0, 10, 10, 0, 0, 0, 0, 0, 0, 0, -10, -10, 0, 0], null, 0);
    expect(centre?.centre[0]).toBeCloseTo(10 / 3);
    expect(centre?.centre[2]).toBeCloseTo(10 / 3);
  });

  it("finds the middle of a turned top cut by a bore from nearly every one of its triangles", async () => {
    // A 80 x 60 box turned on two axes and grouped with a bore through it: the cut leaves small triangles whose own
    // plane is a little off. The top's farthest corner lies half its diagonal, 50 mm, from its middle.
    const kernel = await manifoldModule();
    kernel.setup();
    rememberManifoldRuntime(kernel);
    const body = (kind: string, patch: Partial<WorkplaneShape>) => ({ ...makeShapeFromAsset({ ...toolbarShapeAssets.find((entry) => entry.kind === kind)!, name: kind }, { x: 0, z: 0, elevation: 0 }), id: `test-${kind}`, ...patch }) as WorkplaneShape;
    const turn = { rotation: 17, rotationX: 23 };
    const parts = [body("box", { width: 80, depth: 60, height: 10, elevation: 20, ...turn }), body("cylinder", { width: 3, depth: 3, height: 120, elevation: -20, hole: true, sides: 48, ...turn })];
    const positions = new Float32Array((await buildGroupedShapeFromSelection(parts, 400_000)).group!.importedMesh!.positions);
    const normalOf = (tri: number) => {
      const corner = (index: number) => new THREE.Vector3(positions[tri * 9 + index * 3], positions[tri * 9 + index * 3 + 1], positions[tri * 9 + index * 3 + 2]);
      return new THREE.Triangle(corner(0), corner(1), corner(2)).getNormal(new THREE.Vector3());
    };
    const triangles = Array.from({ length: positions.length / 9 }, (_, tri) => tri);
    // The top: the plane of its largest triangle, which faces mostly up.
    const areaOf = (tri: number) => new THREE.Triangle(...[0, 1, 2].map((index) => new THREE.Vector3(positions[tri * 9 + index * 3], positions[tri * 9 + index * 3 + 1], positions[tri * 9 + index * 3 + 2])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]).getArea();
    const largest = triangles.filter((tri) => normalOf(tri).y > 0.5).reduce((best, tri) => (areaOf(tri) > areaOf(best) ? tri : best));
    const up = normalOf(largest);
    const level = up.x * positions[largest * 9] + up.y * positions[largest * 9 + 1] + up.z * positions[largest * 9 + 2];
    const top = triangles.filter((tri) => normalOf(tri).dot(up) > 0.9999 && Math.abs(up.x * positions[tri * 9] + up.y * positions[tri * 9 + 1] + up.z * positions[tri * 9 + 2] - level) < 0.05);
    const whole = top.filter((tri) => Math.abs((planarFaceCentre(positions, null, tri)?.radius ?? 0) - 50) < 0.1);
    expect(top.length).toBeGreaterThan(100);
    expect(whole.length / top.length).toBeGreaterThan(0.9);
  });

  it("takes in the triangles on both sides of an edge that a corner splits, with how far they reach", () => {
    // The upper triangle's edge runs from x 0 to 10; under it two triangles meet it at x 5, and each other only there.
    const positions = [0, 0, 0, 5, 0, 10, 10, 0, 0, 0, 0, 0, 5, 0, 0, 2.5, 0, -5, 5, 0, 0, 10, 0, 0, 7.5, 0, -5];
    const centre = planarFaceCentre(positions, null, 1);
    expect(centre?.centre[0]).toBeCloseTo(5);
    expect(centre?.centre[2]).toBeCloseTo(5 / 3);
    expect(centre?.radius).toBeCloseTo(25 / 3);
    expect(centre?.farthest).toEqual([5, 0, 10]);
  });
});
