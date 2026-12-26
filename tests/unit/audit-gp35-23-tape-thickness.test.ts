import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { wallThicknessAt } from "@/lib/tapeThickness";

function boxMesh(w: number, h: number, d: number, pos: [number, number, number], side: THREE.Side) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ side }));
  mesh.position.set(pos[0], pos[1], pos[2]);
  return mesh;
}

describe("Audit gp35-23: thickness under the pointer across overlapping parts", () => {
  for (const side of [THREE.DoubleSide, THREE.FrontSide]) {
    const label = side === THREE.DoubleSide ? "DoubleSide" : "FrontSide";

    it(`measures full 3 mm plate through a letter sunk 2 mm into it (${label})`, () => {
      // Plate: y in [0, 3], 20 x 20. Letter sunk 2 mm into top: y in [1, 3], 6 x 6.
      const bundle = new THREE.Group();
      bundle.add(boxMesh(20, 3, 20, [0, 1.5, 0], side));
      bundle.add(boxMesh(6, 2, 6, [0, 2, 0], side));

      // Pointer under the letter (y = 0, outward -y) -> 3 mm, not 1 mm.
      const fromBottom = wallThicknessAt(bundle, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0));
      expect(fromBottom?.thickness).toBeCloseTo(3, 4);

      // Pointer beside the letter (y = 0, x = 8) -> 3 mm.
      const beside = wallThicknessAt(bundle, new THREE.Vector3(8, 0, 0), new THREE.Vector3(0, -1, 0));
      expect(beside?.thickness).toBeCloseTo(3, 4);

      // Pointer on top of the flush letter (y = 3, outward +y) -> 3 mm, not 2 mm.
      const fromTop = wallThicknessAt(bundle, new THREE.Vector3(0, 3, 0), new THREE.Vector3(0, 1, 0));
      expect(fromTop?.thickness).toBeCloseTo(3, 4);
    });

    it(`measures 35 mm through two 20 mm boxes overlapping by 5 mm (${label})`, () => {
      // Box A: x in [0, 20]; Box B: x in [15, 35].
      const bundle = new THREE.Group();
      bundle.add(boxMesh(20, 10, 10, [10, 5, 0], side));
      bundle.add(boxMesh(20, 10, 10, [25, 5, 0], side));

      const through = wallThicknessAt(bundle, new THREE.Vector3(0, 5, 0), new THREE.Vector3(-1, 0, 0));
      expect(through?.thickness).toBeCloseTo(35, 4);
      expect(through?.exit.x).toBeCloseTo(35, 4);
    });

    it(`keeps 20 mm for two 20 mm boxes that only touch face to face (${label})`, () => {
      // Box A: x in [0, 20]; Box B: x in [20, 40].
      const bundle = new THREE.Group();
      bundle.add(boxMesh(20, 10, 10, [10, 5, 0], side));
      bundle.add(boxMesh(20, 10, 10, [30, 5, 0], side));

      const touch = wallThicknessAt(bundle, new THREE.Vector3(0, 5, 0), new THREE.Vector3(-1, 0, 0));
      expect(touch?.thickness).toBeCloseTo(20, 4);
    });

    it(`handles a ray through a shared diagonal triangle edge and a mirrored bundle (${label})`, () => {
      // BoxGeometry faces have a diagonal across the center (0, 5, 0) on the side faces; aim straight through the center.
      const bundle = new THREE.Group();
      bundle.add(boxMesh(20, 10, 10, [10, 5, 0], side));
      bundle.add(boxMesh(20, 10, 10, [25, 5, 0], side));
      bundle.scale.set(-1, 1, 1);

      const mirrored = wallThicknessAt(bundle, new THREE.Vector3(0, 5, 0), new THREE.Vector3(1, 0, 0));
      expect(mirrored?.thickness).toBeCloseTo(35, 4);
    });
  }

  it("falls back to nearest hit for an inverted closed mesh", () => {
    const geom = new THREE.BoxGeometry(20, 10, 10).toNonIndexed();
    const pos = geom.getAttribute("position");
    const flipped = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 3) {
      for (const [from, to] of [[0, 0], [1, 2], [2, 1]] as const) {
        flipped.set([pos.getX(i + from), pos.getY(i + from), pos.getZ(i + from)], (i + to) * 3);
      }
    }
    const inverted = new THREE.BufferGeometry();
    inverted.setAttribute("position", new THREE.BufferAttribute(flipped, 3));
    const group = new THREE.Group();
    group.add(new THREE.Mesh(inverted, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));

    const res = wallThicknessAt(group, new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, 1, 0));
    expect(res?.thickness).toBeCloseTo(10, 4);
  });
});
