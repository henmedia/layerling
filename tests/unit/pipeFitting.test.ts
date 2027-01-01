import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PIPE_FITTING_CLEARANCE,
  DEFAULT_PIPE_FITTING_DIAMETER,
  DEFAULT_PIPE_FITTING_ELBOW_ANGLE,
  DEFAULT_PIPE_FITTING_LENGTH,
  DEFAULT_PIPE_FITTING_MIDDLE_LENGTH,
  DEFAULT_PIPE_FITTING_TYPE,
  DEFAULT_PIPE_FITTING_WALL,
  PIPE_FITTING_MAX_CLEARANCE,
  PIPE_FITTING_MAX_DIAMETER,
  PIPE_FITTING_MAX_LENGTH,
  PIPE_FITTING_MAX_MIDDLE_LENGTH,
  PIPE_FITTING_MAX_WALL,
  PIPE_FITTING_MIN_CLEARANCE,
  PIPE_FITTING_MIN_DIAMETER,
  PIPE_FITTING_MIN_LENGTH,
  PIPE_FITTING_MIN_MIDDLE_LENGTH,
  PIPE_FITTING_MIN_WALL,
  PIPE_FITTING_TYPES,
  couplerProfiles,
  pipeFittingAnchorKeepPatch,
  pipeFittingMcpUpdatePatch,
  pipeFittingMinSpigotDiameter,
  pipeFittingPlan,
  pipeFittingResolvedPatch,
  pipeFittingScaledPatch,
  pipeFittingSizedPatch,
  validatePipeFittingMcpParams,
  type PipeFittingFields,
} from "@/lib/pipeFittingPlan";
import { createPipeFittingGeometry, pipeFittingRadialSegments } from "@/lib/pipeFittingMesh";
import { toolbarShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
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

/** Verifies that a BufferGeometry is a closed oriented two-manifold (every directed edge has exactly one opposite partner). */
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

function makeShape(fields: PipeFittingFields = {}): WorkplaneShape {
  const plan = pipeFittingPlan(fields);
  return {
    id: "pf-1",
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

describe("pipeFittingPlan — defaults, limits, and geometry", () => {
  it("computes default elbow 90 plan accurately", () => {
    const plan = pipeFittingPlan();
    expect(plan.type).toBe("elbow");
    expect(plan.angle).toBe(DEFAULT_PIPE_FITTING_ELBOW_ANGLE);
    expect(plan.wall).toBe(DEFAULT_PIPE_FITTING_WALL);
    expect(plan.clearance).toBe(DEFAULT_PIPE_FITTING_CLEARANCE);
    expect(plan.ends.a.connection).toBe("socket");
    expect(plan.ends.a.diameter).toBe(DEFAULT_PIPE_FITTING_DIAMETER);
    expect(plan.ends.a.length).toBe(DEFAULT_PIPE_FITTING_LENGTH);
    // Socket ID = 50 + 0.4 = 50.4 (r = 25.2); stop ledge = min(2.4, 2) = 2; passage r = 23.2 (d = 46.4)
    expect(plan.ends.a.rimInnerRadius).toBeCloseTo(25.2, 6);
    expect(plan.ends.a.rimOuterRadius).toBeCloseTo(27.6, 6);
    expect(plan.ends.a.stopLedge).toBeCloseTo(2, 6);
    expect(plan.ends.a.passageRadius).toBeCloseTo(23.2, 6);
    expect(plan.smallestPassage).toBeCloseTo(46.4, 4);
    expect(plan.bodyInnerRadius).toBeCloseTo(23.2, 6);
    expect(plan.bodyOuterRadius).toBeCloseTo(25.6, 6);
    expect(plan.bendRadius).toBeCloseTo(51.2, 4); // 1 * bodyOuterDiameter
  });

  it("caps socket stop ledge so at least 60% of pipe diameter stays open", () => {
    const plan = pipeFittingPlan({
      pipeFittingEndADiameter: 5,
      pipeFittingWall: 4,
      pipeFittingClearance: 0,
    });
    // 60% of 5 mm = 3 mm (r = 1.5); rSockIn = 2.5 => max ledge = 1.0
    expect(plan.ends.a.stopLedge).toBeCloseTo(1.0, 6);
    expect(plan.ends.a.passageRadius).toBeCloseTo(1.5, 6);
    expect(plan.smallestPassage).toBeCloseTo(3.0, 4);
  });

  it("enforces spigot minimum diameter >= 2*wall + 2*clearance + 2", () => {
    const minD = pipeFittingMinSpigotDiameter(4, 0.5);
    expect(minD).toBe(11); // 2*4 + 2*0.5 + 2 = 11
    const plan = pipeFittingPlan({
      pipeFittingEndAConnection: "spigot",
      pipeFittingEndADiameter: 6,
      pipeFittingWall: 4,
      pipeFittingClearance: 0.5,
    });
    expect(plan.ends.a.diameter).toBe(11);
    expect(plan.ends.a.passageRadius).toBeCloseTo(1.0, 6);
    expect(plan.smallestPassage).toBeCloseTo(2.0, 4);
  });

  it("reports dynamic wall and clearance limits when a spigot is active", () => {
    const plan = pipeFittingPlan({
      pipeFittingEndAConnection: "spigot",
      pipeFittingEndADiameter: 14,
      pipeFittingWall: 2.4,
      pipeFittingClearance: 0.2,
    });
    expect(plan.limits.hasSpigot).toBe(true);
    // maxWall = (14 - 0.4 - 2) / 2 = 5.8
    expect(plan.limits.maxWall).toBeCloseTo(5.8, 2);
    // maxClearance = min(2, (14 - 4.8 - 2) / 2) = 2
    expect(plan.limits.maxClearance).toBe(2);
    expect(plan.limits.spigotRestrictsWallOrClearance).toBe(true);
  });

  it("clamps all fields within global limits", () => {
    const lo = pipeFittingPlan({
      pipeFittingType: "elbow",
      pipeFittingAngle: -10,
      pipeFittingBendRadius: 1,
      pipeFittingWall: 0.1,
      pipeFittingClearance: -1,
      pipeFittingEndADiameter: 1,
      pipeFittingEndALength: 1,
    });
    expect(lo.angle).toBe(15);
    expect(lo.wall).toBe(PIPE_FITTING_MIN_WALL);
    expect(lo.clearance).toBe(PIPE_FITTING_MIN_CLEARANCE);
    expect(lo.ends.a.diameter).toBe(PIPE_FITTING_MIN_DIAMETER);
    expect(lo.ends.a.length).toBe(PIPE_FITTING_MIN_LENGTH);
    expect(lo.bendRadius).toBeGreaterThanOrEqual(lo.bodyOuterRadius + 0.5 - 1e-6);

    const hi = pipeFittingPlan({
      pipeFittingType: "wye",
      pipeFittingAngle: 120,
      pipeFittingWall: 99,
      pipeFittingClearance: 99,
      pipeFittingEndADiameter: 999,
      pipeFittingEndALength: 999,
    });
    expect(hi.angle).toBe(60);
    expect(hi.wall).toBe(PIPE_FITTING_MAX_WALL);
    expect(hi.clearance).toBe(PIPE_FITTING_MAX_CLEARANCE);
    expect(hi.ends.a.diameter).toBe(PIPE_FITTING_MAX_DIAMETER);
    expect(hi.ends.a.length).toBe(PIPE_FITTING_MAX_LENGTH);
  });

  it("keeps end A stationary in world space when settings change", () => {
    const shape = makeShape({ pipeFittingType: "elbow", pipeFittingEndBLength: 25 });
    const oldPlan = pipeFittingPlan(shape);
    const patch = pipeFittingResolvedPatch(shape, { pipeFittingEndBLength: 60 });
    const nextPlan = pipeFittingPlan({ ...shape, ...patch });
    // World X of end A = shape.x + plan.xOffset
    const oldEndAX = shape.x + oldPlan.xOffset;
    const newEndAX = (patch.x ?? shape.x) + nextPlan.xOffset;
    expect(newEndAX).toBeCloseTo(oldEndAX, 4);
  });

  it("keeps end A stationary when rotated and mirrored", () => {
    const shape: WorkplaneShape = {
      ...makeShape({ pipeFittingType: "wye", pipeFittingEndCLength: 25 }),
      x: 30,
      z: -15,
      rotation: 90,
      mirrorX: true,
    };
    const nextPlan = pipeFittingPlan({ ...shape, pipeFittingEndCLength: 75 });
    const anchor = pipeFittingAnchorKeepPatch(shape, nextPlan);
    // Rotated 90 deg around Y: local +X maps to world -Z (with mirrorX -> +Z)
    expect(anchor.z).toBeDefined();
    expect(Math.abs((anchor.z ?? shape.z) - shape.z)).toBeGreaterThan(5);
  });

  it("resizes only end lengths on handle drags and leaves depth, diameter, wall, clearance untouched", () => {
    const elbow = makeShape({ pipeFittingType: "elbow", pipeFittingEndALength: 25, pipeFittingEndBLength: 25 });
    const widened = pipeFittingSizedPatch(elbow, { width: elbow.width + 20 });
    expect(widened.pipeFittingEndBLength).toBeCloseTo(45, 3);
    expect(widened.pipeFittingEndALength).toBeCloseTo(25, 3);
    expect(widened.depth).toBeCloseTo(elbow.depth, 4);

    const taller = pipeFittingSizedPatch(elbow, { height: elbow.height + 15 });
    expect(taller.pipeFittingEndALength).toBeCloseTo(40, 3);
    expect(taller.pipeFittingEndBLength).toBeCloseTo(25, 3);

    // Depth change does nothing
    const deeper = pipeFittingSizedPatch(elbow, { depth: elbow.depth + 30 });
    expect(deeper.depth).toBeCloseTo(elbow.depth, 4);
    expect(deeper.pipeFittingEndALength).toBeCloseTo(25, 3);
    expect(deeper.pipeFittingEndBLength).toBeCloseTo(25, 3);

    // Tee height splits across A and B, width changes C
    const tee = makeShape({ pipeFittingType: "tee", pipeFittingEndALength: 25, pipeFittingEndBLength: 25, pipeFittingEndCLength: 25 });
    const teeTall = pipeFittingSizedPatch(tee, { height: tee.height + 20 });
    expect(teeTall.pipeFittingEndALength).toBeCloseTo(35, 3);
    expect(teeTall.pipeFittingEndBLength).toBeCloseTo(35, 3);
    const teeWide = pipeFittingSizedPatch(tee, { width: tee.width + 15 });
    expect(teeWide.pipeFittingEndCLength).toBeCloseTo(40, 3);

    // Scaled patch delegates cleanly without stretching diameters
    const scaled = pipeFittingScaledPatch(tee, 1.2, 1.2, 1.2);
    expect(scaled.depth).toBeCloseTo(tee.depth, 4);
    expect(scaled.pipeFittingEndCLength).toBeGreaterThan(25);
  });

  it("reaches the size asked for where another end sets the box", () => {
    // A long branch stands higher than end B: only end A raises the top.
    const wye = makeShape({ pipeFittingType: "wye", pipeFittingAngle: 31, pipeFittingEndCLength: 80, pipeFittingEndBLength: 10 });
    expect(pipeFittingSizedPatch(wye, { height: wye.height + 7 }).height).toBeCloseTo(wye.height + 7, 2);
    // A small outlet hides beside the wide lower socket until it is long enough.
    const elbow = makeShape({ pipeFittingType: "elbow", pipeFittingAngle: 19, pipeFittingEndADiameter: 150, pipeFittingEndBDiameter: 20, pipeFittingEndBLength: 5 });
    expect(pipeFittingSizedPatch(elbow, { width: elbow.width + 7 }).width).toBeCloseTo(elbow.width + 7, 1);
  });

  it("keeps bend radius following 1x body outer diameter until explicitly set by the user", () => {
    const elbow = makeShape({ pipeFittingType: "elbow", pipeFittingEndADiameter: 50, pipeFittingEndBDiameter: 50 });
    expect(elbow.pipeFittingBendRadius).toBeUndefined();

    // First edit (unrelated length) must not pin bend radius
    const afterLen = { ...elbow, ...pipeFittingResolvedPatch(elbow, { pipeFittingEndALength: 35 }) };
    expect(afterLen.pipeFittingBendRadius).toBeUndefined();

    // Growing diameter from 50 to 100 mm updates bend radius to 1x the new body outer diameter (101.2 mm), not clamped 51.2 mm
    const afterDiam = { ...afterLen, ...pipeFittingResolvedPatch(afterLen, { pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 100 }) };
    const plan100 = pipeFittingPlan(afterDiam);
    expect(plan100.bendRadius).toBeCloseTo(plan100.limits.defaultBendRadius, 4);
    expect(plan100.bendRadius).toBeGreaterThan(95);

    // Same through MCP update
    const afterMcp = { ...elbow, ...pipeFittingMcpUpdatePatch(elbow, { pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 100 }, { pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 100 }) };
    expect(pipeFittingPlan(afterMcp).bendRadius).toBeCloseTo(plan100.limits.defaultBendRadius, 4);

    // Switching elbow -> wye -> elbow preserves automatic default
    const asWye = { ...afterDiam, ...pipeFittingResolvedPatch(afterDiam, { pipeFittingType: "wye" }) };
    const backElbow = { ...asWye, ...pipeFittingResolvedPatch(asWye, { pipeFittingType: "elbow" }) };
    expect(pipeFittingPlan(backElbow).bendRadius).toBeCloseTo(plan100.limits.defaultBendRadius, 4);

    // Explicit user bend radius stays pinned (and clamped if needed)
    const custom = { ...elbow, ...pipeFittingResolvedPatch(elbow, { pipeFittingBendRadius: 90 }) };
    expect(custom.pipeFittingBendRadius).toBe(90);
    const customLarger = { ...custom, ...pipeFittingResolvedPatch(custom, { pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 100 }) };
    expect(customLarger.pipeFittingBendRadius).toBe(90);
  });
});

describe("createPipeFittingGeometry — closed two-manifold mesh & bounding box", () => {
  const cases: Array<[string, PipeFittingFields]> = [
    ["elbow 90 default", { pipeFittingType: "elbow" }],
    ["elbow 45 reducer street", { pipeFittingType: "elbow", pipeFittingAngle: 45, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 100, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 50 }],
    ["elbow 15 tight radius", { pipeFittingType: "elbow", pipeFittingAngle: 15, pipeFittingBendRadius: 1 }],
    ["tee default", { pipeFittingType: "tee" }],
    ["tee 3 different sizes mixed", { pipeFittingType: "tee", pipeFittingEndAConnection: "socket", pipeFittingEndADiameter: 100, pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 60, pipeFittingEndCConnection: "socket", pipeFittingEndCDiameter: 40 }],
    ["wye 45 default", { pipeFittingType: "wye" }],
    ["wye 30 branch larger than run", { pipeFittingType: "wye", pipeFittingAngle: 30, pipeFittingEndADiameter: 40, pipeFittingEndBDiameter: 50, pipeFittingEndCDiameter: 80 }],
    ["wye 60 street mixed", { pipeFittingType: "wye", pipeFittingAngle: 60, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 75, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 50, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 40 }],
  ];

  for (const [name, fields] of cases) {
    it(`${name}: closed 2-manifold, positive volume, exact bounding box`, () => {
      const plan = pipeFittingPlan(fields);
      const geom = createPipeFittingGeometry(fields);
      const manifold = checkClosedManifold(geom);
      expect(manifold).toEqual({ ok: true, openEdges: 0, nonManifoldEdges: 0 });
      expect(meshVolume(geom)).toBeGreaterThan(0);

      geom.computeBoundingBox();
      const box = geom.boundingBox!;
      const size = new THREE.Vector3();
      box.getSize(size);
      expect(box.min.y).toBeCloseTo(0, 2);
      expect(size.x).toBeCloseTo(plan.width, 0);
      expect(size.y).toBeCloseTo(plan.height, 0);
      expect(size.z).toBeCloseTo(plan.depth, 0);
      geom.dispose();
    });
  }

  it("400 mm wye builds fast with diameter-scaled detail", () => {
    const fields: PipeFittingFields = {
      pipeFittingType: "wye",
      pipeFittingAngle: 45,
      pipeFittingEndADiameter: 400,
      pipeFittingEndBDiameter: 300,
      pipeFittingEndCDiameter: 200,
      pipeFittingEndALength: 60,
      pipeFittingEndBLength: 60,
      pipeFittingEndCLength: 60,
      pipeFittingWall: 4,
    };
    const plan = pipeFittingPlan(fields);
    const segs = pipeFittingRadialSegments(plan);
    expect(segs).toBeGreaterThanOrEqual(64);
    const t0 = performance.now();
    const geom = createPipeFittingGeometry(fields);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(250);
    expect(checkClosedManifold(geom).ok).toBe(true);
    geom.dispose();
  });

  it("seeded random sweep of 40 configurations produces closed 2-manifold meshes with positive volume", () => {
    let seed = 3212;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const types = ["elbow", "tee", "wye"] as const;
    const conns = ["socket", "spigot"] as const;
    for (let i = 0; i < 40; i += 1) {
      const type = types[i % 3];
      const fields: PipeFittingFields = {
        pipeFittingType: type,
        pipeFittingAngle: type === "elbow" ? 15 + rand() * 75 : type === "wye" ? 30 + rand() * 30 : 90,
        pipeFittingBendRadius: 20 + rand() * 200,
        pipeFittingWall: 0.8 + rand() * 8,
        pipeFittingClearance: rand() * 1.5,
        pipeFittingEndAConnection: conns[Math.floor(rand() * 2)],
        pipeFittingEndADiameter: 10 + rand() * 150,
        pipeFittingEndALength: 5 + rand() * 60,
        pipeFittingEndBConnection: conns[Math.floor(rand() * 2)],
        pipeFittingEndBDiameter: 10 + rand() * 150,
        pipeFittingEndBLength: 5 + rand() * 60,
        pipeFittingEndCConnection: conns[Math.floor(rand() * 2)],
        pipeFittingEndCDiameter: 10 + rand() * 150,
        pipeFittingEndCLength: 5 + rand() * 60,
      };
      const geom = createPipeFittingGeometry(fields, 32);
      const manifold = checkClosedManifold(geom);
      expect(manifold.ok, `seed iter ${i} (${type}) failed: ${JSON.stringify(manifold)}`).toBe(true);
      expect(meshVolume(geom)).toBeGreaterThan(0);
      geom.dispose();
    }
  });
});

describe("pipeFitting curved branch (Discussion #3230)", () => {
  it("leaves straight tee and wye unchanged when curvedBranch is off or missing", () => {
    for (const base of [
      { pipeFittingType: "tee" as const },
      { pipeFittingType: "wye" as const, pipeFittingAngle: 45 },
    ]) {
      const planMissing = pipeFittingPlan(base);
      const planOff = pipeFittingPlan({ ...base, pipeFittingCurvedBranch: false });
      expect(planMissing.curvedBranch).toBe(false);
      expect(planOff).toEqual(planMissing);

      const gMissing = createPipeFittingGeometry(base, 32);
      const gOff = createPipeFittingGeometry({ ...base, pipeFittingCurvedBranch: false }, 32);
      expect(Array.from(gOff.getAttribute("position").array)).toEqual(Array.from(gMissing.getAttribute("position").array));
      gMissing.dispose();
      gOff.dispose();
    }
  });

  it("switches wye angle between 90 deg (60..90) and 45 deg (30..60) when toggling curved branch", () => {
    const straight = makeShape({ pipeFittingType: "wye", pipeFittingAngle: 45 });
    const curvedPatch = pipeFittingResolvedPatch(straight, { pipeFittingCurvedBranch: true });
    expect(curvedPatch.pipeFittingCurvedBranch).toBe(true);
    expect(curvedPatch.pipeFittingAngle).toBe(90);

    const curved = { ...straight, ...curvedPatch };
    // Clamping range is 60..90 when curved
    expect(pipeFittingPlan({ ...curved, pipeFittingAngle: 45 }).angle).toBe(60);
    expect(pipeFittingPlan({ ...curved, pipeFittingAngle: 75 }).angle).toBe(75);
    expect(pipeFittingPlan({ ...curved, pipeFittingAngle: 110 }).angle).toBe(90);

    // Turning off restores 45 deg (30..60)
    const backPatch = pipeFittingResolvedPatch(curved, { pipeFittingCurvedBranch: false });
    expect(backPatch.pipeFittingCurvedBranch).toBeUndefined();
    expect(backPatch.pipeFittingAngle).toBe(45);

    // Switching straight -> curved -> straight -> curved stays consistent
    const back = { ...curved, ...backPatch };
    const curvedAgain = pipeFittingResolvedPatch(back, { pipeFittingCurvedBranch: true });
    expect(curvedAgain.pipeFittingAngle).toBe(90);
    expect(workplaneShapesEqual(curved, { ...back, ...curvedAgain })).toBe(true);
  });

  it("follows 1x body outer diameter for bend radius on curved tee/wye until customized", () => {
    const curvedTee = makeShape({ pipeFittingType: "tee", pipeFittingCurvedBranch: true, pipeFittingEndADiameter: 50, pipeFittingEndBDiameter: 50, pipeFittingEndCDiameter: 50 });
    expect(curvedTee.pipeFittingBendRadius).toBeUndefined();
    const grown = { ...curvedTee, ...pipeFittingResolvedPatch(curvedTee, { pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 100, pipeFittingEndCDiameter: 100 }) };
    const grownPlan = pipeFittingPlan(grown);
    expect(grownPlan.bendRadius).toBeCloseTo(grownPlan.limits.defaultBendRadius, 4);
    expect(grownPlan.bendRadius).toBeGreaterThan(95);

    const custom = { ...curvedTee, ...pipeFittingResolvedPatch(curvedTee, { pipeFittingBendRadius: 95 }) };
    expect(custom.pipeFittingBendRadius).toBe(95);
    const customGrown = { ...custom, ...pipeFittingResolvedPatch(custom, { pipeFittingEndCDiameter: 60 }) };
    expect(customGrown.pipeFittingBendRadius).toBe(95);
  });

  it("saves and reopens a curved wye at 90 deg in .lyl without clamping back to 60 deg", async () => {
    const curvedWye = makeShape({
      pipeFittingType: "wye",
      pipeFittingCurvedBranch: true,
      pipeFittingAngle: 90,
      pipeFittingBendRadius: 72,
      pipeFittingEndADiameter: 60,
      pipeFittingEndBDiameter: 50,
      pipeFittingEndCDiameter: 40,
    });
    const exported = await exportLylProject({
      projectName: "Curved Wye Test",
      shapes: [curvedWye],
      selectedIds: [],
      snapGrid: DEFAULT_SNAP_GRID,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      assets: [],
    });
    const loaded = await importLylProject(exported);
    expect(loaded.shapes.length).toBe(1);
    const reopened = loaded.shapes[0];
    expect(reopened.pipeFittingType).toBe("wye");
    expect(reopened.pipeFittingCurvedBranch).toBe(true);
    expect(reopened.pipeFittingAngle).toBe(90);
    expect(reopened.pipeFittingBendRadius).toBe(72);

    const defaults = shapeDefaultsFromShape(curvedWye, {});
    expect(defaults?.pipeFittingCurvedBranch).toBe(true);
    expect(pipeFittingPlan(defaults).angle).toBe(90);

    const curved75 = makeShape({ pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 75 });
    const defaults75 = shapeDefaultsFromShape(curved75, {});
    expect(defaults75?.pipeFittingCurvedBranch).toBe(true);
    expect(defaults75?.pipeFittingAngle).toBe(75);
  });

  it("keeps end A stationary when toggling curved branch or editing curve while rotated and mirrored", () => {
    const base: WorkplaneShape = {
      ...makeShape({ pipeFittingType: "tee", pipeFittingEndCLength: 25 }),
      x: 20,
      z: -10,
      rotation: 90,
      mirrorX: true,
    };
    const oldPlan = pipeFittingPlan(base);
    const patch = pipeFittingResolvedPatch(base, { pipeFittingCurvedBranch: true, pipeFittingBendRadius: 85 });
    const nextPlan = pipeFittingPlan({ ...base, ...patch });
    // Under rotation=90 and mirrorX=true, local +X maps to world +Z; end A world Z must stay constant
    const oldEndAZ = base.z + oldPlan.xOffset;
    const newEndAZ = (patch.z ?? base.z) + nextPlan.xOffset;
    expect(newEndAZ).toBeCloseTo(oldEndAZ, 4);
  });

  it("handles box resizing and scaling cleanly on curved tee and curved wye", () => {
    const curvedTee = makeShape({ pipeFittingType: "tee", pipeFittingCurvedBranch: true, pipeFittingEndALength: 25, pipeFittingEndBLength: 25, pipeFittingEndCLength: 25 });
    const widened = pipeFittingSizedPatch(curvedTee, { width: curvedTee.width + 18 });
    expect(widened.pipeFittingEndCLength).toBeCloseTo(43, 3);
    expect(widened.depth).toBeCloseTo(curvedTee.depth, 4);

    const taller = pipeFittingSizedPatch(curvedTee, { height: curvedTee.height + 20 });
    expect(taller.pipeFittingEndALength).toBeCloseTo(35, 3);
    expect(taller.pipeFittingEndBLength).toBeCloseTo(35, 3);

    const curvedWye = makeShape({ pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 75, pipeFittingEndALength: 25, pipeFittingEndBLength: 25, pipeFittingEndCLength: 25 });
    const scaled = pipeFittingScaledPatch(curvedWye, 1.15, 1.15, 1.15);
    expect(scaled.depth).toBeCloseTo(curvedWye.depth, 4);
    expect(scaled.pipeFittingEndCLength).toBeGreaterThan(25);
  });

  it("builds closed 2-manifold meshes with exact boxes and collision clearance across 30 seeded curved configs", () => {
    const explicit: PipeFittingFields[] = [
      { pipeFittingType: "tee", pipeFittingCurvedBranch: true },
      { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 90 },
      { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 60 },
      { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 60, pipeFittingBendRadius: 1, pipeFittingEndADiameter: 5, pipeFittingEndBDiameter: 5, pipeFittingEndCDiameter: 5, pipeFittingWall: 0.8 },
      { pipeFittingType: "tee", pipeFittingCurvedBranch: true, pipeFittingBendRadius: 999, pipeFittingEndADiameter: 40, pipeFittingEndBDiameter: 50, pipeFittingEndCDiameter: 80 },
      { pipeFittingType: "wye", pipeFittingCurvedBranch: true, pipeFittingAngle: 75, pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 80, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 50, pipeFittingEndCConnection: "spigot", pipeFittingEndCDiameter: 40 },
    ];
    let seed = 3230;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const conns = ["socket", "spigot"] as const;
    const cases: PipeFittingFields[] = [...explicit];
    for (let i = 0; i < 24; i += 1) {
      const type = i % 2 === 0 ? "tee" : "wye";
      cases.push({
        pipeFittingType: type,
        pipeFittingCurvedBranch: true,
        pipeFittingAngle: type === "wye" ? 60 + rand() * 30 : 90,
        pipeFittingBendRadius: 15 + rand() * 180,
        pipeFittingWall: 0.8 + rand() * 8,
        pipeFittingClearance: rand() * 1.5,
        pipeFittingEndAConnection: conns[Math.floor(rand() * 2)],
        pipeFittingEndADiameter: 12 + rand() * 120,
        pipeFittingEndALength: 5 + rand() * 50,
        pipeFittingEndBConnection: conns[Math.floor(rand() * 2)],
        pipeFittingEndBDiameter: 12 + rand() * 120,
        pipeFittingEndBLength: 5 + rand() * 50,
        pipeFittingEndCConnection: conns[Math.floor(rand() * 2)],
        pipeFittingEndCDiameter: 12 + rand() * 120,
        pipeFittingEndCLength: 5 + rand() * 50,
      });
    }

    for (let i = 0; i < cases.length; i += 1) {
      const fields = cases[i];
      const plan = pipeFittingPlan(fields);
      const geom = createPipeFittingGeometry(fields, 32);
      const manifold = checkClosedManifold(geom);
      expect(manifold.ok, `curved case ${i} failed: ${JSON.stringify(manifold)}`).toBe(true);
      expect(meshVolume(geom)).toBeGreaterThan(0);

      geom.computeBoundingBox();
      const box = geom.boundingBox!;
      const size = new THREE.Vector3();
      box.getSize(size);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
      expect(size.x).toBeCloseTo(plan.width, 0);
      expect(size.y).toBeCloseTo(plan.height, 0);
      expect(size.z).toBeCloseTo(plan.depth, 0);

      // Verify End C outer profile stays strictly clear of End B's widened socket (x > maxRB + 1 mm)
      const maxRB = Math.max(plan.bodyOuterRadius, plan.ends.b.rimOuterRadius);
      const sinOut = Math.sin(plan.angleRad);
      const cosOut = Math.cos(plan.angleRad);
      for (const pt of plan.ends.c.outerProfile) {
        const dist = plan.branchOutStraight + plan.ends.c.totalEndLength - pt.s;
        const xLeft = plan.bendEnd[0] + dist * sinOut - pt.r * cosOut;
        expect(xLeft).toBeGreaterThan(maxRB + 1.0);
      }
      geom.dispose();
    }
  });
});

describe("pipeFitting coupler (Discussion #3231)", () => {
  it("lists coupler after elbow while keeping elbow as default type", () => {
    expect(PIPE_FITTING_TYPES).toEqual(["elbow", "coupler", "tee", "wye", "cross", "doubleWye", "doubleElbow"]);
    expect(DEFAULT_PIPE_FITTING_TYPE).toBe("elbow");
    expect(DEFAULT_PIPE_FITTING_MIDDLE_LENGTH).toBe(0);
    expect(PIPE_FITTING_MIN_MIDDLE_LENGTH).toBe(0);
    expect(PIPE_FITTING_MAX_MIDDLE_LENGTH).toBe(200);
  });

  it("clamps middle length, shares one 45-deg middle stop at 0, and removes needless edges on equal radii", () => {
    expect(pipeFittingPlan({ pipeFittingType: "coupler", pipeFittingMiddleLength: -10 }).middleLength).toBe(0);
    expect(pipeFittingPlan({ pipeFittingType: "coupler", pipeFittingMiddleLength: 50 }).middleLength).toBe(50);
    expect(pipeFittingPlan({ pipeFittingType: "coupler", pipeFittingMiddleLength: 999 }).middleLength).toBe(200);

    // Two equal sockets at middleLength = 0: shared middle stop with 45-deg cones on both sides, no zero-width rings
    const eqSock = pipeFittingPlan({ pipeFittingType: "coupler", pipeFittingMiddleLength: 0 });
    expect(eqSock.activeEnds).toEqual(["a", "b"]);
    expect(eqSock.xOffset).toBe(0);
    expect(eqSock.width).toBeCloseTo(eqSock.depth, 4);
    const sockProf = couplerProfiles(eqSock);
    // Outer: bottom cyl -> 45-deg cone in -> 45-deg cone out -> top cyl (5 points, 4 segments)
    expect(sockProf.outerProfile.length).toBe(5);
    // Inner: socket A cyl -> 45-deg stop A -> single middle cylinder -> 45-deg stop B -> socket B cyl (6 points, 5 segments)
    expect(sockProf.innerProfile.length).toBe(6);
    const midCylLen = sockProf.innerProfile[3].s - sockProf.innerProfile[2].s;
    expect(midCylLen).toBeCloseTo(2 * eqSock.wall * (Math.SQRT2 - 1), 4);
    // Check 45-deg slopes on both inner stops
    expect(Math.abs(sockProf.innerProfile[2].r - sockProf.innerProfile[1].r)).toBeCloseTo(
      sockProf.innerProfile[2].s - sockProf.innerProfile[1].s,
      4,
    );
    expect(Math.abs(sockProf.innerProfile[4].r - sockProf.innerProfile[3].r)).toBeCloseTo(
      sockProf.innerProfile[4].s - sockProf.innerProfile[3].s,
      4,
    );

    // Two equal spigots: all outer & inner radii equal -> strictly 2 profile points each (zero extra steps/faces)
    for (const mid of [0, 50]) {
      const eqSpig = pipeFittingPlan({
        pipeFittingType: "coupler",
        pipeFittingEndAConnection: "spigot",
        pipeFittingEndBConnection: "spigot",
        pipeFittingEndADiameter: 50,
        pipeFittingEndBDiameter: 50,
        pipeFittingMiddleLength: mid,
      });
      const spigProf = couplerProfiles(eqSpig);
      expect(spigProf.outerProfile.length).toBe(2);
      expect(spigProf.innerProfile.length).toBe(2);
      expect(spigProf.outerProfile[1].s).toBeCloseTo(50 + mid, 4);
    }
  });

  it("resizes coupler ends proportionally on height changes while width, depth, and middle length stay fixed", () => {
    const coupler = makeShape({
      pipeFittingType: "coupler",
      pipeFittingEndALength: 20,
      pipeFittingEndBLength: 40,
      pipeFittingMiddleLength: 30,
    });

    // Width and depth change nothing
    const widened = pipeFittingSizedPatch(coupler, { width: coupler.width + 25 });
    expect(widened.width).toBeCloseTo(coupler.width, 4);
    expect(widened.depth).toBeCloseTo(coupler.depth, 4);
    expect(widened.pipeFittingEndALength).toBe(20);
    expect(widened.pipeFittingEndBLength).toBe(40);

    const deeper = pipeFittingSizedPatch(coupler, { depth: coupler.depth + 25 });
    expect(deeper.width).toBeCloseTo(coupler.width, 4);
    expect(deeper.depth).toBeCloseTo(coupler.depth, 4);
    expect(deeper.pipeFittingEndALength).toBe(20);
    expect(deeper.pipeFittingEndBLength).toBe(40);

    // Height grows A and B in 1:2 proportion while middleLength stays 30
    const taller = pipeFittingSizedPatch(coupler, { height: coupler.height + 30 });
    expect(taller.pipeFittingEndALength).toBeCloseTo(30, 3);
    expect(taller.pipeFittingEndBLength).toBeCloseTo(60, 3);
    expect(taller.height).toBeCloseTo(coupler.height + 30, 3);
    expect(taller.pipeFittingMiddleLength ?? coupler.pipeFittingMiddleLength).toBe(30);

    // Shrinking past one end's min lets the other end absorb the remainder (lenA=20, lenB=40, delta=-48 -> A=5, B=7)
    const shorter = pipeFittingSizedPatch(coupler, { height: coupler.height - 48 });
    expect(shorter.pipeFittingEndALength).toBeCloseTo(5, 3);
    expect(shorter.pipeFittingEndBLength).toBeCloseTo(7, 3);
    expect(shorter.height).toBeCloseTo(coupler.height - 48, 3);

    // Scaled patch never stretches diameter or width
    const scaled = pipeFittingScaledPatch(coupler, 1.3, 1.3, 1.2);
    expect(scaled.width).toBeCloseTo(coupler.width, 4);
    expect(scaled.depth).toBeCloseTo(coupler.depth, 4);
    expect(scaled.pipeFittingEndALength).toBeGreaterThan(20);
    expect(scaled.pipeFittingEndBLength).toBeGreaterThan(40);
  });

  it("keeps end A in place when coupler settings change and when switching between types", () => {
    const elbow: WorkplaneShape = {
      ...makeShape({
        pipeFittingType: "elbow",
        pipeFittingAngle: 45,
        pipeFittingBendRadius: 90,
        pipeFittingEndAConnection: "spigot",
        pipeFittingEndADiameter: 60,
        pipeFittingEndALength: 30,
        pipeFittingEndBConnection: "socket",
        pipeFittingEndBDiameter: 40,
        pipeFittingEndBLength: 20,
      }),
      x: 15,
      z: -10,
      rotation: 90,
    };

    // Switch elbow -> coupler -> elbow: keeps end A/B, angle, and custom bend radius
    const toCouplerPatch = pipeFittingResolvedPatch(elbow, { pipeFittingType: "coupler" });
    const asCoupler = { ...elbow, ...toCouplerPatch };
    expect(asCoupler.pipeFittingType).toBe("coupler");
    expect(asCoupler.pipeFittingEndAConnection).toBe("spigot");
    expect(asCoupler.pipeFittingEndADiameter).toBe(60);
    expect(asCoupler.pipeFittingEndALength).toBe(30);
    expect(asCoupler.pipeFittingEndBConnection).toBe("socket");
    expect(asCoupler.pipeFittingEndBDiameter).toBe(40);
    expect(asCoupler.pipeFittingEndBLength).toBe(20);
    expect(asCoupler.pipeFittingAngle).toBe(45);
    expect(asCoupler.pipeFittingBendRadius).toBe(90);

    // End A stays fixed on rotated switch
    const oldElbowPlan = pipeFittingPlan(elbow);
    const oldEndAZ = elbow.z - oldElbowPlan.xOffset; // rotation=90 maps local +X to world -Z
    const newEndAZ = asCoupler.z - pipeFittingPlan(asCoupler).xOffset;
    expect(newEndAZ).toBeCloseTo(oldEndAZ, 4);

    // Edit middleLength on coupler, then switch back to elbow and back to coupler
    const withMid = { ...asCoupler, ...pipeFittingResolvedPatch(asCoupler, { pipeFittingMiddleLength: 45 }) };
    expect(withMid.pipeFittingMiddleLength).toBe(45);
    const backToElbow = { ...withMid, ...pipeFittingResolvedPatch(withMid, { pipeFittingType: "elbow" }) };
    expect(backToElbow.pipeFittingAngle).toBe(45);
    expect(backToElbow.pipeFittingBendRadius).toBe(90);
    const backToCoupler = { ...backToElbow, ...pipeFittingResolvedPatch(backToElbow, { pipeFittingType: "coupler" }) };
    expect(backToCoupler.pipeFittingMiddleLength).toBe(45);

    // Switch curved wye -> coupler -> wye preserves curvedBranch, angle, bendRadius, and end C
    const wye = makeShape({
      pipeFittingType: "wye",
      pipeFittingCurvedBranch: true,
      pipeFittingAngle: 75,
      pipeFittingBendRadius: 95,
      pipeFittingEndCDiameter: 70,
      pipeFittingEndCLength: 35,
    });
    const wyeAsCoupler = { ...wye, ...pipeFittingResolvedPatch(wye, { pipeFittingType: "coupler" }) };
    const wyeBack = { ...wyeAsCoupler, ...pipeFittingResolvedPatch(wyeAsCoupler, { pipeFittingType: "wye" }) };
    expect(wyeBack.pipeFittingCurvedBranch).toBe(true);
    expect(wyeBack.pipeFittingAngle).toBe(75);
    expect(wyeBack.pipeFittingBendRadius).toBe(95);
    expect(wyeBack.pipeFittingEndCDiameter).toBe(70);
    expect(wyeBack.pipeFittingEndCLength).toBe(35);
  });

  it("saves, reopens, stores workspace defaults, and supports MCP create, update, and summary", async () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeFitting")!;
    validatePipeFittingMcpParams({ pipeFittingType: "coupler", pipeFittingEndAConnection: "socket", pipeFittingEndBConnection: "spigot" });
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "invalid" })).toThrow();

    // MCP create via shapeCatalog
    const created = makeShapeFromAsset(asset, { x: 0, z: 0 }, {
      pipeFittingType: "coupler",
      pipeFittingMiddleLength: 35,
      pipeFittingEndAConnection: "socket",
      pipeFittingEndADiameter: 80,
      pipeFittingEndALength: 30,
      pipeFittingEndBConnection: "spigot",
      pipeFittingEndBDiameter: 50,
      pipeFittingEndBLength: 20,
      pipeFittingWall: 3,
      pipeFittingClearance: 0.25,
    });
    expect(created.pipeFittingType).toBe("coupler");
    expect(created.pipeFittingMiddleLength).toBe(35);
    expect(created.pipeFittingAngle).toBeUndefined();
    expect(created.pipeFittingBendRadius).toBeUndefined();
    expect(created.pipeFittingEndCDiameter).toBeUndefined();

    // MCP summary reports coupler fields only (no angle, bendRadius, curvedBranch, or end C)
    const summary = mcpShapeSummary(created);
    const settings = summary.settings ?? {};
    expect(settings.pipeFittingType).toBe("coupler");
    expect(settings.pipeFittingMiddleLength).toBe(35);
    expect(settings.pipeFittingAngle).toBeUndefined();
    expect(settings.pipeFittingBendRadius).toBeUndefined();
    expect(settings.pipeFittingCurvedBranch).toBeUndefined();
    expect(settings.pipeFittingEndCDiameter).toBeUndefined();

    // MCP update: changing middleLength and height (proportionally) while ignoring width
    const mcpPatch = pipeFittingMcpUpdatePatch(
      created,
      { pipeFittingMiddleLength: 50, width: 200 },
      { pipeFittingMiddleLength: 50, width: 200 },
    );
    const updated = { ...created, ...mcpPatch };
    expect(updated.pipeFittingMiddleLength).toBe(50);
    expect(updated.width).toBeCloseTo(created.width, 4);

    // .lyl save & reopen round-trip
    const exported = await exportLylProject({
      projectName: "Coupler Roundtrip",
      shapes: [updated],
      selectedIds: [],
      snapGrid: DEFAULT_SNAP_GRID,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      assets: [],
    });
    const loaded = await importLylProject(exported);
    expect(loaded.shapes.length).toBe(1);
    const reopened = loaded.shapes[0];
    expect(reopened.pipeFittingType).toBe("coupler");
    expect(reopened.pipeFittingMiddleLength).toBe(50);
    expect(workplaneShapesEqual(updated, reopened)).toBe(true);

    // Workspace defaults capture coupler type and middleLength
    const defaults = shapeDefaultsFromShape(updated, {});
    expect(defaults?.pipeFittingType).toBe("coupler");
    expect(defaults?.pipeFittingMiddleLength).toBe(50);
  });

  it("builds closed 2-manifold meshes with exact boxes across all connection pairings, sizes, middle lengths, walls, and length limits", () => {
    const cases: Array<[string, PipeFittingFields]> = [
      ["equal sockets mid 0", { pipeFittingType: "coupler", pipeFittingMiddleLength: 0 }],
      ["equal sockets mid 50", { pipeFittingType: "coupler", pipeFittingMiddleLength: 50 }],
      ["equal spigots mid 0", { pipeFittingType: "coupler", pipeFittingEndAConnection: "spigot", pipeFittingEndBConnection: "spigot", pipeFittingMiddleLength: 0 }],
      ["equal spigots mid 50", { pipeFittingType: "coupler", pipeFittingEndAConnection: "spigot", pipeFittingEndBConnection: "spigot", pipeFittingMiddleLength: 50 }],
      ["extension socket A + spigot B mid 0", { pipeFittingType: "coupler", pipeFittingEndAConnection: "socket", pipeFittingEndBConnection: "spigot", pipeFittingMiddleLength: 0 }],
      ["extension spigot A + socket B mid 50", { pipeFittingType: "coupler", pipeFittingEndAConnection: "spigot", pipeFittingEndBConnection: "socket", pipeFittingMiddleLength: 50 }],
      ["reducer A > B sockets (120 -> 25) mid 0", { pipeFittingType: "coupler", pipeFittingEndADiameter: 120, pipeFittingEndBDiameter: 25, pipeFittingMiddleLength: 0 }],
      ["reducer B > A sockets (25 -> 120) mid 0", { pipeFittingType: "coupler", pipeFittingEndADiameter: 25, pipeFittingEndBDiameter: 120, pipeFittingMiddleLength: 0 }],
      ["reducer A > B spigots (120 -> 25) mid 50", { pipeFittingType: "coupler", pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 120, pipeFittingEndBConnection: "spigot", pipeFittingEndBDiameter: 25, pipeFittingMiddleLength: 50 }],
      ["reducer B > A mixed (25 spigot -> 120 socket)", { pipeFittingType: "coupler", pipeFittingEndAConnection: "spigot", pipeFittingEndADiameter: 25, pipeFittingEndBConnection: "socket", pipeFittingEndBDiameter: 120, pipeFittingMiddleLength: 0 }],
      ["extreme thin wall 0.8 mm + min lengths 5 mm", { pipeFittingType: "coupler", pipeFittingWall: 0.8, pipeFittingEndALength: 5, pipeFittingEndBLength: 5, pipeFittingMiddleLength: 0 }],
      ["extreme thick wall 12 mm + max lengths 200 mm", { pipeFittingType: "coupler", pipeFittingWall: 12, pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 60, pipeFittingEndALength: 200, pipeFittingEndBLength: 200, pipeFittingMiddleLength: 200 }],
    ];

    for (const [name, fields] of cases) {
      const plan = pipeFittingPlan(fields);
      const geom = createPipeFittingGeometry(fields, 48);
      const manifold = checkClosedManifold(geom);
      expect(manifold, `${name}: manifold`).toEqual({ ok: true, openEdges: 0, nonManifoldEdges: 0 });
      expect(meshVolume(geom), `${name}: vol`).toBeGreaterThan(0);

      geom.computeBoundingBox();
      const box = geom.boundingBox!;
      const size = new THREE.Vector3();
      box.getSize(size);
      expect(box.min.y, `${name}: min.y`).toBeCloseTo(0, 2);
      expect(size.x, `${name}: width`).toBeCloseTo(plan.width, 0);
      expect(size.y, `${name}: height`).toBeCloseTo(plan.height, 0);
      expect(size.z, `${name}: depth`).toBeCloseTo(plan.depth, 0);
      geom.dispose();
    }
  });
});
