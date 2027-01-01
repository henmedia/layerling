import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { pipeFittingHasEndD, pipeFittingPlan, type PipeFittingFields } from "@/lib/pipeFittingPlan";
import { createPipeFittingGeometry } from "@/lib/pipeFittingMesh";
import { pipeFittingSolid } from "@/lib/pipeFittingSolid";

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
}, 120_000);

function meshVolume(geometry: THREE.BufferGeometry): number {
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

function pointDistance(solid: number, x: number, y: number, z: number): number {
  const v = cad.makeVertex(x, y, z);
  try {
    return cad.distanceBetween(solid, v);
  } finally {
    cad.release(v);
  }
}

const CASES: Array<[string, PipeFittingFields]> = [
  ["cross equal sockets", { pipeFittingType: "cross" }],
  ["cross 4 different sizes mixed socket/spigot", {
    pipeFittingType: "cross",
    pipeFittingEndAConnection: "socket", pipeFittingEndADiameter: 80, pipeFittingEndALength: 30,
    pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 50, pipeFittingEndBLength: 20,
    pipeFittingEndCConnection: "socket", pipeFittingEndCDiameter: 40, pipeFittingEndCLength: 35,
    pipeFittingEndDConnection: "spigot", pipeFittingEndDDiameter: 65, pipeFittingEndDLength: 18,
  }],
  ["cross extreme 400mm socket vs 5mm spigot thin wall", {
    pipeFittingType: "cross",
    pipeFittingWall: 0.8,
    pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 5, pipeFittingEndALength: 5,
    pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 5, pipeFittingEndBLength: 5,
    pipeFittingEndCConnection: "socket", pipeFittingEndCDiameter: 400, pipeFittingEndCLength: 25,
    pipeFittingEndDConnection: "spigot", pipeFittingEndDDiameter: 5, pipeFittingEndDLength: 5,
  }],
  ["doubleWye 30 deg", { pipeFittingType: "doubleWye", pipeFittingAngle: 30 }],
  ["doubleWye 42.55 deg", { pipeFittingType: "doubleWye", pipeFittingAngle: 42.55 }],
  ["doubleWye 50.35 deg thin wall", { pipeFittingType: "doubleWye", pipeFittingAngle: 50.35, pipeFittingWall: 0.8 }],
  ["doubleWye 59.9 deg", { pipeFittingType: "doubleWye", pipeFittingAngle: 59.9 }],
  ["doubleWye 45 unequal 4 ends (D largest)", {
    pipeFittingType: "doubleWye",
    pipeFittingAngle: 45,
    pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 50, pipeFittingEndALength: 25,
    pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 40, pipeFittingEndBLength: 20,
    pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 30, pipeFittingEndCLength: 15,
    pipeFittingEndDConnection: "socket", pipeFittingEndDDiameter: 90, pipeFittingEndDLength: 40,
  }],
  ["doubleElbow 90 default", { pipeFittingType: "doubleElbow", pipeFittingAngle: 90 }],
  ["doubleElbow 90 min bend radius", { pipeFittingType: "doubleElbow", pipeFittingAngle: 90, pipeFittingBendRadius: 1 }],
  ["doubleElbow 60 default", { pipeFittingType: "doubleElbow", pipeFittingAngle: 60 }],
  ["doubleElbow 60 min bend radius", { pipeFittingType: "doubleElbow", pipeFittingAngle: 60, pipeFittingBendRadius: 1 }],
  ["doubleElbow 77.3 unequal 3 ends", {
    pipeFittingType: "doubleElbow",
    pipeFittingAngle: 77.3,
    pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 80, pipeFittingEndALength: 30,
    pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 50, pipeFittingEndBLength: 45,
    pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 32, pipeFittingEndCLength: 16,
  }],
  ["doubleElbow 60 min radius 5mm thin wall", {
    pipeFittingType: "doubleElbow",
    pipeFittingAngle: 60,
    pipeFittingBendRadius: 1,
    pipeFittingWall: 0.8,
    pipeFittingEndADiameter: 5,
    pipeFittingEndBDiameter: 5,
    pipeFittingEndCDiameter: 5,
  }],
  ["doubleElbow 90 thick wall 12mm", {
    pipeFittingType: "doubleElbow",
    pipeFittingAngle: 90,
    pipeFittingWall: 12,
    pipeFittingEndADiameter: 80,
    pipeFittingEndBDiameter: 60,
    pipeFittingEndCDiameter: 70,
  }],
];

describe("pipeFitting cross, doubleWye, doubleElbow exact OCCT solids (#3333)", () => {
  for (const [name, fields] of CASES) {
    it(`${name}: 1 valid solid, volume vs fine mesh, exact box, open passage, wall thickness`, () => {
      const plan = pipeFittingPlan(fields);
      const solid = pipeFittingSolid(cad, fields);
      try {
        expect(cad.isValid(solid)).toBe(true);
        const solids = cad.getSubShapes(solid, "solid");
        expect(solids.length).toBe(1);
        solids.forEach((s) => cad.release(s));

        const solidVol = cad.getVolume(solid);
        expect(solidVol).toBeGreaterThan(0);
        const mesh = createPipeFittingGeometry(fields, 128);
        const mVol = meshVolume(mesh);
        mesh.dispose();
        expect(Math.abs(solidVol - mVol) / solidVol).toBeLessThan(0.01);

        const bbox = cad.getBoundingBox(solid);
        expect(bbox.ymin).toBeCloseTo(0, 2);
        expect(bbox.xmax - bbox.xmin).toBeCloseTo(plan.width, 1);
        expect(bbox.ymax - bbox.ymin).toBeCloseTo(plan.height, 1);
        expect(bbox.zmax - bbox.zmin).toBeCloseTo(plan.depth, 1);

        // Open passage at end A
        expect(pointDistance(solid, plan.xOffset, 0, 0)).toBeGreaterThan(plan.ends.a.passageRadius * 0.9);
        expect(pointDistance(solid, plan.xOffset, plan.ends.a.length * 0.5, 0)).toBeGreaterThan(plan.ends.a.passageRadius * 0.9);

        const sinA = Math.sin(plan.angleRad);
        const cosA = Math.cos(plan.angleRad);
        if (plan.type === "doubleElbow") {
          const yBend = plan.ends.a.totalEndLength;
          const bx = plan.xOffset + plan.bendRadius * (1 - cosA) + plan.ends.b.totalEndLength * sinA;
          const by = yBend + plan.bendRadius * sinA + plan.ends.b.totalEndLength * cosA;
          expect(pointDistance(solid, bx, by, 0)).toBeGreaterThan(plan.ends.b.passageRadius * 0.9);

          const cx = plan.xOffset - plan.bendRadius * (1 - cosA) - plan.ends.c.totalEndLength * sinA;
          const cy = yBend + plan.bendRadius * sinA + plan.ends.c.totalEndLength * cosA;
          expect(pointDistance(solid, cx, cy, 0)).toBeGreaterThan(plan.ends.c.passageRadius * 0.9);
        } else {
          expect(pointDistance(solid, plan.xOffset, plan.junctionY, 0)).toBeGreaterThan(plan.bodyInnerRadius * 0.9);
          expect(pointDistance(solid, plan.xOffset, plan.runHeight, 0)).toBeGreaterThan(plan.ends.b.passageRadius * 0.9);
          expect(pointDistance(solid, plan.xOffset + plan.branchTotalLength * sinA, plan.junctionY + plan.branchTotalLength * cosA, 0))
            .toBeGreaterThan(plan.ends.c.passageRadius * 0.9);
          if (pipeFittingHasEndD(plan.type)) {
            expect(pointDistance(solid, plan.xOffset - plan.branchDTotalLength * sinA, plan.junctionY + plan.branchDTotalLength * cosA, 0))
              .toBeGreaterThan(plan.ends.d.passageRadius * 0.9);
          }
        }

        // Wall thickness on end A sleeve
        const yProbe = plan.ends.a.length * 0.5;
        const rMid = (plan.ends.a.rimInnerRadius + plan.ends.a.rimOuterRadius) / 2;
        expect(pointDistance(solid, plan.xOffset + rMid, yProbe, 0)).toBeLessThan(1e-4);
        expect(pointDistance(solid, plan.xOffset + plan.ends.a.rimOuterRadius + 0.1, yProbe, 0)).toBeGreaterThan(0.05);
        expect(pointDistance(solid, plan.xOffset + plan.ends.a.rimInnerRadius - 0.1, yProbe, 0)).toBeGreaterThan(0.05);
      } finally {
        cad.release(solid);
      }
    });
  }

  it("exports valid STEP for cross, doubleWye, and doubleElbow", () => {
    for (const fields of [
      { pipeFittingType: "cross" as const },
      { pipeFittingType: "doubleWye" as const, pipeFittingAngle: 45 },
      { pipeFittingType: "doubleElbow" as const, pipeFittingAngle: 60, pipeFittingBendRadius: 1 },
    ]) {
      const solid = pipeFittingSolid(cad, fields);
      try {
        const step = cad.exportStep(solid);
        expect(step.length).toBeGreaterThan(500);
      } finally {
        cad.release(solid);
      }
    }
  });
});
