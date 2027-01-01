import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  PIPE_FITTING_TYPES,
  pipeFittingAnchorKeepPatch,
  pipeFittingEndsForType,
  pipeFittingHasAngle,
  pipeFittingHasBendRadius,
  pipeFittingHasEndC,
  pipeFittingHasEndD,
  pipeFittingMcpUpdatePatch,
  pipeFittingPlan,
  pipeFittingResolvedPatch,
  pipeFittingScaledPatch,
  pipeFittingSizedPatch,
  pipeFittingSupportsCurvedBranch,
  validatePipeFittingMcpParams,
  type PipeFittingFields,
} from "@/lib/pipeFittingPlan";
import { createPipeFittingGeometry, pipeFittingRawMesh } from "@/lib/pipeFittingMesh";
import { pipeTestRings, pipeTestRingsShape } from "@/lib/pipeTestRings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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

function checkClosedManifold(geometry: THREE.BufferGeometry): { ok: boolean; openEdges: number; nonManifoldEdges: number } {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const keyOf = (i: number) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  const vertMap = new Map<string, number>();
  const vId = (i: number) => {
    const k = keyOf(i);
    let id = vertMap.get(k);
    if (id === undefined) {
      id = vertMap.size;
      vertMap.set(k, id);
    }
    return id;
  };
  const edgeCounts = new Map<string, number>();
  const tris = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < tris; t += 1) {
    const i0 = vId(idx ? idx.getX(t * 3) : t * 3);
    const i1 = vId(idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    const i2 = vId(idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    if (i0 === i1 || i1 === i2 || i2 === i0) continue;
    for (const [u, v] of [[i0, i1], [i1, i2], [i2, i0]] as const) {
      const ek = `${u}->${v}`;
      edgeCounts.set(ek, (edgeCounts.get(ek) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  for (const [ek, count] of edgeCounts) {
    if (count !== 1) nonManifoldEdges += 1;
    const [u, v] = ek.split("->");
    if ((edgeCounts.get(`${v}->${u}`) ?? 0) !== 1) openEdges += 1;
  }
  return { ok: openEdges === 0 && nonManifoldEdges === 0, openEdges, nonManifoldEdges };
}

type Vec3 = [number, number, number];
const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function segTriStrict(p: Vec3, q: Vec3, a: Vec3, b: Vec3, c: Vec3): boolean {
  const e1 = sub3(b, a);
  const e2 = sub3(c, a);
  const d = sub3(q, p);
  const h = cross3(d, e2);
  const det = dot3(e1, h);
  const scale = Math.hypot(e1[0], e1[1], e1[2]) * Math.hypot(e2[0], e2[1], e2[2]) * Math.hypot(d[0], d[1], d[2]);
  if (Math.abs(det) <= 1e-9 * scale) return false;
  const s = sub3(p, a);
  const u = dot3(s, h) / det;
  const k = cross3(s, e1);
  const v = dot3(d, k) / det;
  const t = dot3(e2, k) / det;
  const eps = 1e-5;
  return u > eps && v > eps && u + v < 1 - eps && t > eps && t < 1 - eps;
}

function countSelfIntersections(positions: number[], indices: number[]): number {
  const tris: Vec3[][] = [];
  const ids: number[][] = [];
  const bb: number[][] = [];
  const v = (i: number): Vec3 => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
  for (let i = 0; i < indices.length; i += 3) {
    const id = [indices[i], indices[i + 1], indices[i + 2]];
    const tri = [v(id[0]), v(id[1]), v(id[2])];
    ids.push(id);
    tris.push(tri);
    bb.push([
      Math.min(tri[0][0], tri[1][0], tri[2][0]), Math.max(tri[0][0], tri[1][0], tri[2][0]),
      Math.min(tri[0][1], tri[1][1], tri[2][1]), Math.max(tri[0][1], tri[1][1], tri[2][1]),
      Math.min(tri[0][2], tri[1][2], tri[2][2]), Math.max(tri[0][2], tri[1][2], tri[2][2]),
    ]);
  }
  const order = tris.map((_, i) => i).sort((a, b) => bb[a][0] - bb[b][0]);
  let hits = 0;
  for (let x = 0; x < order.length; x += 1) {
    const i = order[x];
    const bi = bb[i];
    for (let y = x + 1; y < order.length; y += 1) {
      const j = order[y];
      const bj = bb[j];
      if (bj[0] > bi[1]) break;
      if (bj[2] > bi[3] || bi[2] > bj[3] || bj[4] > bi[5] || bi[4] > bj[5]) continue;
      if (ids[i][0] === ids[j][0] || ids[i][0] === ids[j][1] || ids[i][0] === ids[j][2]
        || ids[i][1] === ids[j][0] || ids[i][1] === ids[j][1] || ids[i][1] === ids[j][2]
        || ids[i][2] === ids[j][0] || ids[i][2] === ids[j][1] || ids[i][2] === ids[j][2]) continue;
      const ti = tris[i];
      const tj = tris[j];
      for (let s = 0; s < 3; s += 1) {
        if (segTriStrict(ti[s], ti[(s + 1) % 3], tj[0], tj[1], tj[2])
          || segTriStrict(tj[s], tj[(s + 1) % 3], ti[0], ti[1], ti[2])) {
          hits += 1;
          return hits;
        }
      }
    }
  }
  return hits;
}

function rawVertexBounds(positions: number[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minY, maxY, minZ, maxZ, width: maxX - minX, height: maxY - minY, depth: maxZ - minZ };
}

function makeShape(fields: PipeFittingFields = {}): WorkplaneShape {
  const plan = pipeFittingPlan(fields);
  return {
    id: "pf-3333",
    kind: "pipeFitting",
    name: "Pipe fitting",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: plan.width,
    depth: plan.depth,
    size: Math.max(plan.width, plan.depth),
    height: plan.height,
    ...fields,
  };
}

describe("pipeFitting cross, doubleWye, doubleElbow (#3333) — predicates, plan, and D participation", () => {
  it("separates end, curved-branch, angle, and bend-radius predicates cleanly across all 7 types", () => {
    expect(PIPE_FITTING_TYPES).toEqual(["elbow", "coupler", "tee", "wye", "cross", "doubleWye", "doubleElbow"]);

    expect(pipeFittingEndsForType("cross")).toEqual(["a", "b", "c", "d"]);
    expect(pipeFittingEndsForType("doubleWye")).toEqual(["a", "b", "c", "d"]);
    expect(pipeFittingEndsForType("doubleElbow")).toEqual(["a", "b", "c"]);

    expect(pipeFittingSupportsCurvedBranch("tee")).toBe(true);
    expect(pipeFittingSupportsCurvedBranch("wye")).toBe(true);
    expect(pipeFittingSupportsCurvedBranch("cross")).toBe(false);
    expect(pipeFittingSupportsCurvedBranch("doubleWye")).toBe(false);
    expect(pipeFittingSupportsCurvedBranch("doubleElbow")).toBe(false);

    expect(pipeFittingHasEndC("doubleElbow")).toBe(true);
    expect(pipeFittingHasEndC("cross")).toBe(true);
    expect(pipeFittingHasEndC("doubleWye")).toBe(true);
    expect(pipeFittingHasEndD("cross")).toBe(true);
    expect(pipeFittingHasEndD("doubleWye")).toBe(true);
    expect(pipeFittingHasEndD("doubleElbow")).toBe(false);

    expect(pipeFittingHasAngle("cross")).toBe(false);
    expect(pipeFittingHasAngle("doubleWye")).toBe(true);
    expect(pipeFittingHasAngle("doubleElbow")).toBe(true);

    expect(pipeFittingHasBendRadius("doubleElbow")).toBe(true);
    expect(pipeFittingHasBendRadius("cross")).toBe(false);
    expect(pipeFittingHasBendRadius("doubleWye")).toBe(false);
  });

  it("includes end D in body passage, smallestPassage, spigot wall/clearance limits, depth, and test rings", () => {
    // D as largest end drives bodyInnerRadius and depth
    const bigD = pipeFittingPlan({
      pipeFittingType: "cross",
      pipeFittingEndADiameter: 30,
      pipeFittingEndBDiameter: 30,
      pipeFittingEndCDiameter: 30,
      pipeFittingEndDDiameter: 120,
    });
    expect(bigD.bodyInnerRadius).toBeCloseTo(bigD.ends.d.passageRadius, 6);
    expect(bigD.depth).toBeCloseTo(2 * bigD.ends.d.rimOuterRadius, 3);
    // Asymmetric length on D shifts xOffset positively (D reaches further toward -X than C toward +X)
    const longD = pipeFittingPlan({ pipeFittingType: "cross", pipeFittingEndCLength: 20, pipeFittingEndDLength: 80 });
    expect(longD.xOffset).toBeCloseTo(30, 3);

    // D as smallest spigot drives smallestPassage and restricts maxWall / maxClearance
    const smallSpigotD = pipeFittingPlan({
      pipeFittingType: "doubleWye",
      pipeFittingWall: 2.4,
      pipeFittingClearance: 0.2,
      pipeFittingEndADiameter: 60,
      pipeFittingEndBDiameter: 60,
      pipeFittingEndCDiameter: 60,
      pipeFittingEndDConnection: "spigot",
      pipeFittingEndDDiameter: 14,
    });
    expect(smallSpigotD.limits.hasSpigot).toBe(true);
    expect(smallSpigotD.limits.maxWall).toBeCloseTo(5.8, 2);
    expect(smallSpigotD.smallestPassage).toBeCloseTo(2 * smallSpigotD.ends.d.passageRadius, 4);

    // Test rings cover all 4 distinct ends (A, B, C, D) and deduplicate matching ends
    const rings4 = pipeTestRings({
      pipeFittingType: "cross",
      pipeFittingEndADiameter: 60,
      pipeFittingEndBDiameter: 50,
      pipeFittingEndCDiameter: 40,
      pipeFittingEndDDiameter: 30,
    });
    expect(rings4.map((r) => r.ends)).toEqual([["a"], ["b"], ["c"], ["d"]]);
    expect(pipeTestRingsShape(makeShape({ pipeFittingType: "cross", pipeFittingEndDDiameter: 30 })).groupedShapes).toHaveLength(2);

    const ringsShared = pipeTestRings({ pipeFittingType: "doubleWye" });
    expect(ringsShared).toHaveLength(1);
    expect(ringsShared[0].ends).toEqual(["a", "b", "c", "d"]);

    const ringsDE = pipeTestRings({
      pipeFittingType: "doubleElbow",
      pipeFittingEndADiameter: 60,
      pipeFittingEndBDiameter: 40,
      pipeFittingEndCDiameter: 30,
    });
    expect(ringsDE.map((r) => r.ends)).toEqual([["a"], ["b"], ["c"]]);
  });

  it("raises doubleElbow minimum bend radius at tighter angles so the x=0 seam finishes with margin and B/C stay apart", () => {
    const at60 = pipeFittingPlan({ pipeFittingType: "doubleElbow", pipeFittingAngle: 60, pipeFittingBendRadius: 1 });
    const at90 = pipeFittingPlan({ pipeFittingType: "doubleElbow", pipeFittingAngle: 90, pipeFittingBendRadius: 1 });
    expect(at60.limits.minBendRadius).toBeGreaterThan(at90.limits.minBendRadius);
    const maxSeamT0 = Math.acos(at60.bendRadius / (at60.bendRadius + at60.bodyOuterRadius));
    expect(maxSeamT0).toBeLessThan(at60.angleRad - 0.08);
    // Leftmost point of end B stays strictly to the right of x = 0
    const cos60 = Math.cos(at60.angleRad);
    const xMinB = at60.bendRadius * (1 - cos60) - at60.bodyOuterRadius * cos60;
    expect(xMinB).toBeGreaterThanOrEqual(0.74);
  });
});

describe("pipeFitting cross, doubleWye, doubleElbow (#3333) — mesh grid, exact vertex bounds, symmetry, and non-overlap", () => {
  const grid: Array<[string, PipeFittingFields]> = [
    ["cross default", { pipeFittingType: "cross" }],
    ["cross min 5mm thin wall", { pipeFittingType: "cross", pipeFittingWall: 0.8, pipeFittingEndADiameter: 5, pipeFittingEndBDiameter: 5, pipeFittingEndCDiameter: 5, pipeFittingEndDDiameter: 5, pipeFittingEndALength: 5, pipeFittingEndBLength: 5, pipeFittingEndCLength: 5, pipeFittingEndDLength: 5 }],
    ["cross max 400mm thick wall", { pipeFittingType: "cross", pipeFittingWall: 12, pipeFittingEndADiameter: 400, pipeFittingEndBDiameter: 300, pipeFittingEndCDiameter: 200, pipeFittingEndDDiameter: 150, pipeFittingEndALength: 200, pipeFittingEndBLength: 5, pipeFittingEndCLength: 200, pipeFittingEndDLength: 5 }],
    ["cross extreme 400 socket vs 5 spigot", { pipeFittingType: "cross", pipeFittingWall: 0.8, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 5, pipeFittingEndALength: 5, pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 5, pipeFittingEndBLength: 5, pipeFittingEndCConnection: "socket", pipeFittingEndCDiameter: 400, pipeFittingEndCLength: 25, pipeFittingEndDConnection: "spigot", pipeFittingEndDDiameter: 5, pipeFittingEndDLength: 5 }],
    ["cross asymmetric lengths C vs D", { pipeFittingType: "cross", pipeFittingEndCLength: 120, pipeFittingEndDLength: 10, pipeFittingEndCDiameter: 70, pipeFittingEndDDiameter: 35 }],
    ["doubleWye 30 default", { pipeFittingType: "doubleWye", pipeFittingAngle: 30 }],
    ["doubleWye 42.55 mixed", { pipeFittingType: "doubleWye", pipeFittingAngle: 42.55, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 90, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 50, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 40, pipeFittingEndDConnection: "socket", pipeFittingEndDDiameter: 75 }],
    ["doubleWye 50.35 thin wall", { pipeFittingType: "doubleWye", pipeFittingAngle: 50.35, pipeFittingWall: 0.8 }],
    ["doubleWye 60 thick wall", { pipeFittingType: "doubleWye", pipeFittingAngle: 60, pipeFittingWall: 12, pipeFittingEndADiameter: 120, pipeFittingEndBDiameter: 100, pipeFittingEndCDiameter: 80, pipeFittingEndDDiameter: 60 }],
    ["doubleWye extreme 400 socket D vs 5 spigot", { pipeFittingType: "doubleWye", pipeFittingAngle: 30, pipeFittingWall: 0.8, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 5, pipeFittingEndALength: 5, pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 5, pipeFittingEndBLength: 5, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 5, pipeFittingEndCLength: 5, pipeFittingEndDConnection: "socket", pipeFittingEndDDiameter: 400, pipeFittingEndDLength: 25 }],
    ["doubleElbow 90 default", { pipeFittingType: "doubleElbow", pipeFittingAngle: 90 }],
    ["doubleElbow 90 min bend radius", { pipeFittingType: "doubleElbow", pipeFittingAngle: 90, pipeFittingBendRadius: 1 }],
    ["doubleElbow 90 max bend radius", { pipeFittingType: "doubleElbow", pipeFittingAngle: 90, pipeFittingBendRadius: 9999 }],
    ["doubleElbow 60 min bend radius", { pipeFittingType: "doubleElbow", pipeFittingAngle: 60, pipeFittingBendRadius: 1 }],
    ["doubleElbow 60 max bend radius", { pipeFittingType: "doubleElbow", pipeFittingAngle: 60, pipeFittingBendRadius: 9999 }],
    ["doubleElbow 77.3 mixed unequal", { pipeFittingType: "doubleElbow", pipeFittingAngle: 77.3, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 80, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 50, pipeFittingEndBLength: 90, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 30, pipeFittingEndCLength: 12 }],
    ["doubleElbow 60 5mm min wall min radius", { pipeFittingType: "doubleElbow", pipeFittingAngle: 60, pipeFittingBendRadius: 1, pipeFittingWall: 0.8, pipeFittingEndADiameter: 5, pipeFittingEndBDiameter: 5, pipeFittingEndCDiameter: 5, pipeFittingEndALength: 5, pipeFittingEndBLength: 5, pipeFittingEndCLength: 5 }],
    ["doubleElbow 90 400mm thick wall", { pipeFittingType: "doubleElbow", pipeFittingAngle: 90, pipeFittingWall: 12, pipeFittingEndADiameter: 400, pipeFittingEndBDiameter: 250, pipeFittingEndCDiameter: 180 }],
    ["doubleElbow 60 extreme 400 socket vs 5 spigot", { pipeFittingType: "doubleElbow", pipeFittingAngle: 60, pipeFittingBendRadius: 1, pipeFittingWall: 0.8, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 5, pipeFittingEndALength: 5, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 400, pipeFittingEndBLength: 25, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 5, pipeFittingEndCLength: 5 }],
  ];

  for (const [name, fields] of grid) {
    it(`${name}: closed 2-manifold, positive volume, exact raw-vertex bounding box above Y=0`, () => {
      const plan = pipeFittingPlan(fields);
      const raw = pipeFittingRawMesh(fields, 64);
      const vb = rawVertexBounds(raw.positions);
      expect(vb.minY).toBeGreaterThanOrEqual(-1e-4);
      expect(vb.minY).toBeCloseTo(0, 2);
      expect(vb.width).toBeCloseTo(plan.width, 0);
      expect(vb.height).toBeCloseTo(plan.height, 0);
      expect(vb.depth).toBeCloseTo(plan.depth, 0);
      expect((vb.minX + vb.maxX) / 2).toBeCloseTo(0, 0);

      const geom = createPipeFittingGeometry(fields, 64);
      const manifold = checkClosedManifold(geom);
      expect(manifold).toEqual({ ok: true, openEdges: 0, nonManifoldEdges: 0 });
      expect(meshVolume(geom)).toBeGreaterThan(0);
      geom.dispose();
    });
  }

  it("is mirror-symmetric across X = 0 when opposite ends match", () => {
    for (const fields of [
      { pipeFittingType: "cross" as const },
      { pipeFittingType: "doubleWye" as const, pipeFittingAngle: 45 },
      { pipeFittingType: "doubleElbow" as const, pipeFittingAngle: 75 },
    ]) {
      const plan = pipeFittingPlan(fields);
      expect(plan.xOffset).toBe(0);
      const raw = pipeFittingRawMesh(fields, 32);
      const verts = new Set<string>();
      for (let i = 0; i < raw.positions.length; i += 3) {
        verts.add(`${Math.round(raw.positions[i] * 1e3)},${Math.round(raw.positions[i + 1] * 1e3)},${Math.round(raw.positions[i + 2] * 1e3)}`);
      }
      for (let i = 0; i < raw.positions.length; i += 3) {
        const mx = Math.round(-raw.positions[i] * 1e3);
        const y = Math.round(raw.positions[i + 1] * 1e3);
        const z = Math.round(raw.positions[i + 2] * 1e3);
        expect(verts.has(`${mx},${y},${z}`)).toBe(true);
      }
    }
  });

  it("has zero triangle self-intersections across extreme double-elbow, cross, and double-wye cases", () => {
    const tiny5Thick: PipeFittingFields = {
      pipeFittingType: "doubleElbow",
      pipeFittingWall: 12,
      pipeFittingBendRadius: 9999,
      pipeFittingEndADiameter: 5,
      pipeFittingEndBDiameter: 5,
      pipeFittingEndCDiameter: 5,
      pipeFittingEndALength: 5,
      pipeFittingEndBLength: 5,
      pipeFittingEndCLength: 5,
    };
    const thin400MaxR: PipeFittingFields = {
      pipeFittingType: "doubleElbow",
      pipeFittingWall: 0.8,
      pipeFittingBendRadius: 9999,
      pipeFittingEndADiameter: 400,
      pipeFittingEndALength: 5,
      pipeFittingEndBConnection: "spigot",
      pipeFittingEndBDiameter: 5,
      pipeFittingEndCDiameter: 5,
      pipeFittingEndCLength: 5,
    };
    const cases: Array<[string, PipeFittingFields, number | undefined]> = [
      ["doubleElbow default 90 (48)", { pipeFittingType: "doubleElbow", pipeFittingAngle: 90 }, 48],
      ["doubleElbow 60 minR (48)", { pipeFittingType: "doubleElbow", pipeFittingAngle: 60, pipeFittingBendRadius: 1 }, 48],
      ["doubleElbow tiny5 wall 12 90 maxR (default sides)", { ...tiny5Thick, pipeFittingAngle: 90 }, undefined],
      ["doubleElbow tiny5 wall 12 60 maxR (default sides)", { ...tiny5Thick, pipeFittingAngle: 60 }, undefined],
      ["doubleElbow thin400 wall 0.8 90 maxR (16)", { ...thin400MaxR, pipeFittingAngle: 90 }, 16],
      ["doubleElbow thin400 wall 0.8 90 maxR (24)", { ...thin400MaxR, pipeFittingAngle: 90 }, 24],
      ["doubleElbow thin400 wall 0.8 90 maxR (48)", { ...thin400MaxR, pipeFittingAngle: 90 }, 48],
      ["doubleElbow thin400 wall 0.8 60 maxR (24)", { ...thin400MaxR, pipeFittingAngle: 60 }, 24],
      ["cross extreme 400 vs 5 (32)", {
        pipeFittingType: "cross",
        pipeFittingWall: 0.8,
        pipeFittingEndAConnection: "spigot",
        pipeFittingEndADiameter: 5,
        pipeFittingEndALength: 5,
        pipeFittingEndBConnection: "spigot",
        pipeFittingEndBDiameter: 5,
        pipeFittingEndBLength: 5,
        pipeFittingEndCConnection: "socket",
        pipeFittingEndCDiameter: 400,
        pipeFittingEndCLength: 25,
        pipeFittingEndDConnection: "spigot",
        pipeFittingEndDDiameter: 5,
        pipeFittingEndDLength: 5,
      }, 32],
      ["doubleWye 30 extreme 400 vs 5 (32)", {
        pipeFittingType: "doubleWye",
        pipeFittingAngle: 30,
        pipeFittingWall: 0.8,
        pipeFittingEndAConnection: "spigot",
        pipeFittingEndADiameter: 5,
        pipeFittingEndALength: 5,
        pipeFittingEndBConnection: "spigot",
        pipeFittingEndBDiameter: 5,
        pipeFittingEndBLength: 5,
        pipeFittingEndCConnection: "spigot",
        pipeFittingEndCDiameter: 5,
        pipeFittingEndCLength: 5,
        pipeFittingEndDConnection: "socket",
        pipeFittingEndDDiameter: 400,
        pipeFittingEndDLength: 25,
      }, 32],
    ];
    for (const [label, fields, sides] of cases) {
      const raw = pipeFittingRawMesh(fields, sides);
      expect(countSelfIntersections(raw.positions, raw.indices), label).toBe(0);
    }
  });
});

describe("pipeFitting cross, doubleWye, doubleElbow (#3333) — resizing, type switching, MCP, and persistence", () => {
  it("resizes width and height cleanly without stretching diameters or depth", () => {
    // Cross: width splits across C and D, height splits across A and B
    const cross = makeShape({ pipeFittingType: "cross", pipeFittingEndALength: 25, pipeFittingEndBLength: 25, pipeFittingEndCLength: 25, pipeFittingEndDLength: 25 });
    const crossWide = pipeFittingSizedPatch(cross, { width: cross.width + 30 });
    expect(crossWide.pipeFittingEndCLength).toBeCloseTo(40, 3);
    expect(crossWide.pipeFittingEndDLength).toBeCloseTo(40, 3);
    expect(crossWide.width).toBeCloseTo(cross.width + 30, 2);
    expect(crossWide.depth).toBeCloseTo(cross.depth, 4);

    const crossTall = pipeFittingSizedPatch(cross, { height: cross.height + 20 });
    expect(crossTall.pipeFittingEndALength).toBeCloseTo(35, 3);
    expect(crossTall.pipeFittingEndBLength).toBeCloseTo(35, 3);
    expect(crossTall.height).toBeCloseTo(cross.height + 20, 2);

    // Double elbow: width splits across B and C, height adjusts A
    const de = makeShape({ pipeFittingType: "doubleElbow", pipeFittingAngle: 90, pipeFittingEndALength: 25, pipeFittingEndBLength: 25, pipeFittingEndCLength: 25 });
    const deWide = pipeFittingSizedPatch(de, { width: de.width + 24 });
    expect(deWide.pipeFittingEndBLength).toBeCloseTo(37, 3);
    expect(deWide.pipeFittingEndCLength).toBeCloseTo(37, 3);
    expect(deWide.width).toBeCloseTo(de.width + 24, 2);

    const deTall = pipeFittingSizedPatch(de, { height: de.height + 15 });
    expect(deTall.pipeFittingEndALength).toBeCloseTo(40, 3);
    expect(deTall.height).toBeCloseTo(de.height + 15, 2);

    // Double wye scaling leaves depth intact and grows lengths
    const dw = makeShape({ pipeFittingType: "doubleWye", pipeFittingAngle: 45, pipeFittingEndALength: 25, pipeFittingEndBLength: 25, pipeFittingEndCLength: 25, pipeFittingEndDLength: 25 });
    const scaled = pipeFittingScaledPatch(dw, 1.2, 1.2, 1.2);
    expect(scaled.depth).toBeCloseTo(dw.depth, 4);
    expect(scaled.pipeFittingEndCLength).toBeGreaterThan(25);
    expect(scaled.pipeFittingEndDLength).toBeGreaterThan(25);
  });

  it("keeps end A stationary across type switches even when rotated and mirrored", () => {
    const start: WorkplaneShape = {
      ...makeShape({
        pipeFittingType: "cross",
        pipeFittingEndADiameter: 60,
        pipeFittingEndBDiameter: 50,
        pipeFittingEndCDiameter: 70,
        pipeFittingEndCLength: 60,
        pipeFittingEndDDiameter: 35,
        pipeFittingEndDLength: 15,
      }),
      x: 25,
      z: -12,
      rotation: 90,
      mirrorX: true,
    };
    // With rotation=90 and mirrorX=true, local +X maps to world +Z; end A world Z = z + xOffset
    const endAZ = (s: WorkplaneShape) => s.z + pipeFittingPlan(s).xOffset;
    const initialZ = endAZ(start);

    const asDW = { ...start, ...pipeFittingResolvedPatch(start, { pipeFittingType: "doubleWye" }) };
    expect(endAZ(asDW)).toBeCloseTo(initialZ, 4);
    expect(asDW.pipeFittingAngle).toBe(45);

    const asDE = { ...asDW, ...pipeFittingResolvedPatch(asDW, { pipeFittingType: "doubleElbow" }) };
    expect(endAZ(asDE)).toBeCloseTo(initialZ, 4);
    expect(asDE.pipeFittingAngle).toBe(90);

    const backCross = { ...asDE, ...pipeFittingResolvedPatch(asDE, { pipeFittingType: "cross" }) };
    expect(endAZ(backCross)).toBeCloseTo(initialZ, 4);
    expect(backCross.pipeFittingEndDDiameter).toBe(35);
    expect(backCross.pipeFittingEndDLength).toBe(15);

    // Anchor helper directly
    const anchor = pipeFittingAnchorKeepPatch(start, pipeFittingPlan({ ...start, pipeFittingEndDLength: 80 }));
    expect(anchor.z).toBeDefined();
  });

  it("validates and rejects invalid MCP parameters for the new types", () => {
    validatePipeFittingMcpParams({ pipeFittingType: "cross", pipeFittingEndDConnection: "spigot", pipeFittingEndDDiameter: 40, pipeFittingEndDLength: 20 });
    validatePipeFittingMcpParams({ pipeFittingType: "doubleWye", pipeFittingAngle: 45, pipeFittingEndDDiameter: 60 });
    validatePipeFittingMcpParams({ pipeFittingType: "doubleElbow", pipeFittingAngle: 75, pipeFittingBendRadius: 80 });

    // Curved branch rejected on cross, doubleWye, doubleElbow
    for (const type of ["cross", "doubleWye", "doubleElbow"] as const) {
      expect(() => validatePipeFittingMcpParams({ pipeFittingType: type, pipeFittingCurvedBranch: true })).toThrow(/only available on tee and wye/);
      expect(() => validatePipeFittingMcpParams({ pipeFittingType: type, pipeFittingEndACentre: 100 })).toThrow(/only available on elbow/);
      expect(() => validatePipeFittingMcpParams({ pipeFittingType: type, pipeFittingEndBCentre: 100 })).toThrow(/only available on elbow/);
      expect(() => validatePipeFittingMcpParams({ pipeFittingType: type, pipeFittingMiddleLength: 20 })).toThrow(/only available on coupler/);
    }

    // Angle rejections
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "cross", pipeFittingAngle: 45 })).toThrow(/fixed at 90/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "doubleWye", pipeFittingAngle: 25 })).toThrow(/30 and 60/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "doubleWye", pipeFittingAngle: 65 })).toThrow(/30 and 60/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "doubleElbow", pipeFittingAngle: 55 })).toThrow(/60 and 90/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "doubleElbow", pipeFittingAngle: 95 })).toThrow(/60 and 90/);

    // End D rejections
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "cross", pipeFittingEndDConnection: "flange" })).toThrow(/socket, spigot/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "cross", pipeFittingEndDDiameter: 2 })).toThrow(/5 and 400/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "cross", pipeFittingEndDLength: 2 })).toThrow(/5 and 200/);
  });

  it("saves, reopens (.lyl), summarizes for MCP, and stores workspace defaults for cross, doubleWye, and doubleElbow", async () => {
    const asset = toolbarShapeAssets.find((a) => a.id === "pipeFitting")!;
    const cross = makeShapeFromAsset(asset, { x: 0, z: 0 }, {
      pipeFittingType: "cross",
      pipeFittingEndAConnection: "socket", pipeFittingEndADiameter: 60, pipeFittingEndALength: 30,
      pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 50, pipeFittingEndBLength: 25,
      pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 40, pipeFittingEndCLength: 20,
      pipeFittingEndDConnection: "socket", pipeFittingEndDDiameter: 75, pipeFittingEndDLength: 35,
    });
    const doubleElbow = makeShapeFromAsset(asset, { x: 150, z: 0 }, {
      pipeFittingType: "doubleElbow",
      pipeFittingAngle: 75,
      pipeFittingBendRadius: 90,
      pipeFittingEndADiameter: 50,
      pipeFittingEndBDiameter: 40,
      pipeFittingEndCDiameter: 35,
    });

    // MCP summary reports only active settings
    const crossSum = mcpShapeSummary(cross).settings ?? {};
    expect(crossSum.pipeFittingType).toBe("cross");
    expect(crossSum.pipeFittingEndDDiameter).toBe(75);
    expect(crossSum.pipeFittingAngle).toBeUndefined();
    expect(crossSum.pipeFittingCurvedBranch).toBeUndefined();
    expect(crossSum.pipeFittingBendRadius).toBeUndefined();

    const deSum = mcpShapeSummary(doubleElbow).settings ?? {};
    expect(deSum.pipeFittingType).toBe("doubleElbow");
    expect(deSum.pipeFittingAngle).toBe(75);
    expect(deSum.pipeFittingBendRadius).toBe(90);
    expect(deSum.pipeFittingEndCDiameter).toBe(35);
    expect(deSum.pipeFittingEndDDiameter).toBeUndefined();
    expect(deSum.pipeFittingEndACentre).toBeUndefined();

    // MCP update with explicit D and box width
    const updatedCross = {
      ...cross,
      ...pipeFittingMcpUpdatePatch(cross, { pipeFittingEndDDiameter: 80 }, { pipeFittingEndDDiameter: 80 }),
    };
    expect(updatedCross.pipeFittingEndDDiameter).toBe(80);
    expect(workplaneShapesEqual(cross, updatedCross)).toBe(false);

    // .lyl round-trip
    const exported = await exportLylProject({
      projectName: "Cross & Double Elbow Test",
      shapes: [updatedCross, doubleElbow],
      selectedIds: [],
      snapGrid: DEFAULT_SNAP_GRID,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      assets: [],
    });
    const loaded = await importLylProject(exported);
    expect(loaded.shapes).toHaveLength(2);
    expect(loaded.shapes[0].pipeFittingType).toBe("cross");
    expect(loaded.shapes[0].pipeFittingEndDDiameter).toBe(80);
    expect(loaded.shapes[0].pipeFittingEndDLength).toBe(35);
    expect(loaded.shapes[1].pipeFittingType).toBe("doubleElbow");
    expect(loaded.shapes[1].pipeFittingAngle).toBe(75);
    expect(loaded.shapes[1].pipeFittingBendRadius).toBe(90);

    // Workspace defaults capture End D
    const defs = shapeDefaultsFromShape(updatedCross, {});
    expect(defs?.pipeFittingType).toBe("cross");
    expect(defs?.pipeFittingEndDDiameter).toBe(80);
    expect(defs?.pipeFittingEndDLength).toBe(35);
  });
});

