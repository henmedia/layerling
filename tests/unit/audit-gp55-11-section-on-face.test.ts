import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { loopArea, sliceMeshContours, type SectionMesh } from "@/lib/sectionSvg";
import { sectionFrameFrom, sectionMeshInFrame } from "@/lib/sectionView";

/*
 * A cut exactly on a face of a turned body. Its corners lie on the plane only to rounding, and taken one by one half of
 * the face's triangles were cut: a triangle or a zigzag in place of the face's outline.
 */

/** A box of 20 x 30 x 40 mm, turned and moved, its corners stored as the 32-bit numbers of an exported mesh. */
function turnedBox(turn: THREE.Euler, at: THREE.Vector3): SectionMesh {
  const flat = new THREE.BoxGeometry(20, 30, 40).toNonIndexed()
    .applyMatrix4(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(turn), new THREE.Vector3(1, 1, 1)));
  const position = flat.getAttribute("position");
  const vertices: Array<[number, number, number]> = [];
  const faces: Array<[number, number, number]> = [];
  for (let index = 0; index < position.count; index += 1) vertices.push([position.getX(index), position.getY(index), position.getZ(index)]);
  for (let index = 0; index < position.count; index += 3) faces.push([index, index + 1, index + 2]);
  return { vertices, faces };
}

describe("a section exactly on a face", () => {
  it("gives the whole face on a workplane laid on it, whichever way the body is turned", () => {
    // BoxGeometry: two triangles a side, in the order +x, -x, +y, -y, +z, -z.
    const areas = [1200, 1200, 800, 800, 600, 600];
    for (let step = 0; step < 40; step += 1) {
      const mesh = turnedBox(new THREE.Euler(step * 0.37, step * 1.13, step * 2.21), new THREE.Vector3(step * 3.7, 41.3 - step, step * 2.9));
      areas.forEach((area, side) => {
        const [a, b, c] = mesh.faces[side * 2].map((index) => new THREE.Vector3(...mesh.vertices[index]));
        const normal = b.clone().sub(a).cross(c.clone().sub(a));
        const loops = sliceMeshContours(sectionMeshInFrame(mesh, sectionFrameFrom(a, normal, { x: 1, y: 0, z: 0 })), "y", 0);
        expect(loops.map((loop) => loop.closed), `turn ${step}, side ${side}`).toEqual([true]);
        expect(loops[0].points, `turn ${step}, side ${side}`).toHaveLength(4);
        expect(Math.abs(loopArea(loops[0].points)), `turn ${step}, side ${side}`).toBeCloseTo(area, 1);
      });
    }
  });

  it("keeps a corner just under the plane on its own edge", () => {
    // The edge from the corner at -0.000049 to the one at -0.000052 lies all but along the plane: cut where it starts, not metres away.
    const top = (x: number, z: number, y: number): [number, number, number] => [x, y, z];
    const mesh: SectionMesh = {
      vertices: [top(0, 0, -0.000049), top(10, 0, -0.000052), top(0, 10, -0.000049), top(3, 3, -10)],
      faces: [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]],
    };
    for (const loop of sliceMeshContours(mesh, "y", 0)) for (const { u, v } of loop.points) {
      expect(u).toBeGreaterThanOrEqual(-0.001);
      expect(u).toBeLessThanOrEqual(10.001);
      expect(v).toBeGreaterThanOrEqual(-0.001);
      expect(v).toBeLessThanOrEqual(10.001);
    }
  });

  it("cuts a very thin body, also far out, between its faces and not above them", () => {
    const sheet = (bottom: number, top: number): SectionMesh => {
      const position = new THREE.BoxGeometry(10, 1, 10).toNonIndexed().getAttribute("position");
      const vertices = Array.from({ length: position.count }, (_, index): [number, number, number] => [position.getX(index), position.getY(index) > 0 ? top : bottom, position.getZ(index)]);
      return { vertices, faces: Array.from({ length: position.count / 3 }, (_, index): [number, number, number] => [index * 3, index * 3 + 1, index * 3 + 2]) };
    };
    for (const [bottom, thick] of [[0, 0.0001], [0, 0.01], [100_000, 0.01], [-100_000, 0.01], [100_000, 0.2]]) {
      const mesh = sheet(bottom, bottom + thick);
      const loops = [-0.5, 0.05, 0.5, 0.99, 1.5].map((share) => sliceMeshContours(mesh, "y", bottom + thick * share).length);
      expect(loops, `${thick} mm at ${bottom}`).toEqual([0, 1, 1, 1, 0]);
    }
  });
});
