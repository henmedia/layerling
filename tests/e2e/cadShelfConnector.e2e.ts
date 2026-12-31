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
  ["3D corner defaults (standing on corner, rounded, no screws)", { shelfConnectorType: "corner3d" }, { expectCylinders: true }],
  ["3D corner standing + rounded + board screws", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["3D corner standing + straight far corners + board screws", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "straight", shelfConnectorBraceSize: 10, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["3D corner standing + square far corners + straight holes", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "none", shelfConnectorSideScrews: true, shelfConnectorScrewHole: 4, shelfConnectorScrewHead: 4 }, { expectCylinders: true }],
  ["3D corner standing + rounded brace = armLength", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorArmLength: 20, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 20, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["3D corner standing + 3 unequal boards + screws", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorPerArm: true, shelfConnectorBoardBottom: 24, shelfConnectorBoardSide: 12, shelfConnectorBoardBack: 18, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
  ["3D corner standing extreme w > L (60/3/12, w=12, L=8)", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorPerArm: true, shelfConnectorBoardBottom: 60, shelfConnectorBoardSide: 3, shelfConnectorBoardBack: 12, shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorSideScrews: true }, { expectCylinders: true }],
  ["3D corner standing clipped hexagon foot (board=3, w=12, L=8)", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBoardThickness: 3, shelfConnectorClearance: 0, shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8 }, { expectCylinders: true }],
  ["3D corner axis-parallel + 3 unequal boards + screws", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: false, shelfConnectorPerArm: true, shelfConnectorBoardBottom: 24, shelfConnectorBoardSide: 12, shelfConnectorBoardBack: 18, shelfConnectorBrace: "straight", shelfConnectorBraceSize: 10, shelfConnectorSideScrews: true }, { expectCylinders: true, expectCones: true }],
];

// The same with the heads inside the slots (Discussion #3263); a head narrowed by its channel may leave no cone.
KERNEL_CASES.push(...KERNEL_CASES
  .filter(([, fields]) => fields.shelfConnectorBaseScrews !== false || fields.shelfConnectorSideScrews)
  .map(([name, fields, expected]): (typeof KERNEL_CASES)[number] => [`${name} + countersink inside`, { ...fields, shelfConnectorCountersinkInside: true }, { expectCylinders: expected.expectCylinders }]));

