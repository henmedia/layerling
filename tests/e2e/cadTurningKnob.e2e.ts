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
  ["star + shaft (keyway)", { turningKnobGrip: "star", turningKnobCenter: "shaft", centerHoleSize: 12, boreForm: "keyway", boreRotation: 30 }],
  ["fluted + shaft (spline)", { turningKnobGrip: "fluted", turningKnobFlutes: 18, turningKnobFluteDepth: 1, turningKnobCenter: "shaft", centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25 }],
  // Round 2 required cases
  ["pointer + M12 (defaults)", { turningKnobGrip: "pointer", turningKnobCenter: "hex", turningKnobHexSize: "M12" }],
  ["wing + M12 (defaults)", { turningKnobGrip: "wing", turningKnobCenter: "hex", turningKnobHexSize: "M12" }],
  ["star + M20 (defaults)", { turningKnobGrip: "star", turningKnobCenter: "hex", turningKnobHexSize: "M20" }],
  ["fluted D 60 / 12 / 1", { turningKnobGrip: "fluted", turningKnobDiameter: 60, turningKnobFlutes: 12, turningKnobFluteDepth: 1 }],
  ["no-collar M20 max chamfer", { turningKnobGrip: "star", turningKnobCollarHeight: 0, turningKnobCenter: "hex", turningKnobHexSize: "M20", turningKnobDiameter: 45.5, turningKnobChamfer: 5.48 }],
  ["star 3 lobes, wide shallow notches", { turningKnobGrip: "star", turningKnobDiameter: 31.2493, turningKnobLobes: 3, turningKnobNotchDepth: 7.95924, turningKnobTipRadius: 1.505866, turningKnobCollarHeight: 3.189, turningKnobChamfer: 0, turningKnobCenter: "round", centerHoleSize: 12, height: 19.464 }],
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
      expect(Math.abs(exactVol / drawVol - 1)).toBeLessThan(0.004);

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

  it("matches exact vs mesh volume within 0.4% across 20 seeded random knobs", () => {
    let a = 311609 >>> 0;
    const rand = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const grips = ["star", "wing", "pointer", "fluted"] as const;
    const centers = ["hex", "insert", "shaft", "round", "none"] as const;
    const hexSizes = ["M4", "M6", "M8", "M10", "M12", "M16", "M20"] as const;

    for (let i = 0; i < 20; i += 1) {
      const grip = grips[i % grips.length];
      const center = centers[i % centers.length];
      const fields: TurningKnobFields = {
        turningKnobGrip: grip,
        turningKnobCenter: center,
        turningKnobDiameter: 24 + rand() * 60,
        turningKnobLobes: 3 + Math.floor(rand() * 10),
        turningKnobNotchDepth: 1 + rand() * 10,
        turningKnobTipRadius: 1 + rand() * 8,
        turningKnobLength: 32 + rand() * 70,
        turningKnobHubDiameter: 14 + rand() * 30,
        turningKnobArmWidth: 5 + rand() * 14,
        turningKnobArmTipWidth: 3 + rand() * 10,
        turningKnobFlutes: 12 + Math.floor(rand() * 24),
        turningKnobFluteDepth: 0.4 + rand() * 2,
        turningKnobCollarHeight: rand() < 0.3 ? 0 : 1 + rand() * 6,
        turningKnobCollarDiameter: 10 + rand() * 35,
        turningKnobChamfer: rand() < 0.2 ? 0 : 0.3 + rand() * 2.5,
        height: 10 + rand() * 20,
        turningKnobHexSize: hexSizes[Math.floor(rand() * hexSizes.length)],
        turningKnobPocketSide: rand() < 0.5 ? "grip" : "collar",
        turningKnobInsertSize: "M4",
        centerHoleSize: 4 + rand() * 8,
        boreForm: i % 2 === 0 ? "d" : "round",
        turningKnobHoleDepth: rand() < 0.5 ? 0 : 5 + rand() * 8,
      };
      const solid = turningKnobSolid(cad, fields);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);
      const drawn = createTurningKnobGeometry(fields);
      const exactVol = cad.getVolume(solid);
      const drawVol = meshVolume(drawn);
      expect(Math.abs(exactVol / drawVol - 1)).toBeLessThan(0.004);
      drawn.dispose();
      cad.release(solid);
    }
  }, 180_000);
});
