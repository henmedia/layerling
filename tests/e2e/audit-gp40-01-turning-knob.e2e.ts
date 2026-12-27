import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { createTurningKnobGeometry, turningKnobPlan, type TurningKnobFields } from "@/lib/turningKnob";
import { turningKnobSolid } from "@/lib/turningKnobSolid";

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
}, 120_000);

function meshVolume(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cross = new THREE.Vector3();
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

describe("audit gp40-01: turningKnob exact CAD solid regressions", () => {
  it("builds valid exact solids matching mesh volume for deep chamfered flutes (>180 deg tooth sweep)", () => {
    const cases: TurningKnobFields[] = [
      {
        turningKnobGrip: "fluted",
        turningKnobDiameter: 300,
        turningKnobFlutes: 14,
        turningKnobFluteDepth: 34,
        turningKnobCollarHeight: 20,
        turningKnobChamfer: 40,
        height: 110,
        turningKnobCenter: "shaft",
        centerHoleSize: 100,
        boreForm: "doubleD",
        boreFlat: 86,
        turningKnobHoleDepth: 108,
      },
      {
        turningKnobGrip: "fluted",
        turningKnobDiameter: 97.8,
        turningKnobFlutes: 12,
        turningKnobFluteDepth: 35,
        turningKnobCollarHeight: 0.1,
        turningKnobChamfer: 33,
        height: 138,
        turningKnobCenter: "insert",
        turningKnobInsertSize: "1/4-20",
      },
    ];
    for (const fields of cases) {
      const plan = turningKnobPlan(fields);
      const solid = turningKnobSolid(cad, fields);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);
      const drawn = createTurningKnobGeometry(fields);
      const exactVol = cad.getVolume(solid);
      const drawVol = meshVolume(drawn);
      expect(Math.abs(exactVol / drawVol - 1)).toBeLessThan(0.005);
      const box = cad.getBoundingBox(solid);
      expect(box.xmax - box.xmin).toBeCloseTo(plan.width, 1);
      expect(box.zmax - box.zmin).toBeCloseTo(plan.depth, 1);
      expect(box.ymax).toBeCloseTo(plan.totalHeight, 2);
      drawn.dispose();
      cad.release(solid);
    }
  }, 120_000);
});
