import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { pipeFittingPlan, type PipeFittingFields, type PipeFittingProfilePoint } from "@/lib/pipeFittingPlan";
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

/** Exact analytical volume of a solid of revolution defined by piecewise-linear (s, r). */
function revolvedProfileVolume(profile: PipeFittingProfilePoint[]): number {
  let vol = 0;
  for (let i = 0; i + 1 < profile.length; i += 1) {
    const h = profile[i + 1].s - profile[i].s;
    const r0 = profile[i].r;
    const r1 = profile[i + 1].r;
    vol += (Math.PI * h * (r0 * r0 + r0 * r1 + r1 * r1)) / 3;
  }
  return vol;
}

/** Exact analytical volume of an elbow: end A shell + torus bend shell + end B shell. */
function exactElbowVolume(fields: PipeFittingFields): number {
  const plan = pipeFittingPlan(fields);
  const vEndA = revolvedProfileVolume(plan.ends.a.outerProfile) - revolvedProfileVolume(plan.ends.a.innerProfile);
  const vEndB = revolvedProfileVolume(plan.ends.b.outerProfile) - revolvedProfileVolume(plan.ends.b.innerProfile);
  // Pappus's centroid theorem: torus sector volume = cross-section area * bendRadius * angleRad
  const vBend = Math.PI * (plan.bodyOuterRadius ** 2 - plan.bodyInnerRadius ** 2) * plan.bendRadius * plan.angleRad;
  return vEndA + vBend + vEndB;
}

function pointDistance(solid: number, x: number, y: number, z: number): number {
  const v = cad.makeVertex(x, y, z);
  try {
    return cad.distanceBetween(solid, v);
  } finally {
    cad.release(v);
  }
}

const KERNEL_CASES: Array<[string, PipeFittingFields]> = [
  ["elbow 90 default sockets", { pipeFittingType: "elbow" }],
  ["elbow 45 street reducer (100 spigot -> 50 socket)", {
    pipeFittingType: "elbow",
    pipeFittingAngle: 45,
    pipeFittingEndAConnection: "spigot",
    pipeFittingEndADiameter: 100,
    pipeFittingEndALength: 30,
    pipeFittingEndBConnection: "socket",
    pipeFittingEndBDiameter: 50,
    pipeFittingEndBLength: 25,
    pipeFittingWall: 2.4,
  }],
  ["elbow 15 smallest angle + min bend radius + thin wall", {
    pipeFittingType: "elbow",
    pipeFittingAngle: 15,
    pipeFittingBendRadius: 1,
    pipeFittingWall: 0.8,
    pipeFittingEndADiameter: 40,
    pipeFittingEndBDiameter: 40,
  }],
  ["elbow 90 thick wall 12 mm", {
    pipeFittingType: "elbow",
    pipeFittingAngle: 90,
    pipeFittingWall: 12,
    pipeFittingEndADiameter: 80,
    pipeFittingEndBDiameter: 60,
  }],
  ["tee equal sockets", { pipeFittingType: "tee" }],
  ["tee 3 different sizes mixed socket/spigot", {
    pipeFittingType: "tee",
    pipeFittingEndAConnection: "socket",
    pipeFittingEndADiameter: 100,
    pipeFittingEndBConnection: "spigot",
    pipeFittingEndBDiameter: 60,
    pipeFittingEndCConnection: "socket",
    pipeFittingEndCDiameter: 40,
  }],
  ["wye 45 equal sockets", { pipeFittingType: "wye", pipeFittingAngle: 45 }],
  ["wye 30 smallest angle + branch larger than run", {
    pipeFittingType: "wye",
    pipeFittingAngle: 30,
    pipeFittingEndADiameter: 40,
    pipeFittingEndBDiameter: 50,
    pipeFittingEndCDiameter: 80,
  }],
  ["wye 60 largest angle + 3 sizes mixed spigots/sockets", {
    pipeFittingType: "wye",
    pipeFittingAngle: 60,
    pipeFittingEndAConnection: "spigot",
    pipeFittingEndADiameter: 80,
    pipeFittingEndBConnection: "socket",
    pipeFittingEndBDiameter: 50,
    pipeFittingEndCConnection: "spigot",
    pipeFittingEndCDiameter: 40,
  }],
  ["wye 45 extreme thin wall 0.8 mm", {
    pipeFittingType: "wye",
    pipeFittingAngle: 45,
    pipeFittingWall: 0.8,
    pipeFittingEndADiameter: 50,
    pipeFittingEndBDiameter: 50,
    pipeFittingEndCDiameter: 50,
  }],
];

