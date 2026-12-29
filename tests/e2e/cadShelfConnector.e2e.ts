import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { createShelfConnectorGeometry, shelfConnectorPlan, type ShelfConnectorFields } from "@/lib/shelfConnector";
import { shelfConnectorSolid } from "@/lib/shelfConnectorSolid";

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
}, 120_000);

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

const KERNEL_CASES: Array<[string, ShelfConnectorFields, { expectCylinders?: boolean; expectCones?: boolean }]> = [
  ["corner defaults (rounded brace + base screws)", { shelfConnectorType: "corner" }, { expectCylinders: true, expectCones: true }],
  ["corner straight brace + side screws only", { shelfConnectorType: "corner", shelfConnectorBrace: "straight", shelfConnectorBraceSize: 10, shelfConnectorBaseScrews: false, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["corner no brace + no screws", { shelfConnectorType: "corner", shelfConnectorBrace: "none", shelfConnectorBaseScrews: false, shelfConnectorSideScrews: false }, {}],
  ["corner rounded brace = arm length + straight holes", { shelfConnectorType: "corner", shelfConnectorArmLength: 20, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 20, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: false, shelfConnectorScrewHole: 4, shelfConnectorScrewHead: 4 }, { expectCylinders: true }],
  ["T equal + both screws", { shelfConnectorType: "t", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["T unequal centered + both screws", { shelfConnectorType: "t", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 24, shelfConnectorBoardRight: 12, shelfConnectorBoardFront: 18, shelfConnectorAlign: "centered", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["T unequal flush + both screws", { shelfConnectorType: "t", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 24, shelfConnectorBoardRight: 12, shelfConnectorBoardFront: 18, shelfConnectorAlign: "flush", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["cross equal + rounded brace + both screws", { shelfConnectorType: "cross", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["cross 4 unequal centered + straight brace", { shelfConnectorType: "cross", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 30, shelfConnectorBoardRight: 12, shelfConnectorBoardFront: 24, shelfConnectorBoardBack: 14, shelfConnectorAlign: "centered", shelfConnectorBrace: "straight", shelfConnectorBraceSize: 8, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["cross 4 unequal flush extreme (60/3/60/3, w=12, L=8)", { shelfConnectorType: "cross", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 60, shelfConnectorBoardRight: 3, shelfConnectorBoardFront: 60, shelfConnectorBoardBack: 3, shelfConnectorAlign: "flush", shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true }],
  ["straight equal + both screws", { shelfConnectorType: "straight", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["straight unequal centered + both screws", { shelfConnectorType: "straight", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 24, shelfConnectorBoardRight: 12, shelfConnectorAlign: "centered", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["straight unequal flush + both screws", { shelfConnectorType: "straight", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 24, shelfConnectorBoardRight: 12, shelfConnectorAlign: "flush", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["thin base & wall countersink land clamped (1.2 mm)", { shelfConnectorType: "corner", shelfConnectorBase: 1.2, shelfConnectorWall: 1.2, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true, shelfConnectorScrewHole: 3.5, shelfConnectorScrewHead: 7 }, { expectCylinders: true, expectCones: true }],
];

describe("shelfConnector exact CAD solid (Discussion #3181)", () => {
  for (const [name, fields, expected] of KERNEL_CASES) {
    it(`${name}: valid, 1 solid, analytic faces, matches mesh volume and box`, () => {
      const plan = shelfConnectorPlan(fields);
      const solid = shelfConnectorSolid(cad, fields);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);

      const faces = cad.getSubShapes(solid, "face");
      expect(faces.length).toBeGreaterThan(5);
      const types = new Set<string>();
      for (const face of faces) {
        const surface = cad.surfaceType(face);
        expect(["plane", "cylinder", "cone"]).toContain(surface);
        types.add(surface);
        cad.release(face);
      }
      expect(types.has("plane")).toBe(true);
      if (expected.expectCylinders) expect(types.has("cylinder")).toBe(true);
      if (expected.expectCones) expect(types.has("cone")).toBe(true);

      const drawn = createShelfConnectorGeometry(fields);
      const exactVol = cad.getVolume(solid);
      const drawVol = meshVolume(drawn);
      expect(Math.abs(exactVol / drawVol - 1)).toBeLessThan(0.004);

      const box = cad.getBoundingBox(solid);
      expect(box.xmax - box.xmin).toBeCloseTo(plan.width, 2);
      expect(box.zmax - box.zmin).toBeCloseTo(plan.depth, 2);
      expect(box.ymin).toBeCloseTo(0, 2);
      expect(box.ymax).toBeCloseTo(plan.totalHeight, 2);

      drawn.dispose();
      cad.release(solid);
    }, 120_000);
  }

  it("supports edge fillet, STEP export, and rotated copy", () => {
    const solid = shelfConnectorSolid(cad, { shelfConnectorType: "corner", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true });

    // Fillet an outer top rim edge
    const edges = cad.getSubShapes(solid, "edge");
    const topEdge = edges.find((edge) => {
      const b = cad.getBoundingBox(edge);
      return Math.abs(b.ymin - 28) < 1e-2 && Math.abs(b.ymax - 28) < 1e-2 && (b.xmax - b.xmin) > 20;
    });
    expect(topEdge).toBeDefined();
    const filleted = cad.fillet(solid, [topEdge!], 0.8);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
    cad.release(filleted);
    edges.forEach((e) => cad.release(e));

    const step = cad.exportStep(solid);
    expect(step).toContain("ISO-10303-21;");
    expect(step.length).toBeGreaterThan(2000);

    const rotated = cad.rotate(solid, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI / 2);
    expect(cad.isValid(rotated)).toBe(true);
    expect(cad.getVolume(rotated)).toBeCloseTo(cad.getVolume(solid), 1);
    cad.release(rotated);
    cad.release(solid);
  }, 120_000);

  it("matches exact vs mesh volume within 0.4% across 20 seeded random connectors", () => {
    let a = 318199 >>> 0;
    const rand = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const types = ["corner", "t", "cross", "straight"] as const;
    const braces = ["none", "straight", "rounded"] as const;
    const aligns = ["centered", "flush"] as const;

    for (let i = 0; i < 20; i += 1) {
      const type = types[i % types.length];
      const perArm = rand() < 0.5;
      const hole = 2 + rand() * 5;
      const armLength = 10 + rand() * 50;
      const fields: ShelfConnectorFields = {
        shelfConnectorType: type,
        shelfConnectorBoardThickness: 6 + rand() * 30,
        shelfConnectorPerArm: perArm,
        ...(perArm ? {
          shelfConnectorBoardRight: 6 + rand() * 30,
          shelfConnectorBoardLeft: 6 + rand() * 30,
          shelfConnectorBoardFront: 6 + rand() * 30,
          shelfConnectorBoardBack: 6 + rand() * 30,
        } : {}),
        shelfConnectorAlign: aligns[Math.floor(rand() * aligns.length)],
        shelfConnectorClearance: rand() * 1.5,
        shelfConnectorArmLength: armLength,
        shelfConnectorGripDepth: 8 + rand() * 40,
        shelfConnectorWall: 1.5 + rand() * 6,
        shelfConnectorBase: 1.5 + rand() * 6,
        shelfConnectorBrace: braces[Math.floor(rand() * braces.length)],
        shelfConnectorBraceSize: 2 + rand() * Math.min(20, armLength - 2),
        shelfConnectorBaseScrews: rand() < 0.7,
        shelfConnectorSideScrews: rand() < 0.7,
        shelfConnectorScrewHole: hole,
        shelfConnectorScrewHead: rand() < 0.3 ? hole : hole + rand() * (14 - hole),
      };
      const solid = shelfConnectorSolid(cad, fields);
      expect(cad.isValid(solid), `random ${i}`).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length, `random ${i}`).toBe(1);
      const drawn = createShelfConnectorGeometry(fields);
      const exactVol = cad.getVolume(solid);
      const drawVol = meshVolume(drawn);
      expect(Math.abs(exactVol / drawVol - 1), `random ${i}`).toBeLessThan(0.004);
      drawn.dispose();
      cad.release(solid);
    }
  }, 180_000);
});
