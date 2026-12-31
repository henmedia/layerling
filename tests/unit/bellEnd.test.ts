import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  bentTubeNaturalDimensions,
  bentTubeOuterBounds,
  bentTubeParameterPatch,
  bentTubeSelfIntersects,
  bentTubeSettings,
  buildBentTubeMesh,
  createBentTubeGeometry,
  createBentTubeSegmentGeometry,
  normalizedBentTubeFields,
} from "@/lib/bentTubeGeometry";
import { exactFilledCutterPlan } from "@/lib/cutLoosePieces";
import { groupOpensAsDrawn, splitBoreTube } from "@/lib/editorBooleans";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { meshForShape, transformMesh } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { pinnableBoreDiameter } from "@/lib/pinnedSizes";
import { pipeFittingPlan, type PipeFittingFields } from "@/lib/pipeFittingPlan";
import {
  bellTotalLength,
  buildSocketProfiles,
  DEFAULT_BELL_CLEARANCE,
  MIN_BELL_DEPTH,
  socketInnerDiameter,
  socketOuterDiameter,
} from "@/lib/pipeSocketMath";
import { fromPrinterPlay, printerPlayStart } from "@/lib/printerPlay";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { SELECTION_SIZE_IDS } from "@/lib/selectionSizes";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import {
  assertMcpBentTubeBellResult,
  assertMcpTubeBellResult,
  bentTubeBellPlanFromSettings,
  mcpTubeBellUpdatePatch,
  reconcileTubeBellPatch,
  tubeBellOuterWidth,
  tubeBellPlan,
  tubeBellTogglePatch,
  tubeBellValuePatch,
  tubeBoreMarkY,
  tubeHasActiveBell,
  tubePipeOuterDiameter,
  validateBellEndMcpParams,
} from "@/lib/tubeBell";
import { withOwnSizeScaled } from "@/lib/alignSize";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { selectionSizeFields } from "@/lib/selectionSizes";
import { getShapeProperties } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { createTubeBellGeometry } from "@/lib/tubeBellMesh";
import { isTubeWasher } from "@/lib/washerSizes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { workplaneShapesEqual, staysRoundWhenSized } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const TUBE_ASSET = toolbarShapeAssets.find((a) => a.kind === "tube")!;
const BENT_TUBE_ASSET = toolbarShapeAssets.find((a) => a.kind === "bentTube")!;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function checkTwoManifold(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const tris = idx ? idx.count / 3 : pos.count / 3;
  expect(tris).toBeGreaterThan(0);

  // Weld vertices on 1e-5 grid so creased-normal split vertices share edges
  const quant = (v: number) => Math.round(v * 1e5);
  const vertMap = new Map<string, number>();
  const welded: number[] = [];
  const getV = (rawIdx: number) => {
    const key = `${quant(pos.getX(rawIdx))},${quant(pos.getY(rawIdx))},${quant(pos.getZ(rawIdx))}`;
    let id = vertMap.get(key);
    if (id === undefined) {
      id = vertMap.size;
      vertMap.set(key, id);
    }
    return id;
  };

  const edgeCounts = new Map<string, number>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let signedVol = 0;

  for (let t = 0; t < tris; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const v0 = getV(i0);
    const v1 = getV(i1);
    const v2 = getV(i2);
    if (v0 === v1 || v1 === v2 || v2 === v0) continue;
    welded.push(v0, v1, v2);
    for (const [u, v] of [[v0, v1], [v1, v2], [v2, v0]]) {
      const k = `${u}->${v}`;
      edgeCounts.set(k, (edgeCounts.get(k) ?? 0) + 1);
    }
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    cross.crossVectors(b, c);
    signedVol += a.dot(cross) / 6;
  }

  for (const [key, count] of edgeCounts) {
    expect(count, `Duplicate directed edge ${key}`).toBe(1);
    const [u, v] = key.split("->");
    expect(edgeCounts.get(`${v}->${u}`), `Missing opposite edge for ${key}`).toBe(1);
  }
  expect(signedVol).toBeGreaterThan(0);
  return { volume: signedVol, triangles: tris };
}

describe("Shared socket math (pipeSocketMath.ts) & Pipe fitting consistency", () => {
  it("matches pipeFittingPlan socket geometry identically to tube bell socket for the same pipe OD", () => {
    const rng = mulberry32(322901);
    for (let i = 0; i < 40; i += 1) {
      const pipeOD = Math.round((12 + rng() * 120) * 10) / 10;
      const wall = Math.round((1 + rng() * 4) * 10) / 10;
      const clearance = Math.round((rng() * 1.5) * 100) / 100;
      const depth = Math.round((8 + rng() * 35) * 10) / 10;

      const fitting = pipeFittingPlan({
        pipeFittingType: "elbow",
        pipeFittingWall: wall,
        pipeFittingClearance: clearance,
        pipeFittingEndAConnection: "socket",
        pipeFittingEndADiameter: pipeOD,
        pipeFittingEndALength: depth,
        pipeFittingEndBDiameter: pipeOD,
        pipeFittingEndBLength: depth,
      });

      const tubeBase = makeShapeFromAsset(TUBE_ASSET, undefined, {
        width: pipeOD,
        depth: pipeOD,
        height: Math.max(60, depth * 3 + wall * 6),
        bevel: wall,
      });
      const toggled = { ...tubeBase, ...tubeBellTogglePatch(tubeBase, "start", clearance) };
      const withDepth = { ...toggled, ...tubeBellValuePatch(toggled, { bellDepth: depth }) };
      const bell = tubeBellPlan(withDepth);

      expect(bell.active).toBe(true);
      // Same pipe fits a pipe fitting's socket and a tube's bell identically
      expect(bell.bellInnerDiameter).toBeCloseTo(2 * fitting.ends.a.rimInnerRadius, 4);
      expect(bell.bellOuterDiameter).toBeCloseTo(2 * fitting.ends.a.rimOuterRadius, 4);
      expect(bell.outerProfile[1].s).toBeCloseTo(fitting.ends.a.outerProfile[1].s, 4);
      expect(bell.innerProfile[1].s).toBeCloseTo(fitting.ends.a.innerProfile[1].s, 4);
    }
  });

  it("produces deterministic pipeFittingPlan outputs across a seeded sweep", () => {
    const rng = mulberry32(3212);
    const types = ["elbow", "tee", "wye"] as const;
    const conns = ["socket", "spigot"] as const;
    for (let i = 0; i < 60; i += 1) {
      const fields: PipeFittingFields = {
        pipeFittingType: types[Math.floor(rng() * types.length)],
        pipeFittingAngle: 30 + rng() * 30,
        pipeFittingWall: 1 + rng() * 5,
        pipeFittingClearance: rng() * 1.2,
        pipeFittingEndAConnection: conns[Math.floor(rng() * 2)],
        pipeFittingEndADiameter: 20 + rng() * 100,
        pipeFittingEndALength: 10 + rng() * 40,
        pipeFittingEndBConnection: conns[Math.floor(rng() * 2)],
        pipeFittingEndBDiameter: 20 + rng() * 100,
        pipeFittingEndBLength: 10 + rng() * 40,
        pipeFittingEndCConnection: conns[Math.floor(rng() * 2)],
        pipeFittingEndCDiameter: 20 + rng() * 100,
        pipeFittingEndCLength: 10 + rng() * 40,
      };
      const plan = pipeFittingPlan(fields);
      expect(plan.width).toBeGreaterThan(0);
      expect(plan.height).toBeGreaterThan(0);
      expect(plan.depth).toBeGreaterThan(0);
      for (const id of plan.activeEnds) {
        const end = plan.ends[id];
        if (end.connection === "socket") {
          const direct = buildSocketProfiles({
            pipeOuterDiameter: end.diameter,
            depth: end.length,
            wall: plan.wall,
            clearance: plan.clearance,
            bodyInnerRadius: plan.bodyInnerRadius,
            stopLedge: end.stopLedge,
          });
          expect(end.outerProfile).toEqual(direct.outerProfile);
          expect(end.innerProfile).toEqual(direct.innerProfile);
        }
      }
    }
  });
});