describe("pipeFitting exact OCCT solid (Discussion #3212)", () => {
  for (const [name, fields] of KERNEL_CASES) {
    it(`${name}: 1 valid solid, analytic faces, volume, box, open passage, wall thickness`, () => {
      const plan = pipeFittingPlan(fields);
      const solid = pipeFittingSolid(cad, fields);
      try {
        expect(cad.isValid(solid)).toBe(true);
        const solids = cad.getSubShapes(solid, "solid");
        expect(solids.length).toBe(1);
        solids.forEach((s) => cad.release(s));

        // 1. Face types strictly analytic (cylinders, cones, torus, planes only)
        const allowed = plan.type === "elbow"
          ? ["plane", "cylinder", "cone", "torus"]
          : ["plane", "cylinder", "cone"];
        const faces = cad.getSubShapes(solid, "face");
        expect(faces.length).toBeGreaterThan(4);
        const types = new Set<string>();
        for (const face of faces) {
          const surface = cad.surfaceType(face);
          expect(allowed).toContain(surface);
          types.add(surface);
          cad.release(face);
        }
        expect(types.has("plane")).toBe(true);
        expect(types.has("cylinder")).toBe(true);
        if (plan.type === "elbow") expect(types.has("torus")).toBe(true);

        // 2. Volume matches display mesh at high detail within 1%, and exact formula for elbow
        const solidVol = cad.getVolume(solid);
        expect(solidVol).toBeGreaterThan(0);
        const mesh = createPipeFittingGeometry(fields, 128);
        const mVol = meshVolume(mesh);
        mesh.dispose();
        expect(Math.abs(solidVol - mVol) / solidVol).toBeLessThan(0.01);

        if (plan.type === "elbow") {
          const exactVol = exactElbowVolume(fields);
          expect(Math.abs(solidVol - exactVol) / exactVol).toBeLessThan(1e-4);
        }

        // 3. Bounding box matches plan
        const bbox = cad.getBoundingBox(solid);
        expect(bbox.ymin).toBeCloseTo(0, 2);
        expect(bbox.xmax - bbox.xmin).toBeCloseTo(plan.width, 1);
        expect(bbox.ymax - bbox.ymin).toBeCloseTo(plan.height, 1);
        expect(bbox.zmax - bbox.zmin).toBeCloseTo(plan.depth, 1);

        // 4. Passage is open from end to end (points along centre lines lie strictly outside the solid)
        // End A centre line at rim and mid-length
        expect(pointDistance(solid, plan.xOffset, 0, 0)).toBeGreaterThan(plan.ends.a.passageRadius * 0.9);
        expect(pointDistance(solid, plan.xOffset, plan.ends.a.length * 0.5, 0)).toBeGreaterThan(plan.ends.a.passageRadius * 0.9);

        if (plan.type === "elbow") {
          // Mid-bend centre point
          const midT = plan.angleRad / 2;
          const mx = plan.xOffset + plan.bendRadius * (1 - Math.cos(midT));
          const my = plan.ends.a.totalEndLength + plan.bendRadius * Math.sin(midT);
          expect(pointDistance(solid, mx, my, 0)).toBeGreaterThan(plan.bodyInnerRadius * 0.9);
          // End B rim centre point
          const sinA = Math.sin(plan.angleRad);
          const cosA = Math.cos(plan.angleRad);
          const bx = plan.xOffset + plan.bendRadius * (1 - cosA) + plan.ends.b.totalEndLength * sinA;
          const by = plan.ends.a.totalEndLength + plan.bendRadius * sinA + plan.ends.b.totalEndLength * cosA;
          expect(pointDistance(solid, bx, by, 0)).toBeGreaterThan(plan.ends.b.passageRadius * 0.9);
        } else {
          // Junction centre, end B rim, end C rim
          expect(pointDistance(solid, plan.xOffset, plan.junctionY, 0)).toBeGreaterThan(plan.bodyInnerRadius * 0.9);
          expect(pointDistance(solid, plan.xOffset, plan.runHeight, 0)).toBeGreaterThan(plan.ends.b.passageRadius * 0.9);
          const sinA = Math.sin(plan.angleRad);
          const cosA = Math.cos(plan.angleRad);
          const cx = plan.xOffset + plan.branchTotalLength * sinA;
          const cy = plan.junctionY + plan.branchTotalLength * cosA;
          expect(pointDistance(solid, cx, cy, 0)).toBeGreaterThan(plan.ends.c.passageRadius * 0.9);
        }

        // 5. Wall thickness check on end A sleeve: midpoint of wall lies inside solid (dist = 0),
        //    0.1 mm outside outer rim and 0.1 mm inside inner rim lie outside solid (dist > 0.05).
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

  it("equal cylinders meeting in wye/tee succeed for every angle 30..90 in 5-degree steps", () => {
    for (let angle = 30; angle <= 90; angle += 5) {
      const fields: PipeFittingFields = angle === 90
        ? { pipeFittingType: "tee", pipeFittingEndADiameter: 50, pipeFittingEndBDiameter: 50, pipeFittingEndCDiameter: 50 }
        : angle <= 60
          ? { pipeFittingType: "wye", pipeFittingAngle: angle, pipeFittingEndADiameter: 50, pipeFittingEndBDiameter: 50, pipeFittingEndCDiameter: 50 }
          : { pipeFittingType: "elbow", pipeFittingAngle: angle, pipeFittingEndADiameter: 50, pipeFittingEndBDiameter: 50 };
      const solid = pipeFittingSolid(cad, fields);
      try {
        expect(cad.isValid(solid), `angle ${angle} invalid`).toBe(true);
        const solids = cad.getSubShapes(solid, "solid");
        expect(solids.length, `angle ${angle} solids=${solids.length}`).toBe(1);
        solids.forEach((s) => cad.release(s));
        expect(cad.getVolume(solid)).toBeGreaterThan(0);
      } finally {
        cad.release(solid);
      }
    }
  });

  it("stays one valid solid at crooked angles, where fusing the round pipes lost the body", () => {
    const cases: PipeFittingFields[] = [
      { pipeFittingType: "wye", pipeFittingAngle: 50.35, pipeFittingWall: 0.8, pipeFittingClearance: 0.24, pipeFittingEndADiameter: 365.1, pipeFittingEndALength: 18.53, pipeFittingEndBDiameter: 371.37, pipeFittingEndBLength: 59.41, pipeFittingEndCDiameter: 208.65 },
      { pipeFittingType: "wye", pipeFittingAngle: 30.41, pipeFittingWall: 2.59, pipeFittingClearance: 0.35, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 110.39, pipeFittingEndALength: 10.32, pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 98.24, pipeFittingEndBLength: 17.21, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 7.81 },
      { pipeFittingType: "elbow", pipeFittingAngle: 86.94, pipeFittingBendRadius: 393.21, pipeFittingWall: 1.71, pipeFittingClearance: 1.72, pipeFittingEndADiameter: 44.18, pipeFittingEndALength: 45.36, pipeFittingEndBDiameter: 44.18, pipeFittingEndBLength: 25.03 },
      ...Array.from({ length: 20 }, (_, i): PipeFittingFields => ({ pipeFittingType: "wye", pipeFittingAngle: 30.37 + i * 1.53, pipeFittingEndCDiameter: 20 + i * 3.7 })),
    ];
    for (const fields of cases) {
      const solid = pipeFittingSolid(cad, fields);
      const mesh = createPipeFittingGeometry(fields, 128);
      const volume = cad.getVolume(solid);
      expect(cad.isValid(solid), JSON.stringify(fields)).toBe(true);
      expect(Math.abs(volume - meshVolume(mesh)) / volume, JSON.stringify(fields)).toBeLessThan(0.01);
      mesh.dispose();
      cad.release(solid);
    }
  });

  it("supports edge fillet on a rim and STEP export", () => {
    const solid = pipeFittingSolid(cad, { pipeFittingType: "elbow" });
    try {
      const edges = cad.getSubShapes(solid, "edge");
      const bottomOuterRim = edges.find((edge) => {
        const b = cad.getBoundingBox(edge);
        return Math.abs(b.ymin) < 1e-2 && Math.abs(b.ymax) < 1e-2 && (b.xmax - b.xmin) > 54;
      });
      expect(bottomOuterRim).toBeDefined();
      const filleted = cad.fillet(solid, [bottomOuterRim!], 0.5);
      expect(cad.isValid(filleted)).toBe(true);
      expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
      cad.release(filleted);
      edges.forEach((e) => cad.release(e));

      const step = cad.exportStep(solid);
      expect(step.length).toBeGreaterThan(500);
    } finally {
      cad.release(solid);
    }
  });

  it("curved branch tee and wye (Discussion #3230): 60..90 deg every 5 deg, mixed sizes/sockets/spigots, extreme radii/walls, STEP", () => {
    const cases: Array<[string, PipeFittingFields]> = [
      ["curved tee default", { pipeFittingType: "tee", pipeFittingCurvedBranch: true }],
      ["curved tee 3 different sizes mixed socket/spigot (C > run)", {
        pipeFittingType: "tee",
        pipeFittingCurvedBranch: true,
        pipeFittingEndAConnection: "spigot",
        pipeFittingEndADiameter: 40,
        pipeFittingEndBConnection: "socket",
        pipeFittingEndBDiameter: 50,
        pipeFittingEndCConnection: "socket",
        pipeFittingEndCDiameter: 80,
      }],
      ["curved tee min bend radius + thin wall 0.8 mm", {
        pipeFittingType: "tee",
        pipeFittingCurvedBranch: true,
        pipeFittingBendRadius: 1,
        pipeFittingWall: 0.8,
        pipeFittingEndADiameter: 50,
        pipeFittingEndBDiameter: 50,
        pipeFittingEndCDiameter: 50,
      }],
      ["curved tee max bend radius + thick wall 12 mm", {
        pipeFittingType: "tee",
        pipeFittingCurvedBranch: true,
        pipeFittingBendRadius: 999,
        pipeFittingWall: 12,
        pipeFittingEndADiameter: 80,
        pipeFittingEndBDiameter: 60,
        pipeFittingEndCDiameter: 70,
      }],
      ...([60, 65, 70, 75, 80, 85, 90] as const).map((angle): [string, PipeFittingFields] => [
        `curved wye ${angle} deg equal sockets`,
        { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: angle },
      ]),
      ["curved wye 60 deg min bend radius + small 16 mm spigots", {
        pipeFittingType: "wye",
        pipeFittingCurvedBranch: true,
        pipeFittingAngle: 60,
        pipeFittingBendRadius: 1,
        pipeFittingWall: 1.2,
        pipeFittingEndAConnection: "spigot",
        pipeFittingEndADiameter: 16,
        pipeFittingEndBConnection: "spigot",
        pipeFittingEndBDiameter: 16,
        pipeFittingEndCConnection: "spigot",
        pipeFittingEndCDiameter: 16,
      }],
      ["curved wye 75 deg 3 sizes (C > run) + max bend radius", {
        pipeFittingType: "wye",
        pipeFittingCurvedBranch: true,
        pipeFittingAngle: 75,
        pipeFittingBendRadius: 999,
        pipeFittingEndAConnection: "socket",
        pipeFittingEndADiameter: 40,
        pipeFittingEndBConnection: "spigot",
        pipeFittingEndBDiameter: 50,
        pipeFittingEndCConnection: "socket",
        pipeFittingEndCDiameter: 90,
      }],
      ["curved wye 90 deg thick wall 12 mm", {
        pipeFittingType: "wye",
        pipeFittingCurvedBranch: true,
        pipeFittingAngle: 90,
        pipeFittingWall: 12,
        pipeFittingEndADiameter: 80,
        pipeFittingEndBDiameter: 80,
        pipeFittingEndCDiameter: 80,
      }],
    ];

    const allowed = ["plane", "cylinder", "cone", "torus"];
    for (const [name, fields] of cases) {
      const plan = pipeFittingPlan(fields);
      const solid = pipeFittingSolid(cad, fields);
      try {
        expect(cad.isValid(solid), `${name}: invalid`).toBe(true);
        const solids = cad.getSubShapes(solid, "solid");
        expect(solids.length, `${name}: solids=${solids.length}`).toBe(1);
        solids.forEach((s) => cad.release(s));

        // Analytic faces only, with torus present
        const faces = cad.getSubShapes(solid, "face");
        const types = new Set<string>();
        for (const face of faces) {
          const surface = cad.surfaceType(face);
          expect(allowed, `${name}: unexpected face ${surface}`).toContain(surface);
          types.add(surface);
          cad.release(face);
        }
        expect(types.has("plane"), `${name}: missing plane`).toBe(true);
        expect(types.has("cylinder"), `${name}: missing cylinder`).toBe(true);
        expect(types.has("torus"), `${name}: missing torus`).toBe(true);

        // Volume within 1% of display mesh
        const solidVol = cad.getVolume(solid);
        expect(solidVol).toBeGreaterThan(0);
        const mesh = createPipeFittingGeometry(fields, 128);
        const mVol = meshVolume(mesh);
        mesh.dispose();
        expect(Math.abs(solidVol - mVol) / solidVol, `${name}: vol mismatch`).toBeLessThan(0.01);

        // Bounding box matches plan
        const bbox = cad.getBoundingBox(solid);
        expect(bbox.ymin, `${name}: ymin`).toBeCloseTo(0, 2);
        expect(bbox.xmax - bbox.xmin, `${name}: width`).toBeCloseTo(plan.width, 1);
        expect(bbox.ymax - bbox.ymin, `${name}: height`).toBeCloseTo(plan.height, 1);
        expect(bbox.zmax - bbox.zmin, `${name}: depth`).toBeCloseTo(plan.depth, 1);

        // Open passage along run, mid-bend centre line, and End C rim
        expect(pointDistance(solid, plan.xOffset, plan.junctionY, 0), `${name}: junction`).toBeGreaterThan(plan.bodyInnerRadius * 0.9);
        expect(pointDistance(solid, plan.xOffset, plan.runHeight, 0), `${name}: end B`).toBeGreaterThan(plan.ends.b.passageRadius * 0.9);
        const midT = (plan.junctionAngleRad + plan.angleRad) / 2;
        const midX = plan.xOffset + plan.bendCenter[0] - plan.bendRadius * Math.cos(midT);
        const midY = plan.bendCenter[1] + plan.bendRadius * Math.sin(midT);
        expect(pointDistance(solid, midX, midY, 0), `${name}: mid-bend`).toBeGreaterThan(plan.bodyInnerRadius * 0.9);

        const sinOut = Math.sin(plan.angleRad);
        const cosOut = Math.cos(plan.angleRad);
        const reachC = plan.branchOutStraight + plan.ends.c.totalEndLength;
        const cRimX = plan.xOffset + plan.bendEnd[0] + reachC * sinOut;
        const cRimY = plan.bendEnd[1] + reachC * cosOut;
        expect(pointDistance(solid, cRimX, cRimY, 0), `${name}: end C`).toBeGreaterThan(plan.ends.c.passageRadius * 0.9);

        // Wall thickness at mid-bend (outer & inner flanks on Z = 0)
        const rMid = (plan.bodyInnerRadius + plan.bodyOuterRadius) / 2;
        const radX = Math.cos(midT);
        const radY = -Math.sin(midT);
        expect(pointDistance(solid, midX + rMid * radX, midY + rMid * radY, 0), `${name}: bend wall mid`).toBeLessThan(1e-4);
        expect(pointDistance(solid, midX + (plan.bodyOuterRadius + 0.1) * radX, midY + (plan.bodyOuterRadius + 0.1) * radY, 0), `${name}: bend outside`).toBeGreaterThan(0.05);
        expect(pointDistance(solid, midX + (plan.bodyInnerRadius - 0.1) * radX, midY + (plan.bodyInnerRadius - 0.1) * radY, 0), `${name}: bend inside`).toBeGreaterThan(0.05);
      } finally {
        cad.release(solid);
      }
    }

    // STEP export on curved wye
    const wye = pipeFittingSolid(cad, { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 90 });
    try {
      const step = cad.exportStep(wye);
      expect(step.length).toBeGreaterThan(500);
    } finally {
      cad.release(wye);
    }
  });
});
