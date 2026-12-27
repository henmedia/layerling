import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { createTurningKnobGeometry, turningKnobPlan, type TurningKnobFields } from "@/lib/turningKnob";
import { turningKnobSolid } from "@/lib/turningKnobSolid";

let cad: OcctKernel;
beforeAll(async () => { cad = await OcctKernel.init(); }, 120_000);

function meshVolume(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let sum = 0;
  const tris = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < tris; t += 1) {
    a.fromBufferAttribute(pos, idx ? idx.getX(t * 3) : t * 3);
    b.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    c.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    cross.crossVectors(b, c);
    sum += a.dot(cross);
  }
  return sum / 6;
}

const KERNEL_CASES: Array<[string, TurningKnobFields]> = [
  ["star + hex (grip side)", { turningKnobGrip: "star", turningKnobCenter: "hex", turningKnobHexSize: "M6" }],
  ["star + hex (collar side, M12)", { turningKnobGrip: "star", turningKnobCenter: "hex", turningKnobHexSize: "M12", turningKnobPocketSide: "collar" }],
  ["star 3 lobes + none", { turningKnobGrip: "star", turningKnobLobes: 3, turningKnobNotchDepth: 9, turningKnobTipRadius: 4, turningKnobCenter: "none" }],
  ["wing + insert (M4)", { turningKnobGrip: "wing", turningKnobCenter: "insert", turningKnobInsertSize: "M4" }],
  ["pointer + shaft (D-flat)", { turningKnobGrip: "pointer", turningKnobCenter: "shaft", centerHoleSize: 5, boreForm: "d", boreFlat: 4.5, boreClearance: 0.15 }],
  ["fluted + round (blind)", { turningKnobGrip: "fluted", turningKnobFlutes: 24, turningKnobFluteDepth: 1, turningKnobCenter: "round", centerHoleSize: 6, turningKnobHoleDepth: 8 }],
  ["fluted + shaft (spline)", { turningKnobGrip: "fluted", turningKnobFlutes: 18, turningKnobFluteDepth: 1, turningKnobCenter: "shaft", centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25 }],
];

describe("turningKnob exact CAD solid", () => {
  for (const [name, fields] of KERNEL_CASES) {
    it(`${name}: valid, 1 solid, analytic faces, matches mesh volume and box`, () => {
      const plan = turningKnobPlan(fields);
      const solid = turningKnobSolid(cad, fields);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);

      const faces = cad.getSubShapes(solid, "face");
      expect(faces.length).toBeGreaterThan(4);
      // Every face should be an analytic surface (plane, cylinder, or cone), never a faceted mesh or B-spline.
      for (const face of faces) {
        const type = cad.surfaceType(face);
        expect(["plane", "cylinder", "cone"]).toContain(type);
        cad.release(face);
      }

      const drawn = createTurningKnobGeometry(fields);
      const exactVol = cad.getVolume(solid);
      const drawVol = meshVolume(drawn);
      expect(exactVol / drawVol).toBeCloseTo(1, 2);

      const box = cad.getBoundingBox(solid);
      expect(box.xmax - box.xmin).toBeCloseTo(plan.width, 1);
      expect(box.zmax - box.zmin).toBeCloseTo(plan.depth, 1);
      expect(box.ymin).toBeCloseTo(0, 2);
      expect(box.ymax).toBeCloseTo(plan.totalHeight, 2);

      drawn.dispose();
      cad.release(solid);
    }, 120_000);
  }

  it("supports edge fillet, STEP export, and a rotated copy", () => {
    const fields: TurningKnobFields = {
      turningKnobGrip: "wing",
      turningKnobCenter: "hex",
      turningKnobHexSize: "M6",
      turningKnobChamfer: 0,
    };
    const solid = turningKnobSolid(cad, fields);

    // 1. Fillet one outer grip edge at y = 0
    const edges = cad.getSubShapes(solid, "edge");
    const bottomEdge = edges.find((edge) => {
      const b = cad.getBoundingBox(edge);
      return Math.abs(b.ymin) < 1e-3 && Math.abs(b.ymax) < 1e-3 && b.xmax > 15;
    });
    expect(bottomEdge).toBeDefined();
    const filleted = cad.fillet(solid, [bottomEdge!], 0.5);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
    cad.release(filleted);
    edges.forEach((e) => cad.release(e));

    // 2. STEP export
    const step = cad.exportStep(solid);
    expect(step).toContain("ISO-10303-21;");
    expect(step.length).toBeGreaterThan(2000);

    // 3. Rotated copy
    const rotated = cad.rotate(solid, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI / 2);
    expect(cad.isValid(rotated)).toBe(true);
    expect(cad.getVolume(rotated)).toBeCloseTo(cad.getVolume(solid), 1);
    cad.release(rotated);
    cad.release(solid);
  }, 120_000);
});