describe("Part 1: Tube bell end (Discussion #3229)", () => {
  it("works on the first click on an untouched Tube from the library for Bottom, Top, and Both", () => {
    const fresh = makeShapeFromAsset(TUBE_ASSET, { x: 15, z: -10, elevation: 0 });
    expect(tubeHasActiveBell(fresh)).toBe(false);
    expect(tubePipeOuterDiameter(fresh)).toBe(20);

    for (const mode of ["start", "end", "both"] as const) {
      const patch = tubeBellTogglePatch(fresh, mode, 0.2);
      const next: WorkplaneShape = { ...fresh, ...patch };
      const plan = tubeBellPlan(next);
      expect(plan.active).toBe(true);
      expect(plan.effectiveBellEnd).toBe(mode);
      expect(plan.pipeOuterDiameter).toBeCloseTo(20, 4);
      expect(plan.pipeInnerDiameter).toBeCloseTo(12, 4);
      expect(plan.bellInnerDiameter).toBeCloseTo(20.4, 4);
      expect(plan.bellOuterDiameter).toBeCloseTo(28.4, 4);
      expect(next.width).toBeCloseTo(28.4, 4);
      expect(next.depth).toBeCloseTo(28.4, 4);
      expect(next.height).toBe(20);
      expect(next.x).toBe(15);
      expect(next.z).toBe(-10);
      expect(next.elevation).toBe(0);
      expect(plan.depth).toBeGreaterThanOrEqual(MIN_BELL_DEPTH);

      const geom = createTubeBellGeometry(next.height, plan, 32);
      checkTwoManifold(geom);
      geom.dispose();
    }
  });

  it("keeps pipe OD invariant across active <-> inactive transitions (profile, taper, twist, slope, washer)", () => {
    const fresh = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 30, depth: 30, height: 50, bevel: 3 });
    const withBell: WorkplaneShape = { ...fresh, ...tubeBellTogglePatch(fresh, "start", 0.25) };
    expect(tubeHasActiveBell(withBell)).toBe(true);
    expect(withBell.width).toBeCloseTo(36.5, 4);
    expect(tubePipeOuterDiameter(withBell)).toBeCloseTo(30, 4);
    expect(tubeBellOuterWidth(30, 3, 0.25, true)).toBeCloseTo(36.5, 4);
    expect(tubeBellOuterWidth(30, 3, 0.25, false)).toBeCloseTo(30, 4);

    // Activate twist -> bell pauses, width converts back to pipe OD (30)
    const twistedPatch = reconcileTubeBellPatch(withBell, { extrudeTwist: 45 });
    const twisted: WorkplaneShape = { ...withBell, ...twistedPatch };
    expect(tubeHasActiveBell(twisted)).toBe(false);
    expect(twisted.bellEnd).toBe("start"); // preserved, not lost
    expect(twisted.width).toBeCloseTo(30, 4);
    expect(twisted.depth).toBeCloseTo(30, 4);

    // Remove twist -> bell reactivates, width converts back to bell OD (36.5)
    const untwistedPatch = reconcileTubeBellPatch(twisted, { extrudeTwist: 0 });
    const untwisted: WorkplaneShape = { ...twisted, ...untwistedPatch };
    expect(tubeHasActiveBell(untwisted)).toBe(true);
    expect(untwisted.width).toBeCloseTo(36.5, 4);
    expect(tubePipeOuterDiameter(untwisted)).toBeCloseTo(30, 4);

    // Activate taper -> bell pauses, width converts back to 30
    const taperedPatch = reconcileTubeBellPatch(withBell, { taperTopWidth: 20, taperTopDepth: 20, taperBottomWidth: withBell.width, taperBottomDepth: withBell.depth });
    const tapered: WorkplaneShape = { ...withBell, ...taperedPatch };
    expect(tubeHasActiveBell(tapered)).toBe(false);
    expect(tapered.width).toBeCloseTo(30, 4);
    expect(tapered.taperBottomWidth).toBeCloseTo(30, 4);

    // Activate slope -> bell pauses, width converts back to 30
    const sloped: WorkplaneShape = { ...withBell, ...reconcileTubeBellPatch(withBell, { slopeEnd: 30 }) };
    expect(tubeHasActiveBell(sloped)).toBe(false);
    expect(sloped.width).toBeCloseTo(30, 4);

    // Switch inner profile to "none" -> bell pauses, width converts back to 30
    const solid: WorkplaneShape = { ...withBell, ...reconcileTubeBellPatch(withBell, { bentTubeInnerProfile: "none" }) };
    expect(tubeHasActiveBell(solid)).toBe(false);
    expect(solid.width).toBeCloseTo(30, 4);

    // Switch inner profile back to round -> bell reactivates
    const hollowAgain: WorkplaneShape = { ...solid, ...reconcileTubeBellPatch(solid, { bentTubeInnerProfile: undefined }) };
    expect(tubeHasActiveBell(hollowAgain)).toBe(true);
    expect(hollowAgain.width).toBeCloseTo(36.5, 4);
  });

  it("stays round on side handle pull, clamps min width/height, and integrates with groupOpensAsDrawn, pinnedSizes, washerSizes", () => {
    const fresh = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 30, depth: 30, height: 50, bevel: 3 });
    const bellTube: WorkplaneShape = { ...fresh, ...tubeBellTogglePatch(fresh, "start", 0.2) };
    expect(staysRoundWhenSized(bellTube)).toBe(true);
    expect(isTubeWasher(bellTube)).toBe(false);
    expect(pinnableBoreDiameter(bellTube)).toBeCloseTo(24, 4); // pipe ID = 30 - 2*3 = 24, NOT bell ID!

    // Side pull keeps round, wall & clearance fixed
    const pulled = { ...bellTube, ...pulleySizedPatch(bellTube, { width: 46.4 }) };
    expect(pulled.width).toBeCloseTo(46.4, 4);
    expect(pulled.depth).toBeCloseTo(46.4, 4);
    expect(tubePipeOuterDiameter(pulled)).toBeCloseTo(40, 4);
    expect(pulled.bevel).toBe(3);
    expect(pulled.bellClearance).toBe(0.2);

    // Height pull cannot crush the bell
    const squashed = { ...bellTube, ...pulleySizedPatch(bellTube, { height: 5 }) };
    const plan = tubeBellPlan(bellTube);
    expect(squashed.height).toBeGreaterThanOrEqual(plan.limits.minHeight - 1e-4);

    // Group scaling behaves like pipeFitting
    const group: WorkplaneShape = {
      ...fresh,
      id: "grp-1",
      width: 50,
      depth: 50,
      height: 50,
      groupedShapes: [bellTube],
    };
    expect(groupOpensAsDrawn(group)).toBe(false);
  });

  it("passes seeded random sweep for closed 2-manifold meshes (including low side counts) and real pipe fit", () => {
    const rng = mulberry32(322902);
    const modes = ["start", "end", "both"] as const;
    for (let i = 0; i < 30; i += 1) {
      const pipeOD = 12 + rng() * 80;
      const wall = 0.8 + rng() * Math.min(5, pipeOD * 0.25);
      const clearance = rng() * 1.5;
      const mode = modes[i % 3];
      const depth = 3 + rng() * 25;
      const minH = (mode === "both" ? 2 : 1) * bellTotalLength(depth, wall, clearance) + 2;
      const height = minH + rng() * 40;
      const sides = i < 6 ? 12 + i * 2 : 32 + Math.floor(rng() * 64);

      const base = makeShapeFromAsset(TUBE_ASSET, undefined, { width: pipeOD, depth: pipeOD, height, bevel: wall, sides });
      const withBell: WorkplaneShape = {
        ...base,
        ...tubeBellTogglePatch(base, mode, clearance),
      };
      const tuned: WorkplaneShape = { ...withBell, ...tubeBellValuePatch(withBell, { bellDepth: depth }) };
      const plan = tubeBellPlan(tuned);
      expect(plan.active).toBe(true);

      const geom = createTubeBellGeometry(tuned.height, plan, sides);
      checkTwoManifold(geom);

      // Verify real fit: inner wall at y = depth/2 has radius = pipeOD/2 + clearance,
      // and at y = depth + wall + clearance (end of 45-deg stop cone) has radius = pipeOD/2 - wall.
      expect(plan.bellInnerDiameter).toBeCloseTo(socketInnerDiameter(pipeOD, clearance), 3);
      expect(plan.bellOuterDiameter).toBeCloseTo(socketOuterDiameter(pipeOD, clearance, wall), 3);
      geom.dispose();
    }
  });

  it("cuts the wider bell bore when grouped with tubeBoreHole (also turned and mirrored)", () => {
    const base = makeShapeFromAsset(TUBE_ASSET, { x: 0, z: 0, elevation: 0 }, { width: 30, depth: 30, height: 60, bevel: 3 });
    const bellTube: WorkplaneShape = {
      ...base,
      ...tubeBellTogglePatch(base, "start", 0.3),
      tubeBoreHole: true,
      rotationX: 90,
      mirrorY: true,
    };
    const parts = splitBoreTube(bellTube);
    expect(parts.length).toBe(2);
    const [solid, bore] = parts;
    expect(solid.hole).toBeFalsy();
    expect(bore.hole).toBe(true);
    expect(solid.bellCut).toBeDefined();
    expect(bore.bellCut).toBeDefined();
    expect(solid.bellEnd).toBeUndefined();
    expect(bore.bellEnd).toBeUndefined();
    // Bore bell radius = pipeOD/2 + clearance = 15.3; plain bore radius = pipeOD/2 - wall = 12
    expect(bore.bellCut!.bellRadius).toBeCloseTo(15.3, 4);
    expect(bore.bellCut!.pipeRadius).toBeCloseTo(12, 4);
    expect(solid.bellCut!.bellRadius).toBeCloseTo(18.3, 4);
    expect(solid.bellCut!.pipeRadius).toBeCloseTo(15, 4);

    // Measure actual mesh radii in world space (note: rotationX: 90 tilts local +Y onto world +Z, mirrorY flips start bell to +Z end!)
    const boreMesh = meshForShape(bore);
    // Transform back to upright local space by testing an upright copy AND verifying the turned/mirrored copy has identical transformed bounds
    const uprightParts = splitBoreTube({ ...bellTube, rotationX: 0, mirrorY: false });
    const uprightBoreMesh = meshForShape(uprightParts[1]);
    let maxRInBell = 0;
    let maxRInPlain = 0;
    for (const [vx, vy, vz] of uprightBoreMesh.vertices) {
      const r = Math.hypot(vx, vz);
      if (vy < 10) maxRInBell = Math.max(maxRInBell, r);
      if (vy > 40) maxRInPlain = Math.max(maxRInPlain, r);
    }
    expect(maxRInBell).toBeCloseTo(15.3, 2);
    expect(maxRInPlain).toBeCloseTo(12, 2);
    // Turned & mirrored: bore axis runs along Z (centered at y = 30, z in [-30, +30]), bell is mirrored to z > 20
    let maxRTurnedBell = 0;
    let maxRTurnedPlain = 0;
    for (const [vx, vy, vz] of boreMesh.vertices) {
      const r = Math.hypot(vx, vy - 30);
      if (vz > 20) maxRTurnedBell = Math.max(maxRTurnedBell, r);
      if (vz < -10) maxRTurnedPlain = Math.max(maxRTurnedPlain, r);
    }
    expect(maxRTurnedBell).toBeCloseTo(15.3, 2);
    expect(maxRTurnedPlain).toBeCloseTo(12, 2);

    // Verify cutLoosePieces exactFilledCutterPlan preserves outer bellCut
    const filled = exactFilledCutterPlan(bellTube);
    expect(filled?.kind).toBe("shape");
    if (filled?.kind === "shape") {
      expect(filled.shape.bellCut?.bellRadius).toBeCloseTo(18.3, 4);
      expect(filled.shape.bellCut?.pipeRadius).toBeCloseTo(15, 4);
    }
  });
});

