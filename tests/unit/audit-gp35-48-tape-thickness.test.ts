import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { groupedShape } from "@/lib/editorBooleans";
import { wallThicknessAt } from "@/lib/tapeThickness";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function doubleSideBox(w: number, h: number, d: number, pos: [number, number, number], hole = false) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  );
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.userData.shapeSurface = true;
  mesh.userData.shapeHole = hole;
  return mesh;
}

function boxShape(id: string, patch: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: 10,
    depth: 10,
    size: 10,
    height: 10,
    locked: false,
    hidden: false,
    ...patch,
  } as WorkplaneShape);
}

describe("Audit gp35-48: wallThicknessAt keeps nearest crossing when a body has hole parts", () => {
  it("keeps 1 mm instead of 5 mm under a 0..3 plate with a 1..5 hole part", () => {
    const group = new THREE.Group();
    group.add(doubleSideBox(20, 3, 20, [0, 1.5, 0], false));
    group.add(doubleSideBox(6, 4, 6, [0, 3, 0], true));

    const under = wallThicknessAt(group, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0));
    expect(under?.thickness).toBeCloseTo(1, 4);
    expect(under?.exit.y).toBeCloseTo(1, 4);
  });

  it("keeps wall thickness toward a through-hole from the side instead of the full plate width", () => {
    const group = new THREE.Group();
    // Plate x in [0, 20], through-hole x in [6, 14]
    group.add(doubleSideBox(20, 10, 20, [10, 5, 0], false));
    group.add(doubleSideBox(8, 12, 8, [10, 5, 0], true));

    const side = wallThicknessAt(group, new THREE.Vector3(0, 5, 0), new THREE.Vector3(-1, 0, 0));
    expect(side?.thickness).toBeCloseTo(6, 4);
    expect(side?.exit.x).toBeCloseTo(6, 4);
  });

  it("marks shapeHole in createShapeObject and keeps 1 mm on a drawn bundle with a hole part", () => {
    const plate = boxShape("plate", { width: 20, depth: 20, height: 3, elevation: 0, x: 0, z: 0 });
    const hole = boxShape("cutter", { hole: true, width: 6, depth: 6, height: 4, elevation: 1, x: 0, z: 0 });
    const raw = groupedShape([plate, hole])!;
    const bundle = canonicalizeShape({ ...raw, id: "bundle-hole", name: "Bundle", groupOperation: "bundle" });

    const obj = createShapeObject(bundle, false, undefined, false);
    const surfaces: THREE.Mesh[] = [];
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.shapeSurface) surfaces.push(child);
    });
    expect(surfaces).toHaveLength(2);
    expect(surfaces.filter((m) => m.userData.shapeHole === true)).toHaveLength(1);
    expect(surfaces.filter((m) => m.userData.shapeHole === false)).toHaveLength(1);

    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const under = wallThicknessAt(obj, new THREE.Vector3(center.x, box.min.y, center.z), new THREE.Vector3(0, -1, 0), RENDER_LAYER_SHAPES);
    expect(under?.thickness).toBeCloseTo(1, 4);
  });

  it("still measures 3 mm through a solid letter beside an unrelated hole in the same group", () => {
    const group = new THREE.Group();
    group.add(doubleSideBox(30, 3, 20, [0, 1.5, 0], false));
    group.add(doubleSideBox(6, 2, 6, [-8, 2, 0], false));
    group.add(doubleSideBox(6, 4, 6, [8, 3, 0], true));

    const underLetter = wallThicknessAt(group, new THREE.Vector3(-8, 0, 0), new THREE.Vector3(0, -1, 0));
    expect(underLetter?.thickness).toBeCloseTo(3, 4);

    const underHole = wallThicknessAt(group, new THREE.Vector3(8, 0, 0), new THREE.Vector3(0, -1, 0));
    expect(underHole?.thickness).toBeCloseTo(1, 4);
  });
});