describe("shelfConnector exact CAD solid (Discussion #3181)", () => {
  for (const [name, fields, expected] of KERNEL_CASES) {
    it(`${name}: valid, 1 solid, analytic faces, matches mesh volume and box`, () => {
      const plan = shelfConnectorPlan(fields);
      const solid = shelfConnectorSolid(cad, fields);
      expect(cad.isValid(solid)).toBe(true);
      const solids = cad.getSubShapes(solid, "solid");
      expect(solids.length).toBe(1);
      solids.forEach((s) => cad.release(s));
      const shells = cad.getSubShapes(solid, "shell");
      expect(shells.length).toBe(1);
      shells.forEach((s) => cad.release(s));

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

    // 3D corner STEP export & edge fillet
    const c3 = shelfConnectorSolid(cad, { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "rounded", shelfConnectorSideScrews: true });
    const c3Step = cad.exportStep(c3);
    expect(c3Step).toContain("ISO-10303-21;");
    expect(c3Step.length).toBeGreaterThan(2000);
    const c3Edges = cad.getSubShapes(c3, "edge");
    const footEdge = c3Edges.find((edge) => {
      const b = cad.getBoundingBox(edge);
      return Math.abs(b.ymin) < 1e-2 && Math.abs(b.ymax) < 1e-2 && Math.hypot(b.xmax - b.xmin, b.zmax - b.zmin) > 2;
    });
    expect(footEdge).toBeDefined();
    const c3Filleted = cad.fillet(c3, [footEdge!], 0.4);
    expect(cad.isValid(c3Filleted)).toBe(true);
    cad.release(c3Filleted);
    c3Edges.forEach((e) => cad.release(e));
    cad.release(c3);
  }, 120_000);

  it("3D corner: each real-thickness board slides out freely along both in-plane directions without intersecting the solid (unequal thicknesses)", () => {
    const configs: ShelfConnectorFields[] = [
      {
        shelfConnectorType: "corner3d",
        shelfConnectorStandOnCorner: true,
        shelfConnectorPerArm: true,
        shelfConnectorBoardBottom: 24,
        shelfConnectorBoardSide: 12,
        shelfConnectorBoardBack: 18,
        shelfConnectorClearance: 0.4,
        shelfConnectorArmLength: 30,
        shelfConnectorWall: 3,
        shelfConnectorBrace: "rounded",
        shelfConnectorBraceSize: 10,
        shelfConnectorSideScrews: true,
      },
      {
        shelfConnectorType: "corner3d",
        shelfConnectorStandOnCorner: false,
        shelfConnectorPerArm: true,
        shelfConnectorBoardBottom: 10,
        shelfConnectorBoardSide: 28,
        shelfConnectorBoardBack: 16,
        shelfConnectorClearance: 0.2,
        shelfConnectorArmLength: 25,
        shelfConnectorWall: 4,
        shelfConnectorBrace: "straight",
        shelfConnectorBraceSize: 12,
        shelfConnectorSideScrews: true,
      },
    ];

    for (const fields of configs) {
      const plan = shelfConnectorPlan(fields);
      const c3 = plan.corner3d!;
      const solid = shelfConnectorSolid(cad, fields);
      expect(cad.isValid(solid)).toBe(true);
      const solids = cad.getSubShapes(solid, "solid");
      expect(solids.length).toBe(1);
      solids.forEach((s) => cad.release(s));
      const shells = cad.getSubShapes(solid, "shell");
      expect(shells.length).toBe(1);
      shells.forEach((s) => cad.release(s));

      // Verify the node cube and all three edge channels are completely solid (no internal void or hollow edge tubes).
      const w = plan.wall;
      if (!fields.shelfConnectorStandOnCorner) {
        const solidProbes: Array<{ name: string; min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }> = [
          { name: "node cube", min: { x: w + 1, y: w + 1, z: w + 1 }, max: { x: w + 2, y: w + 2, z: w + 2 } },
          { name: "x edge channel", min: { x: c3.bx + 2, y: w + 1, z: w + 1 }, max: { x: c3.bx + 3, y: w + 2, z: w + 2 } },
          { name: "y edge channel", min: { x: w + 1, y: c3.by + 2, z: w + 1 }, max: { x: w + 2, y: c3.by + 3, z: w + 2 } },
          { name: "z edge channel", min: { x: w + 1, y: w + 1, z: c3.bz + 2 }, max: { x: w + 2, y: w + 2, z: c3.bz + 3 } },
        ];
        for (const probe of solidProbes) {
          const localProbe = cad.makeBoxFromCorners(probe.min, probe.max);
          const worldProbe = cad.transform(localProbe, [...c3.matrix12]);
          const inside = cad.common(solid, worldProbe);
          expect(cad.getVolume(inside), `${probe.name} must be solid`).toBeCloseTo(1, 3);
          cad.release(inside);
          cad.release(worldProbe);
          cad.release(localProbe);
        }
      }

      const halfC = plan.clearance / 2;
      const reach = plan.armLength + 50;
      const offsets: Array<[number, number]> = [
        [0, 0],
        [5, 0],
        [20, 0],
        [45, 0],
        [0, 5],
        [0, 20],
        [0, 45],
        [15, 15],
      ];

      // Side board (normal x, real thickness armBoards.side, back walls y = by, z = bz)
      // Bottom board (normal y, real thickness armBoards.bottom, back walls z = bz, x = bx)
      // Back board (normal z, real thickness armBoards.back, back walls x = bx, y = by)
      const boardSpecs: Array<{
        name: string;
        makeLocalBox: (du: number, dv: number) => { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } };
      }> = [
        {
          name: "side",
          makeLocalBox: (du, dv) => ({
            min: { x: w + halfC, y: c3.by + du, z: c3.bz + dv },
            max: { x: w + halfC + plan.armBoards.side, y: c3.by + du + reach, z: c3.bz + dv + reach },
          }),
        },
        {
          name: "bottom",
          makeLocalBox: (du, dv) => ({
            min: { x: c3.bx + dv, y: w + halfC, z: c3.bz + du },
            max: { x: c3.bx + dv + reach, y: w + halfC + plan.armBoards.bottom, z: c3.bz + du + reach },
          }),
        },
        {
          name: "back",
          makeLocalBox: (du, dv) => ({
            min: { x: c3.bx + du, y: c3.by + dv, z: w + halfC },
            max: { x: c3.bx + du + reach, y: c3.by + dv + reach, z: w + halfC + plan.armBoards.back },
          }),
        },
      ];

      for (const spec of boardSpecs) {
        for (const [du, dv] of offsets) {
          const { min, max } = spec.makeLocalBox(du, dv);
          const localBoard = cad.makeBoxFromCorners(min, max);
          const worldBoard = cad.transform(localBoard, [...c3.matrix12]);
          const hit = cad.common(solid, worldBoard);
          const hitVol = cad.getVolume(hit);
          expect(hitVol, `${spec.name} offset (${du},${dv})`).toBeLessThan(1e-5);
          cad.release(hit);
          cad.release(worldBoard);
          cad.release(localBoard);
        }
      }
      cad.release(solid);
    }
  }, 180_000);

  it("3D corner standing on corner: planar foot sits at y = 0 with exact large area and no non-foot, non-hole OCCT face is flatter than 45 degrees", () => {
    const configs: ShelfConnectorFields[] = [
      {
        shelfConnectorType: "corner3d",
        shelfConnectorStandOnCorner: true,
        shelfConnectorPerArm: true,
        shelfConnectorBoardBottom: 24,
        shelfConnectorBoardSide: 12,
        shelfConnectorBoardBack: 18,
        shelfConnectorBrace: "rounded",
        shelfConnectorBraceSize: 10,
        shelfConnectorSideScrews: true,
      },
      {
        shelfConnectorType: "corner3d",
        shelfConnectorStandOnCorner: true,
        shelfConnectorBoardThickness: 3,
        shelfConnectorClearance: 0,
        shelfConnectorWall: 12,
        shelfConnectorArmLength: 8,
        shelfConnectorBrace: "rounded",
        shelfConnectorBraceSize: 8,
      },
    ];
    for (const fields of configs) {
      const plan = shelfConnectorPlan(fields);
      const c3 = plan.corner3d!;
      const solid = shelfConnectorSolid(cad, fields);
      const shells = cad.getSubShapes(solid, "shell");
      expect(shells.length).toBe(1);
      shells.forEach((s) => cad.release(s));

      // Verify a single planar foot face lies at exact y = 0
      const faces = cad.getSubShapes(solid, "face");
      const footFaces = faces.filter((face) => {
        if (cad.surfaceType(face) !== "plane") return false;
        const b = cad.getBoundingBox(face);
        return Math.abs(b.ymin) < 1e-3 && Math.abs(b.ymax) < 1e-3;
      });
      expect(footFaces.length).toBe(1);
      faces.forEach((f) => cad.release(f));

      // Check every triangle of the OCCT solid tessellation outside the foot and screw hole interiors
      const [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11] = c3.matrix12;
      const toLocal = (wx: number, wy: number, wz: number): [number, number, number] => {
        const dx = wx - m3, dy = wy - m7, dz = wz - m11;
        return [
          m0 * dx + m4 * dy + m8 * dz,
          m1 * dx + m5 * dy + m9 * dz,
          m2 * dx + m6 * dy + m10 * dz,
        ];
      };
      const isInScrewHole = (lx: number, ly: number, lz: number) =>
        c3.screws.some((s) => {
          const rMax = s.effectiveHead / 2 + 0.08;
          if (s.axis === "x") return Math.hypot(ly - s.u, lz - s.v) <= rMax;
          if (s.axis === "y") return Math.hypot(lz - s.u, lx - s.v) <= rMax;
          return Math.hypot(lx - s.u, ly - s.v) <= rMax;
        });

      const tess = cad.tessellate(solid, { linearDeflection: 0.05, angularDeflection: 0.2 });
      const p = tess.positions;
      const idx = tess.indices;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
      let minNonFootNy = 1;
      let footTriCount = 0;
      let footArea = 0;
      for (let t = 0; t < idx.length / 3; t += 1) {
        const i0 = idx[t * 3] * 3, i1 = idx[t * 3 + 1] * 3, i2 = idx[t * 3 + 2] * 3;
        a.set(p[i0], p[i0 + 1], p[i0 + 2]);
        b.set(p[i1], p[i1 + 1], p[i1 + 2]);
        c.set(p[i2], p[i2 + 1], p[i2 + 2]);
        e1.subVectors(b, a);
        e2.subVectors(c, a);
        n.crossVectors(e1, e2);
        const area = n.length() / 2;
        if (area < 1e-8) continue;
        n.normalize();
        if (Math.abs(a.y) < 1e-3 && Math.abs(b.y) < 1e-3 && Math.abs(c.y) < 1e-3) {
          footTriCount += 1;
          footArea += area;
          continue;
        }
        const [lx, ly, lz] = toLocal((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
        if (isInScrewHole(lx, ly, lz)) continue;
        minNonFootNy = Math.min(minNonFootNy, n.y);
      }
      expect(footTriCount).toBeGreaterThan(0);
      expect(footArea).toBeCloseTo(c3.footArea, 1);
      expect(footArea).toBeGreaterThan(750);
      // Strict 45-degree rule (ny >= -cos(45°), in fact >= -1/sqrt(3) = -0.5774 at 54.7°).
      expect(minNonFootNy).toBeGreaterThan(-Math.SQRT1_2 + 0.05);
      expect(minNonFootNy).toBeGreaterThan(-1 / Math.sqrt(3) - 1e-3);

      cad.release(solid);
    }
  }, 120_000);

  it("matches exact vs mesh volume within 0.4% across 25 seeded random connectors (all 5 types)", () => {
    let a = 318199 >>> 0;
    const rand = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const types = ["corner", "t", "cross", "straight", "corner3d"] as const;
    const braces = ["none", "straight", "rounded"] as const;
    const aligns = ["centered", "flush"] as const;

    for (let i = 0; i < 25; i += 1) {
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
          shelfConnectorBoardBottom: 6 + rand() * 30,
          shelfConnectorBoardSide: 6 + rand() * 30,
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
        shelfConnectorStandOnCorner: rand() < 0.7,
        shelfConnectorCountersinkInside: i % 2 === 0,
      };
      const solid = shelfConnectorSolid(cad, fields);
      expect(cad.isValid(solid), `random ${i} (${type})`).toBe(true);
      const solids = cad.getSubShapes(solid, "solid");
      expect(solids.length, `random ${i} (${type})`).toBe(1);
      solids.forEach((s) => cad.release(s));
      const shells = cad.getSubShapes(solid, "shell");
      expect(shells.length, `random ${i} (${type})`).toBe(1);
      shells.forEach((s) => cad.release(s));
      const drawn = createShelfConnectorGeometry(fields);
      const exactVol = cad.getVolume(solid);
      const drawVol = meshVolume(drawn);
      expect(Math.abs(exactVol / drawVol - 1), `random ${i} (${type})`).toBeLessThan(0.004);
      drawn.dispose();
      cad.release(solid);
    }
  }, 180_000);
});