describe("Part 1: Bent Tube bell end (Discussion #3229)", () => {
  it("produces byte-identical meshes for bent tubes WITHOUT a bell across a seeded sweep", () => {
    const rng = mulberry32(322903);
    const profiles = ["round", "square", "hexagon", "octagon"] as const;
    for (let i = 0; i < 20; i += 1) {
      const profile = profiles[i % profiles.length];
      const size = 8 + Math.round(rng() * 25);
      const wall = 1 + Math.round(rng() * 20) / 10;
      const segments = [
        { length: 15 + rng() * 25, bendAngle: 45 + rng() * 90, bendRadius: size + 5 + rng() * 15, roll: (rng() - 0.5) * 180 },
        { length: 15 + rng() * 25, bendAngle: 0, bendRadius: size + 5, roll: 0 },
      ];
      const sA = bentTubeSettings({ bentTubeProfile: profile, bentTubeInnerProfile: profile, bentTubeSize: size, bentTubeWall: wall, bentTubeQuality: 24, bentTubeSegments: segments });
      const sB = bentTubeSettings({ bentTubeProfile: profile, bentTubeInnerProfile: profile, bentTubeSize: size, bentTubeWall: wall, bentTubeQuality: 24, bentTubeSegments: segments, bellEnd: "none" });
      expect(sA.bellEnd).toBeUndefined();
      expect(sB.bellEnd).toBeUndefined();
      const meshA = buildBentTubeMesh(sA);
      const meshB = buildBentTubeMesh(sB);
      expect(meshA.positions).toEqual(meshB.positions);
      expect(meshA.indices).toEqual(meshB.indices);
    }
  });

  it("works on the first click on an untouched Bent Tube from the library for Start, End, and Both", () => {
    const fresh = makeShapeFromAsset(BENT_TUBE_ASSET, { x: 10, z: 20, elevation: 0 });
    for (const mode of ["start", "end", "both"] as const) {
      const patch = bentTubeParameterPatch(fresh, { bellEnd: mode, bellDepth: 10, bellClearance: 0.2 });
      const next: WorkplaneShape = { ...fresh, ...patch };
      const plan = bentTubeBellPlanFromSettings(bentTubeSettings(next));
      expect(plan.active).toBe(true);
      expect(plan.effectiveBellEnd).toBe(mode);
      expect(plan.bellInnerDiameter).toBeCloseTo(10.4, 4);
      expect(plan.bellOuterDiameter).toBeCloseTo(13.4, 4);
      // Floor stays on build plate (elevation === 0), height grows to bell OD across top/bottom polygon flats (13.4 * cos(pi/32) = 13.335)
      expect(next.elevation).toBe(0);
      expect(next.height).toBeCloseTo(13.4 * Math.cos(Math.PI / 32), 2);

      const geom = createBentTubeGeometry({
        width: next.width,
        depth: next.depth,
        height: next.height,
        ...normalizedBentTubeFields(next),
      });
      checkTwoManifold(geom);
      geom.dispose();

      // Segment highlight sleeve includes the bell
      const segGeom = createBentTubeSegmentGeometry({
        width: next.width,
        depth: next.depth,
        height: next.height,
        ...normalizedBentTubeFields(next),
      }, mode === "end" ? 1 : 0);
      expect(segGeom).not.toBeNull();
      segGeom?.dispose();
    }
  });

  it("keeps start fixed in plan and floor unchanged when toggling bell (also rotated, mirrored, stretched)", () => {
    const fresh = makeShapeFromAsset(BENT_TUBE_ASSET, { x: 12, z: -8, elevation: 5 });
    const startPointWorld = (s: WorkplaneShape) => {
      const b = bentTubeOuterBounds(bentTubeSettings(s));
      const nat = bentTubeNaturalDimensions(s);
      const localStart: [number, number, number] = [
        (0 - (b.min[0] + b.max[0]) / 2) * (s.width / nat.width),
        (0 - b.min[1]) * (s.height / nat.height),
        (0 - (b.min[2] + b.max[2]) / 2) * (s.depth / nat.depth),
      ];
      return transformMesh({ name: "pt", vertices: [localStart], faces: [] }, s).vertices[0];
    };

    for (const pose of [
      {},
      { rotation: 45 },
      { mirrorX: true, rotation: 30 },
      { mirrorZ: true },
      { width: fresh.width * 1.25, depth: fresh.depth * 1.1 },
    ]) {
      const s: WorkplaneShape = { ...fresh, ...pose };
      const before = startPointWorld(s);
      const after: WorkplaneShape = { ...s, ...bentTubeParameterPatch(s, { bellEnd: "both", bellDepth: 10, bellClearance: 0.25 }) };
      const afterPt = startPointWorld(after);
      expect(afterPt[0]).toBeCloseTo(before[0], 2);
      expect(afterPt[2]).toBeCloseTo(before[2], 2);
      expect(after.elevation).toBe(5);
    }
  });

  it("detects bell self-intersection on a tight 180-deg U-turn", () => {
    // Plain pipe (size 10, radius 5) with bendRadius 5.2 -> legs 10.4 apart, clear by 0.4 mm -> no self-intersection.
    const base = {
      bentTubeProfile: "round" as const,
      bentTubeInnerProfile: "round" as const,
      bentTubeSize: 10,
      bentTubeWall: 2,
      bentTubeQuality: 24,
      bentTubeSegments: [
        { length: 20, bendAngle: 180, bendRadius: 5.5, roll: 0 },
        { length: 20, bendAngle: 0, bendRadius: 5.5, roll: 0 },
      ],
    };
    expect(bentTubeSelfIntersects(base)).toBe(false);
    // Adding a bell (bell outer radius = 5 + 2 + 0.2 = 7.2; 7.2 + 5 = 12.2 > 11.0) causes legs to collide!
    expect(bentTubeSelfIntersects({ ...base, bellEnd: "start", bellDepth: 10, bellClearance: 0.2 })).toBe(true);
  });

  it("splits bent tube with bell bore cleanly with tubeBoreHole (also rotated and mirrored)", () => {
    const fresh = makeShapeFromAsset(BENT_TUBE_ASSET, { x: 5, z: -3, elevation: 2 });
    const withBell: WorkplaneShape = {
      ...fresh,
      ...bentTubeParameterPatch(fresh, { bellEnd: "both", bellDepth: 10, bellClearance: 0.3 }),
      tubeBoreHole: true,
      rotation: 35,
      rotationX: 90,
      mirrorZ: true,
    };
    const parts = splitBoreTube(withBell);
    expect(parts.length).toBe(2);
    const [solid, bore] = parts;
    expect(solid.bellCut?.bellRadius).toBeCloseTo(6.8, 4); // 5 + 1.5 + 0.3
    expect(solid.bellCut?.pipeRadius).toBeCloseTo(5, 4);
    expect(bore.hole).toBe(true);
    expect(bore.bellCut?.bellRadius).toBeCloseTo(5.3, 4); // 5 + 0.3
    expect(bore.bellCut?.pipeRadius).toBeCloseTo(3.5, 4); // 5 - 1.5
    expect(solid.bellEnd).toBeUndefined();
    expect(bore.bellEnd).toBeUndefined();

    // Check bore mesh is closed 2-manifold
    const boreGeom = createBentTubeGeometry({
      width: bore.width,
      depth: bore.depth,
      height: bore.height,
      ...normalizedBentTubeFields(bore),
    });
    checkTwoManifold(boreGeom);
    boreGeom.dispose();

    // Check cutLoosePieces
    const filled = exactFilledCutterPlan(withBell);
    expect(filled?.kind).toBe("shape");
    if (filled?.kind === "shape") {
      expect(filled.shape.bellCut?.bellRadius).toBeCloseTo(6.8, 4);
    }
  });
});

