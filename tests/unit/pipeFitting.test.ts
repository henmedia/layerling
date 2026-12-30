import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PIPE_FITTING_CLEARANCE,
  DEFAULT_PIPE_FITTING_DIAMETER,
  DEFAULT_PIPE_FITTING_ELBOW_ANGLE,
  DEFAULT_PIPE_FITTING_LENGTH,
  DEFAULT_PIPE_FITTING_WALL,
  PIPE_FITTING_MAX_CLEARANCE,
  PIPE_FITTING_MAX_DIAMETER,
  PIPE_FITTING_MAX_LENGTH,
  PIPE_FITTING_MAX_WALL,
  PIPE_FITTING_MIN_CLEARANCE,
  PIPE_FITTING_MIN_DIAMETER,
  PIPE_FITTING_MIN_LENGTH,
  PIPE_FITTING_MIN_WALL,
  pipeFittingAnchorKeepPatch,
  pipeFittingMcpUpdatePatch,
  pipeFittingMinSpigotDiameter,
  pipeFittingPlan,
  pipeFittingResolvedPatch,
  pipeFittingScaledPatch,
  pipeFittingSizedPatch,
  type PipeFittingFields,
} from "@/lib/pipeFittingPlan";
import { createPipeFittingGeometry, pipeFittingRadialSegments } from "@/lib/pipeFittingMesh";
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