describe("existing pipe fitting types stay unchanged (fixed reference regression)", () => {
  it("preserves exact plan dimensions and mesh topology for elbow, coupler, tee, wye, and curved wye", () => {
    const refs: Array<{
      name: string;
      fields: PipeFittingFields;
      width: number;
      height: number;
      depth: number;
      xOffset: number;
      smallestPassage: number;
    }> = [
      { name: "elbow default", fields: { pipeFittingType: "elbow" }, width: 106.7941, height: 106.7941, depth: 55.2, xOffset: -25.797056, smallestPassage: 46.4 },
      { name: "coupler default", fields: { pipeFittingType: "coupler" }, width: 55.2, height: 55.9882, depth: 55.2, xOffset: 0, smallestPassage: 46.4 },
      { name: "tee default", fields: { pipeFittingType: "tee" }, width: 82.1941, height: 109.1882, depth: 55.2, xOffset: -13.497056, smallestPassage: 46.4 },
      { name: "wye 45 default", fields: { pipeFittingType: "wye", pipeFittingAngle: 45 }, width: 113.32, height: 133.2244, depth: 55.2, xOffset: -29.060007, smallestPassage: 46.4 },
      { name: "curved wye 75 mixed", fields: { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 75, pipeFittingEndADiameter: 40, pipeFittingEndBDiameter: 50, pipeFittingEndCDiameter: 80 }, width: 185.0825, height: 207.8269, depth: 85.2, xOffset: -51.941267, smallestPassage: 36.4 },
    ];
    for (const ref of refs) {
      const plan = pipeFittingPlan(ref.fields);
      expect(plan.width, ref.name).toBeCloseTo(ref.width, 3);
      expect(plan.height, ref.name).toBeCloseTo(ref.height, 3);
      expect(plan.depth, ref.name).toBeCloseTo(ref.depth, 3);
      expect(plan.xOffset, ref.name).toBeCloseTo(ref.xOffset, 3);
      expect(plan.smallestPassage, ref.name).toBeCloseTo(ref.smallestPassage, 4);
      const geom = createPipeFittingGeometry(ref.fields, 64);
      expect(checkClosedManifold(geom).ok, ref.name).toBe(true);
      expect(meshVolume(geom), ref.name).toBeGreaterThan(0);
      geom.dispose();
    }
  });
});