describe("Wiring: settings, persistence, printer play, MCP, defaults, equality", () => {
  it("normalizes bellEnd settings and passes lylProject validation", async () => {
    const norm = normalizeShapeCustomizations({
      tube: { bellEnd: "start", bellDepth: 15, bellClearance: 0.25 },
      bentTube: { bellEnd: "both", bellDepth: 12, bellClearance: 0.3 },
    });
    expect(norm.tube?.bellEnd).toBe("start");
    expect(norm.tube?.bellDepth).toBe(15);
    expect(norm.tube?.bellClearance).toBe(0.25);
    expect(norm.bentTube?.bellEnd).toBe("both");

    expect(MCP_SHAPE_SETTING_KEYS).toContain("bellEnd");
    expect(MCP_SHAPE_SETTING_KEYS).toContain("bellDepth");
    expect(MCP_SHAPE_SETTING_KEYS).toContain("bellClearance");
    expect(SELECTION_SIZE_IDS.has("bellEnd")).toBe(true);
    expect(SELECTION_SIZE_IDS.has("bellDepth")).toBe(true);
    expect(SELECTION_SIZE_IDS.has("bellClearance")).toBe(true);

    expect(printerPlayStart("bellEnd.clearance", 0.25)).toBe(0.25);
    expect(fromPrinterPlay("bellEnd.clearance", 0.25, 0.25)).toBe(true);
    expect(() => validateBellEndMcpParams({ bellEnd: "invalid" })).toThrow();

    const base = makeShapeFromAsset(TUBE_ASSET);
    const bellTube: WorkplaneShape = { ...base, ...tubeBellTogglePatch(base, "start", DEFAULT_BELL_CLEARANCE) };
    expect(workplaneShapesEqual(base, bellTube)).toBe(false);
    const defaults = shapeDefaultsFromShape(bellTube);
    expect(defaults?.bellEnd).toBe("start");

    const summary = mcpShapeSummary(bellTube);
    expect(summary.settings?.bellEnd).toBe("start");
    expect(summary.settings?.bellClearance).toBeCloseTo(DEFAULT_BELL_CLEARANCE, 4);

    // Full .lyl project save + reopen roundtrip for Tube and Bent Tube with bell end
    const bentBase = makeShapeFromAsset(BENT_TUBE_ASSET);
    const bellBent: WorkplaneShape = { ...bentBase, ...bentTubeParameterPatch(bentBase, { bellEnd: "both", bellDepth: 10, bellClearance: 0.25 }) };
    const bytes = await exportLylProject({
      projectName: "Bell Test",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [bellTube, bellBent],
      history: [{ shapes: [bellTube, bellBent], selectedIds: [], label: "init" }],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const reopened = await importLylProject(bytes);
    const reopenedTube = reopened.shapes.find((s) => s.id === bellTube.id)!;
    const reopenedBent = reopened.shapes.find((s) => s.id === bellBent.id)!;
    expect(reopenedTube.bellEnd).toBe("start");
    expect(reopenedTube.bellDepth).toBe(bellTube.bellDepth);
    expect(reopenedTube.bellClearance).toBe(bellTube.bellClearance);
    expect(reopenedBent.bellEnd).toBe("both");
    expect(reopenedBent.bellDepth).toBe(10);
    expect(reopenedBent.bellClearance).toBe(0.25);
  });

  it("opens a .lyl file from a newer version with an unknown bellEnd name as no bell (Discussion #3229)", async () => {
    const baseTube = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 30, depth: 30, height: 50, bevel: 3 });
    const baseBent = makeShapeFromAsset(BENT_TUBE_ASSET);
    const futureTube = { ...baseTube, bellEnd: "futureFlange" as unknown as WorkplaneShape["bellEnd"], bellDepth: 15, bellClearance: 0.2 };
    const futureBent = { ...baseBent, bellEnd: "futureFlange" as unknown as WorkplaneShape["bellEnd"], bellDepth: 12, bellClearance: 0.25 };
    const bytes = await exportLylProject({
      projectName: "Future Bell Version",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [futureTube, futureBent],
      history: [{ shapes: [futureTube, futureBent], selectedIds: [], label: "init" }],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const reopened = await importLylProject(bytes);
    const openedTube = reopened.shapes.find((s) => s.id === futureTube.id)!;
    const openedBent = reopened.shapes.find((s) => s.id === futureBent.id)!;
    expect(tubeBellPlan(openedTube).active).toBe(false);
    expect(tubeBellPlan(openedTube).effectiveBellEnd).toBe("none");
    const bentFields = normalizedBentTubeFields(openedBent);
    const bentPlan = bentTubeBellPlanFromSettings({
      profile: bentFields.bentTubeProfile,
      innerProfile: bentFields.bentTubeInnerProfile,
      size: bentFields.bentTubeSize,
      wall: bentFields.bentTubeWall,
      segments: bentFields.bentTubeSegments,
      lidPlay: null,
      bellEnd: bentFields.bellEnd,
      bellDepth: bentFields.bellDepth,
      bellClearance: bentFields.bellClearance,
    });
    expect(bentPlan.active).toBe(false);
    expect(bentPlan.effectiveBellEnd).toBe("none");
  });
});

describe("Round 3 regressions: reconcile, MCP, scaling, proportion lock, equal sizes, alignSize, hints, bore mark", () => {
  const make40mmBellTube = () => {
    const plain = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 40, depth: 40, height: 50, bevel: 2 });
    return { plain, bell: { ...plain, ...tubeBellTogglePatch(plain, "start", 0.2) } as WorkplaneShape };
  };

  it("reconcileTubeBellPatch keeps pipe OD invariant across wall, clearance, no-room, no-bore, and never double-converts", () => {
    const { plain, bell } = make40mmBellTube();
    expect(bell.width).toBeCloseTo(44.4, 4);
    expect(tubePipeOuterDiameter(bell)).toBeCloseTo(40, 4);

    // Active -> Active with thicker wall: box grows to 48.4, pipe stays 40
    const wallPatch = reconcileTubeBellPatch(bell, { bevel: 4 });
    const thicker: WorkplaneShape = { ...bell, ...wallPatch };
    expect(thicker.width).toBeCloseTo(48.4, 4);
    expect(thicker.depth).toBeCloseTo(48.4, 4);
    expect(tubeBellPlan(thicker).active).toBe(true);
    expect(tubePipeOuterDiameter(thicker)).toBeCloseTo(40, 4);

    // Active -> Active with larger clearance without tubeBellValuePatch: box grows to 46.0, pipe stays 40
    const clearancePatch = reconcileTubeBellPatch(bell, { bellClearance: 1 });
    const looser: WorkplaneShape = { ...bell, ...clearancePatch };
    expect(looser.width).toBeCloseTo(46.0, 4);
    expect(tubeBellPlan(looser).active).toBe(true);
    expect(tubePipeOuterDiameter(looser)).toBeCloseTo(40, 4);

    // Active -> Inactive because wall leaves no bore ({ bevel: 20 }): box converts back to 40 (NOT 44.4!)
    const solidWallPatch = reconcileTubeBellPatch(bell, { bevel: 20 });
    const solidWall: WorkplaneShape = { ...bell, ...solidWallPatch };
    expect(tubeBellPlan(solidWall).active).toBe(false);
    expect(solidWall.width).toBeCloseTo(40, 4);
    expect(solidWall.depth).toBeCloseTo(40, 4);
    // Reducing wall back to 2 reactivates the bell and restores box 44.4, pipe 40
    const restoredFromWall: WorkplaneShape = { ...solidWall, ...reconcileTubeBellPatch(solidWall, { bevel: 2 }) };
    expect(tubeBellPlan(restoredFromWall).active).toBe(true);
    expect(restoredFromWall.width).toBeCloseTo(44.4, 4);
    expect(tubePipeOuterDiameter(restoredFromWall)).toBeCloseTo(40, 4);

    // Active -> Inactive because height leaves no room ({ height: 5 }): box converts back to 40 (NOT 44.4!)
    const shortPatch = reconcileTubeBellPatch(bell, { height: 5 });
    const shortTube: WorkplaneShape = { ...bell, ...shortPatch };
    expect(tubeBellPlan(shortTube).active).toBe(false);
    expect(shortTube.width).toBeCloseTo(40, 4);
    // Raising height back to 50 reactivates the bell and restores box 44.4, pipe 40
    const restoredFromHeight: WorkplaneShape = { ...shortTube, ...reconcileTubeBellPatch(shortTube, { height: 50 }) };
    expect(tubeBellPlan(restoredFromHeight).active).toBe(true);
    expect(restoredFromHeight.width).toBeCloseTo(44.4, 4);
    expect(tubePipeOuterDiameter(restoredFromHeight)).toBeCloseTo(40, 4);

    // Callers that already sized the box (toggle on, toggle off, value patch, panel wall edit) are NEVER double-converted
    const toggleOnReconciled = reconcileTubeBellPatch(plain, tubeBellTogglePatch(plain, "start", 0.2));
    expect(toggleOnReconciled.width).toBeCloseTo(44.4, 4);
    const toggleOffReconciled = reconcileTubeBellPatch(bell, tubeBellTogglePatch(bell, "none"));
    expect(toggleOffReconciled.width).toBeCloseTo(40, 4);
    const valuePatchReconciled = reconcileTubeBellPatch(bell, tubeBellValuePatch(bell, { bellClearance: 1 }));
    expect(valuePatchReconciled.width).toBeCloseTo(46.0, 4);
    const panelWallReconciled = reconcileTubeBellPatch(bell, { width: 48.4, depth: 48.4, size: 48.4, bevel: 4 });
    expect(panelWallReconciled.width).toBeCloseTo(48.4, 4);

    // Switching outer profile square -> round with stored bellEnd reactivates without shrinking pipe
    const square: WorkplaneShape = { ...bell, bentTubeProfile: "square", width: 40, depth: 40, size: 40 };
    const backToRound: WorkplaneShape = { ...square, ...reconcileTubeBellPatch(square, { bentTubeProfile: undefined, width: 40, depth: 40, size: 40, bevel: 2 }) };
    expect(tubeBellPlan(backToRound).active).toBe(true);
    expect(backToRound.width).toBeCloseTo(44.4, 4);
    expect(tubePipeOuterDiameter(backToRound)).toBeCloseTo(40, 4);
  });

  it("MCP update/create keeps pipe OD on wall/clearance changes and refuses wall or height that leaves no room", () => {
    const { plain, bell } = make40mmBellTube();
    const runMcpUpdate = (target: WorkplaneShape, params: Record<string, unknown>) => {
      const patch: Partial<WorkplaneShape> = {};
      if (typeof params.width === "number") patch.width = params.width;
      if (typeof params.depth === "number") patch.depth = params.depth;
      if (typeof params.height === "number") patch.height = params.height;
      if (typeof params.bevel === "number") patch.bevel = params.bevel;
      if (typeof params.extrudeTwist === "number") patch.extrudeTwist = params.extrudeTwist;
      Object.assign(patch, mcpTubeBellUpdatePatch(target, patch, params, 0.2));
      Object.assign(patch, reconcileTubeBellPatch(target, patch));
      const next: WorkplaneShape = { ...target, ...patch };
      assertMcpTubeBellResult(target, next, params);
      return next;
    };

    // Wall change keeps pipe 40, box 48.4
    const afterWall = runMcpUpdate(bell, { bevel: 4 });
    expect(afterWall.width).toBeCloseTo(48.4, 4);
    expect(tubePipeOuterDiameter(afterWall)).toBeCloseTo(40, 4);

    // Combined bellEnd + bevel change keeps pipe 40, box 48.4
    const afterEndAndWall = runMcpUpdate(bell, { bellEnd: "end", bevel: 4 });
    expect(afterEndAndWall.width).toBeCloseTo(48.4, 4);
    expect(tubePipeOuterDiameter(afterEndAndWall)).toBeCloseTo(40, 4);

    // Combined clearance + bevel change keeps pipe 40, box 50.0
    const afterClearanceAndWall = runMcpUpdate(bell, { bellClearance: 1, bevel: 4 });
    expect(afterClearanceAndWall.width).toBeCloseTo(50.0, 4);
    expect(tubePipeOuterDiameter(afterClearanceAndWall)).toBeCloseTo(40, 4);

    // Wall or height or width leaving no room is refused, never silently dropping the bell
    expect(() => runMcpUpdate(bell, { bevel: 20 })).toThrow(/no room|wall/i);
    expect(() => runMcpUpdate(bell, { height: 5 })).toThrow(/no room|height/i);
    expect(() => runMcpUpdate(bell, { width: 6, depth: 6 })).toThrow(/no room|diameter|wall/i);
    expect(() => runMcpUpdate({ ...plain, height: 9 }, { bellEnd: "both" })).toThrow(/no room|height/i);

    // Create with no room is refused
    const tooShort = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 44.4, depth: 44.4, height: 5, bevel: 2, bellEnd: "start", bellClearance: 0.2 });
    expect(() => assertMcpTubeBellResult(null, tooShort, { bellEnd: "start", height: 5 })).toThrow(/no room|height/i);

    // Turning bell off explicitly or making tube twisted is allowed and converts box back to pipe OD (40)
    const turnedOff = runMcpUpdate(bell, { bellEnd: "none" });
    expect(tubeBellPlan(turnedOff).active).toBe(false);
    expect(turnedOff.width).toBeCloseTo(40, 4);
    const twisted = runMcpUpdate(bell, { extrudeTwist: 45 });
    expect(tubeBellPlan(twisted).active).toBe(false);
    expect(twisted.width).toBeCloseTo(40, 4);

    // Bent tube MCP refuses straight end too short for bell
    const bentShort = bentTubeBellPlanFromSettings({
      profile: "round",
      innerProfile: "round",
      size: 20,
      wall: 2,
      segments: [{ length: 4, bendAngle: 90, bendRadius: 20, roll: 0 }, { length: 30, bendAngle: 0, bendRadius: 20, roll: 0 }],
      lidPlay: null,
      bellEnd: "start",
      bellDepth: 10,
      bellClearance: 0.2,
    });
    expect(() => assertMcpBentTubeBellResult(null, bentShort, { bellEnd: "start" })).toThrow(/no room|straight/i);
  });

  it("keeps bell active and clamped across percent scaling, proportion lock, equal sizes, and alignSize", () => {
    const { plain, bell } = make40mmBellTube();
    const bellPlan = tubeBellPlan(bell);

    // 1. Percent scaling down to 15% clamps height & width to minHeight/minBoxWidth, keeps bell active & bottom at elevation 0
    const scaledRes = scaleShapesByPercent([bell], 15, "each", () => 1000);
    expect(scaledRes.ok).toBe(true);
    if (scaledRes.ok) {
      const scaled: WorkplaneShape = { ...bell, ...scaledRes.patches[0].patch };
      expect(tubeBellPlan(scaled).active).toBe(true);
      expect(scaled.height).toBeGreaterThanOrEqual(bellPlan.limits.minHeight - 1e-4);
      expect(scaled.width).toBeGreaterThanOrEqual(bellPlan.limits.minBoxWidth - 1e-4);
      expect(scaled.elevation ?? 0).toBeCloseTo(0, 3);
    }

    // 2. Proportion lock: shrinking height on a tall slender bell tube clamps width >= minBoxWidth (never drops bell!)
    const tallBase = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 10, depth: 10, height: 100, bevel: 3 });
    const tallBell: WorkplaneShape = { ...tallBase, ...tubeBellTogglePatch(tallBase, "start", 0.2) };
    const tallPlan = tubeBellPlan(tallBell);
    const propHeightPatch = patchFromInspector(tallBell, { height: 20 }, { resizeAxis: "height" }, true, null);
    const afterPropHeight: WorkplaneShape = { ...tallBell, ...propHeightPatch };
    expect(tubeBellPlan(afterPropHeight).active).toBe(true);
    expect(afterPropHeight.width).toBeGreaterThanOrEqual(tallPlan.limits.minBoxWidth - 1e-4);

    // Proportion lock: toggling bell ON via patchFromInspector does not double-convert or change height
    const togglePropPatch = patchFromInspector(plain, tubeBellTogglePatch(plain, "start", 0.2), { angle: true }, true, null);
    expect(togglePropPatch.width).toBeCloseTo(44.4, 4);
    expect(togglePropPatch.height).toBeUndefined();

    // 3. Equal sizes (selectionSizeFields) across two tubes: changing thickness keeps pipe OD 40 on bell tube
    const updates: Array<{ id: string; patch: Partial<WorkplaneShape>; options?: unknown }> = [];
    const lists = [bell, plain].map((s) =>
      getShapeProperties(s, (patch, options) => updates.push({ id: s.id, patch, options }), DEFAULT_WORKPLANE_WORKSPACE),
    );
    const fields = selectionSizeFields(lists);
    const wallField = fields.find((f) => f.id === "thickness");
    expect(wallField && wallField.type === "range").toBe(true);
    if (wallField && wallField.type === "range") {
      wallField.apply(4);
    }
    const bellUpdate = updates.find((u) => u.id === bell.id)!;
    const bellAfterEqual: WorkplaneShape = { ...bell, ...patchFromInspector(bell, bellUpdate.patch, bellUpdate.options as never, false, null) };
    expect(tubeBellPlan(bellAfterEqual).active).toBe(true);
    expect(bellAfterEqual.width).toBeCloseTo(48.4, 4);
    expect(tubePipeOuterDiameter(bellAfterEqual)).toBeCloseTo(40, 4);

    // 4. alignSize (withOwnSizeScaled): shrinking height or width clamps cleanly and keeps bell active & round
    const alignedShort = withOwnSizeScaled(bell, "height", 0.1);
    expect(tubeBellPlan(alignedShort).active).toBe(true);
    expect(alignedShort.height).toBeGreaterThanOrEqual(bellPlan.limits.minHeight - 1e-4);
    const alignedNarrow = withOwnSizeScaled(bell, "width", 0.1);
    expect(tubeBellPlan(alignedNarrow).active).toBe(true);
    expect(alignedNarrow.width).toBeGreaterThanOrEqual(bellPlan.limits.minBoxWidth - 1e-4);
    expect(alignedNarrow.depth).toBeCloseTo(alignedNarrow.width, 4);
  });

  it("shows wall and clearance limit hints only when at the limit on Tube and Bent Tube", () => {
    // Tube: height 30, pipeOD 28.6, wall 2.5, bell end (depth 14.3 -> maxWall ~ 8.16, maxClearance < 2)
    const baseTube = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 28.6, depth: 28.6, height: 30, bevel: 2.5 });
    const bellTube: WorkplaneShape = { ...baseTube, ...tubeBellTogglePatch(baseTube, "end", 0.2) };
    const tubePlan = tubeBellPlan(bellTube);
    expect(tubePlan.limits.maxWall).toBeLessThan(20);
    const propsFar = getShapeProperties(bellTube, () => undefined, DEFAULT_WORKPLANE_WORKSPACE);
    const wallPropFar = propsFar.find((p) => p.id === "thickness") as { showHint?: boolean } | undefined;
    const clearPropFar = propsFar.find((p) => p.id === "bellClearance") as { showHint?: boolean } | undefined;
    expect(wallPropFar?.showHint).toBe(false);
    expect(clearPropFar?.showHint).toBe(false);

    // At the wall limit -> wall hint shows
    const atWallLimit: WorkplaneShape = {
      ...bellTube,
      bevel: tubePlan.limits.maxWall,
      width: tubeBellOuterWidth(tubePlan.pipeOuterDiameter, tubePlan.limits.maxWall, tubePlan.clearance, true),
      depth: tubeBellOuterWidth(tubePlan.pipeOuterDiameter, tubePlan.limits.maxWall, tubePlan.clearance, true),
    };
    const propsAtWall = getShapeProperties(atWallLimit, () => undefined, DEFAULT_WORKPLANE_WORKSPACE);
    expect((propsAtWall.find((p) => p.id === "thickness") as { showHint?: boolean } | undefined)?.showHint).toBe(true);

    // Short tube where maxClearance < 2: far below limit -> hidden; at limit -> shown
    const shortBase = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 28.6, depth: 28.6, height: 17, bevel: 2.5 });
    const shortBell: WorkplaneShape = { ...shortBase, ...tubeBellTogglePatch(shortBase, "end", 0.2) };
    const shortBellTight: WorkplaneShape = { ...shortBell, ...tubeBellValuePatch(shortBell, { bellDepth: 12.5 }) };
    const tightPlan = tubeBellPlan(shortBellTight);
    expect(tightPlan.limits.maxClearance).toBeLessThan(2);
    const propsClearFar = getShapeProperties(shortBellTight, () => undefined, DEFAULT_WORKPLANE_WORKSPACE);
    expect((propsClearFar.find((p) => p.id === "bellClearance") as { showHint?: boolean } | undefined)?.showHint).toBe(false);
    const atClearLimit: WorkplaneShape = { ...shortBellTight, ...tubeBellValuePatch(shortBellTight, { bellClearance: tightPlan.limits.maxClearance }) };
    const propsClearAt = getShapeProperties(atClearLimit, () => undefined, DEFAULT_WORKPLANE_WORKSPACE);
    expect((propsClearAt.find((p) => p.id === "bellClearance") as { showHint?: boolean } | undefined)?.showHint).toBe(true);

    // Bent tube: wall and clearance hints hidden far from limit, shown at limit
    const bentBase = makeShapeFromAsset(BENT_TUBE_ASSET);
    const bentBell: WorkplaneShape = {
      ...bentBase,
      ...bentTubeParameterPatch(bentBase, {
        bentTubeSize: 20,
        bentTubeWall: 2,
        bentTubeSegments: [
          { length: 20, bendAngle: 90, bendRadius: 20, roll: 0 },
          { length: 20, bendAngle: 0, bendRadius: 20, roll: 0 },
        ],
        bellEnd: "start",
        bellDepth: 15.5,
        bellClearance: 0.2,
      }),
    };
    const bentPropsFar = getShapeProperties(bentBell, () => undefined, DEFAULT_WORKPLANE_WORKSPACE);
    expect((bentPropsFar.find((p) => p.id === "bentTubeWall") as { showHint?: boolean } | undefined)?.showHint).toBe(false);
    expect((bentPropsFar.find((p) => p.id === "bellClearance") as { showHint?: boolean } | undefined)?.showHint).toBe(false);
    const bentFields = normalizedBentTubeFields(bentBell);
    const bentPlan = bentTubeBellPlanFromSettings({
      profile: bentFields.bentTubeProfile,
      innerProfile: bentFields.bentTubeInnerProfile,
      size: bentFields.bentTubeSize,
      wall: bentFields.bentTubeWall,
      segments: bentFields.bentTubeSegments,
      lidPlay: null,
      bellEnd: bentFields.bellEnd,
      bellDepth: bentFields.bellDepth,
      bellClearance: bentFields.bellClearance,
    });
    const bentAtWall: WorkplaneShape = { ...bentBell, ...bentTubeParameterPatch(bentBell, { bentTubeWall: bentPlan.limits.maxWall }) };
    expect((getShapeProperties(bentAtWall, () => undefined, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "bentTubeWall") as { showHint?: boolean } | undefined)?.showHint).toBe(true);
    const bentAtClear: WorkplaneShape = { ...bentBell, ...bentTubeParameterPatch(bentBell, { bellClearance: bentPlan.limits.maxClearance }) };
    expect((getShapeProperties(bentAtClear, () => undefined, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "bellClearance") as { showHint?: boolean } | undefined)?.showHint).toBe(true);
  });

  it("omits bore dimension at a bell rim while drawing it on a plain rim and keeping pinnableBoreDiameter on the pipe bore", () => {
    const base = makeShapeFromAsset(TUBE_ASSET, undefined, { width: 28.6, depth: 28.6, height: 50, bevel: 2.5 });
    const topBell: WorkplaneShape = { ...base, ...tubeBellTogglePatch(base, "end", 0.2) };
    const bottomBell: WorkplaneShape = { ...base, ...tubeBellTogglePatch(base, "start", 0.2) };
    const bothBell: WorkplaneShape = { ...base, ...tubeBellTogglePatch(base, "both", 0.2) };

    // Pinning keeps meaning the pipe's bore (23.60 mm) on all modes
    expect(pinnableBoreDiameter(topBell)).toBeCloseTo(23.6, 4);
    expect(pinnableBoreDiameter(bottomBell)).toBeCloseTo(23.6, 4);
    expect(pinnableBoreDiameter(bothBell)).toBeCloseTo(23.6, 4);

    // Bell on top: omitted from above (bell rim), drawn at minY from below (plain rim)
    expect(tubeBoreMarkY(topBell, -25, 25, false, true)).toBeNull();
    expect(tubeBoreMarkY(topBell, -25, 25, true, true)).toBeCloseTo(-25, 4);

    // Bell on bottom: drawn at maxY from above (plain rim), omitted from below (bell rim)
    expect(tubeBoreMarkY(bottomBell, -25, 25, false, true)).toBeCloseTo(25, 4);
    expect(tubeBoreMarkY(bottomBell, -25, 25, true, true)).toBeNull();

    // Bell on both: omitted at both bell rims
    expect(tubeBoreMarkY(bothBell, -25, 25, false, true)).toBeNull();
    expect(tubeBoreMarkY(bothBell, -25, 25, true, true)).toBeNull();

    // Flipped upside down (minIsLocalStart = false): topBell now has its plain rim on top and bell on bottom
    expect(tubeBoreMarkY(topBell, -25, 25, false, false)).toBeCloseTo(25, 4);
    expect(tubeBoreMarkY(topBell, -25, 25, true, false)).toBeNull();
  });
});
