import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { specialFieldsForShape } from "@/components/workplane/WorkspaceSettingsModal";
import {
  patchWithUniformHeightScale,
  resizeShapeFromFrameHandle,
  scaleSelectionItems,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { withOwnSizeScaled } from "@/lib/alignSize";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { setLanguage } from "@/lib/i18n";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { keptProportionsPatch } from "@/lib/scaleByPercent";
import { selectionSizeFields, selectionTakesSizes } from "@/lib/selectionSizes";
import { libraryShapeAssets, makeShapeFromAsset, shapeAssetDefaultDimensions, shapeAssetMenuLabel, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { searchShapeLibrary, SHAPE_LIBRARY_SECTIONS, shapeLibrarySections } from "@/lib/shapeLibrarySections";
import {
  createShelfConnectorGeometry,
  SHELF_CONNECTOR_MAX_ARM_LENGTH,
  SHELF_CONNECTOR_MAX_BASE,
  SHELF_CONNECTOR_MAX_BOARD,
  SHELF_CONNECTOR_MAX_CLEARANCE,
  SHELF_CONNECTOR_MAX_GRIP_DEPTH,
  SHELF_CONNECTOR_MAX_SCREW_HEAD,
  SHELF_CONNECTOR_MAX_SCREW_HOLE,
  SHELF_CONNECTOR_MAX_WALL,
  SHELF_CONNECTOR_MIN_ARM_LENGTH,
  SHELF_CONNECTOR_MIN_BASE,
  SHELF_CONNECTOR_MIN_BOARD,
  SHELF_CONNECTOR_MIN_COUNTERSINK_LAND,
  SHELF_CONNECTOR_MIN_GRIP_DEPTH,
  SHELF_CONNECTOR_MIN_SCREW_HOLE,
  SHELF_CONNECTOR_MIN_WALL,
  shelfConnectorChannelLoop,
  shelfConnectorCorner3dPlateLoop,
  shelfConnectorFieldsOf,
  shelfConnectorMcpUpdatePatch,
  shelfConnectorOuterLoop,
  shelfConnectorPlan,
  shelfConnectorResolvedPatch,
  shelfConnectorScaledPatch,
  shelfConnectorSizedPatch,
  validateShelfConnectorMcpParams,
  type ShelfConnectorAlign,
  type ShelfConnectorBrace,
  type ShelfConnectorFields,
  type ShelfConnectorType,
} from "@/lib/shelfConnector";
import { stepSourceForShape } from "@/lib/stepExport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, meshYawDegrees, mirrorSign, shapeSupportsTaper, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Welds vertices by quantized position and verifies every undirected edge is used by exactly 2 triangles in opposite directions. */
function checkClosedManifold(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const vertexMap = new Map<string, number>();
  const weld: number[] = [];
  let nextId = 0;
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    let id = vertexMap.get(key);
    if (id === undefined) {
      id = nextId++;
      vertexMap.set(key, id);
    }
    weld.push(id);
  }

  const directed = new Map<number, number>();
  const undirected = new Map<number, number>();
  const parent = Array.from({ length: nextId }, (_, i) => i);
  const findRoot = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    while (parent[x] !== r) {
      const next = parent[x];
      parent[x] = r;
      x = next;
    }
    return r;
  };
  const union = (u: number, v: number) => {
    const ru = findRoot(u);
    const rv = findRoot(v);
    if (ru !== rv) parent[ru] = rv;
  };
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  let signedVolume = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();

  for (let t = 0; t < triCount; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    cross.crossVectors(b, c);
    signedVolume += a.dot(cross) / 6;

    const verts = [weld[i0], weld[i1], weld[i2]];
    if (verts[0] === verts[1] || verts[1] === verts[2] || verts[2] === verts[0]) continue;
    for (let e = 0; e < 3; e += 1) {
      const u = verts[e];
      const v = verts[(e + 1) % 3];
      union(u, v);
      const dKey = u * nextId + v;
      directed.set(dKey, (directed.get(dKey) ?? 0) + 1);
      const uKey = u < v ? u * nextId + v : v * nextId + u;
      undirected.set(uKey, (undirected.get(uKey) ?? 0) + 1);
    }
  }

  let openEdges = 0;
  let nonManifoldEdges = 0;
  let flippedEdges = 0;
  for (const [, count] of undirected) {
    if (count === 1) openEdges += 1;
    else if (count !== 2) nonManifoldEdges += 1;
  }
  for (const [key, count] of directed) {
    const v = key % nextId;
    const u = (key - v) / nextId;
    if (count !== 1 || directed.get(v * nextId + u) !== 1) flippedEdges += 1;
  }

  const roots = new Set<number>();
  for (let i = 0; i < nextId; i += 1) roots.add(findRoot(i));

  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  return { openEdges, nonManifoldEdges, flippedEdges, shellCount: roots.size, signedVolume, box };
}

function makeConnector(fields: ShelfConnectorFields = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === "shelfConnector")!;
  return makeShapeFromAsset(asset, undefined, fields as Record<string, unknown>);
}

function worldNodePoint(shape: WorkplaneShape) {
  const plan = shelfConnectorPlan(shelfConnectorFieldsOf(shape));
  const p = new THREE.Vector3(
    plan.nodeX * mirrorSign(shape.mirrorX),
    0,
    plan.nodeZ * mirrorSign(shape.mirrorZ),
  ).applyEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
  return new THREE.Vector3(shape.x + p.x, (shape.elevation ?? 0) + p.y, shape.z + p.z);
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function verifyLoopContinuity(loop: ReturnType<typeof shelfConnectorOuterLoop>) {
  expect(loop.segments.length).toBeGreaterThanOrEqual(4);
  let cx = loop.x;
  let cz = loop.z;
  for (const seg of loop.segments) {
    if (seg.kind === "line") {
      expect(Math.hypot(seg.x - cx, seg.z - cz)).toBeGreaterThan(1e-7);
      cx = seg.x;
      cz = seg.z;
    } else if (seg.kind === "arc") {
      const sx = seg.cx + seg.rx * Math.cos(seg.start);
      const sz = seg.cz + seg.rz * Math.sin(seg.start);
      expect(Math.hypot(sx - cx, sz - cz)).toBeLessThan(1e-4);
      const ex = seg.cx + seg.rx * Math.cos(seg.end);
      const ez = seg.cz + seg.rz * Math.sin(seg.end);
      expect(Math.hypot(ex - seg.x, ez - seg.z)).toBeLessThan(1e-4);
      cx = seg.x;
      cz = seg.z;
    }
  }
  expect(Math.hypot(cx - loop.x, cz - loop.z)).toBeLessThan(1e-4);
}

describe("shelfConnector plan, defaults, limits and screw fit rules (Discussion #3181)", () => {
  it("resolves exact defaults and dimensions for all four types", () => {
    const corner = shelfConnectorPlan({});
    expect(corner.type).toBe("corner");
    expect(corner.boardThickness).toBe(18);
    expect(corner.clearance).toBe(0.4);
    expect(corner.armLength).toBe(30);
    expect(corner.gripDepth).toBe(25);
    expect(corner.wall).toBe(3);
    expect(corner.base).toBe(3);
    expect(corner.brace).toBe("rounded");
    expect(corner.braceSize).toBe(8);
    expect(corner.baseScrewsEnabled).toBe(true);
    expect(corner.sideScrewsEnabled).toBe(false);
    expect(corner.screwHole).toBe(3.5);
    expect(corner.screwHead).toBe(7);
    expect(corner.width).toBeCloseTo(18.4 + 6 + 30, 4);
    expect(corner.depth).toBeCloseTo(18.4 + 6 + 30, 4);
    expect(corner.totalHeight).toBeCloseTo(28, 4);
    expect(corner.baseScrews).toHaveLength(2);
    expect(corner.omittedBaseScrews).toHaveLength(0);

    const tPlan = shelfConnectorPlan({ shelfConnectorType: "t" });
    expect(tPlan.width).toBeCloseTo(18.4 + 6 + 60, 4);
    expect(tPlan.depth).toBeCloseTo(18.4 + 6 + 30, 4);
    expect(tPlan.baseScrews).toHaveLength(3);

    const crossPlan = shelfConnectorPlan({ shelfConnectorType: "cross" });
    expect(crossPlan.width).toBeCloseTo(18.4 + 6 + 60, 4);
    expect(crossPlan.depth).toBeCloseTo(18.4 + 6 + 60, 4);
    expect(crossPlan.baseScrews).toHaveLength(4);

    const straightPlan = shelfConnectorPlan({ shelfConnectorType: "straight" });
    expect(straightPlan.width).toBeCloseTo(60, 4);
    expect(straightPlan.depth).toBeCloseTo(18.4 + 6, 4);
    expect(straightPlan.brace).toBe("none");
    expect(straightPlan.braceSize).toBe(0);
    expect(straightPlan.baseScrews).toHaveLength(2);

    const c3Plan = shelfConnectorPlan({ shelfConnectorType: "corner3d" });
    expect(c3Plan.arms).toEqual(["bottom", "side", "back"]);
    expect(c3Plan.standOnCorner).toBe(true);
    expect(c3Plan.hasUnequalOpposite).toBe(false);
    expect(c3Plan.baseScrews).toHaveLength(0);
    expect(c3Plan.sideScrews).toHaveLength(0);
    expect(c3Plan.corner3d).toBeDefined();
    expect(c3Plan.corner3d!.screws).toHaveLength(0); // side screws default off
    // Foot plane is capped at d = 10w = 30 mm for defaults (since pocket limit is 46.6 mm),
    // giving a large ~779 mm^2 triangular foot and leaving >= w solid material to every pocket point.
    const c3 = c3Plan.corner3d!;
    expect(c3.footD).toBeCloseTo(10 * c3Plan.wall, 6);
    expect(c3.footArea).toBeCloseTo((Math.sqrt(3) / 2) * 30 * 30, 2);
    expect(c3.footArea).toBeGreaterThan(750);
    expect((c3Plan.wall + c3.by + c3.bz - c3.footD) / Math.sqrt(3)).toBeGreaterThanOrEqual(c3Plan.wall - 1e-6);
    // Engaged plates reach 2w + s_other + L = 6 + 18.4 + 30 = 54.4
    expect(c3.ex).toBeCloseTo(54.4, 4);
    expect(c3.ey).toBeCloseTo(54.4, 4);
    expect(c3.ez).toBeCloseTo(54.4, 4);

    // Pocket-limited foot (thin 6 mm boards, w = 3): exactly one wall stays between foot and closest pocket corner.
    const c3Thin = shelfConnectorPlan({
      shelfConnectorType: "corner3d",
      shelfConnectorBoardThickness: 6,
      shelfConnectorClearance: 0.4,
      shelfConnectorWall: 3,
      shelfConnectorArmLength: 20,
    });
    const t3 = c3Thin.corner3d!;
    expect(t3.footD).toBeLessThan(10 * c3Thin.wall);
    expect((c3Thin.wall + t3.by + t3.bz - t3.footD) / Math.sqrt(3)).toBeCloseTo(c3Thin.wall, 6);
    expect(t3.footArea).toBeCloseTo((Math.sqrt(3) / 2) * t3.footD * t3.footD, 2);

    // Clipped hexagonal foot when footD > ex, ey, ez (min board 3 mm, max wall 12 mm, min arm 8 mm):
    const c3Clipped = shelfConnectorPlan({
      shelfConnectorType: "corner3d",
      shelfConnectorBoardThickness: 3,
      shelfConnectorClearance: 0,
      shelfConnectorWall: 12,
      shelfConnectorArmLength: 8,
    });
    const cl3 = c3Clipped.corner3d!;
    expect(cl3.footD).toBeGreaterThan(cl3.ex);
    expect((c3Clipped.wall + cl3.by + cl3.bz - cl3.footD) / Math.sqrt(3)).toBeCloseTo(c3Clipped.wall, 6);
    expect(cl3.footArea).toBeCloseTo((Math.sqrt(3) / 2) * (cl3.footD ** 2 - 3 * (cl3.footD - cl3.ex) ** 2), 2);

    // 3D corner with board screws on, and omitted when straight far-corner bevel crowds the center
    const c3Screws = shelfConnectorPlan({ shelfConnectorType: "corner3d", shelfConnectorSideScrews: true });
    expect(c3Screws.corner3d!.screws).toHaveLength(3);
    expect(c3Screws.omittedSideScrews).toHaveLength(0);

    const c3Crowded = shelfConnectorPlan({
      shelfConnectorType: "corner3d",
      shelfConnectorArmLength: 20,
      shelfConnectorBrace: "straight",
      shelfConnectorBraceSize: 18,
      shelfConnectorSideScrews: true,
    });
    expect(c3Crowded.corner3d!.screws).toHaveLength(0);
    expect(c3Crowded.omittedSideScrews).toHaveLength(3);
    expect(c3Crowded.omittedSideScrews[0].armTooShort).toBe(true);
    expect(c3Crowded.omittedSideScrews[0].minArmLength).toBeGreaterThan(20);
  });

  it("clamps all parameters to limits and handles NaN/extreme inputs cleanly", () => {
    const clamped = shelfConnectorPlan({
      shelfConnectorBoardThickness: 999,
      shelfConnectorClearance: -5,
      shelfConnectorArmLength: 1,
      shelfConnectorGripDepth: 500,
      shelfConnectorWall: 0.2,
      shelfConnectorBase: 50,
      shelfConnectorBrace: "rounded",
      shelfConnectorBraceSize: 99,
      shelfConnectorScrewHole: 1,
      shelfConnectorScrewHead: 99,
    });
    expect(clamped.boardThickness).toBe(SHELF_CONNECTOR_MAX_BOARD);
    expect(clamped.clearance).toBe(0);
    expect(clamped.armLength).toBe(SHELF_CONNECTOR_MIN_ARM_LENGTH);
    expect(clamped.gripDepth).toBe(SHELF_CONNECTOR_MAX_GRIP_DEPTH);
    expect(clamped.wall).toBe(SHELF_CONNECTOR_MIN_WALL);
    expect(clamped.base).toBe(SHELF_CONNECTOR_MAX_BASE);
    expect(clamped.braceSize).toBe(SHELF_CONNECTOR_MIN_ARM_LENGTH);
    expect(clamped.screwHole).toBe(SHELF_CONNECTOR_MIN_SCREW_HOLE);
    expect(clamped.screwHead).toBe(SHELF_CONNECTOR_MAX_SCREW_HEAD);

    const nanPlan = shelfConnectorPlan({
      shelfConnectorBoardThickness: Number.NaN,
      shelfConnectorArmLength: Number.NaN,
      shelfConnectorGripDepth: Number.NaN,
      shelfConnectorWall: Number.NaN,
      shelfConnectorBase: Number.NaN,
      shelfConnectorClearance: Number.NaN,
      shelfConnectorBraceSize: Number.NaN,
      shelfConnectorScrewHole: Number.NaN,
      shelfConnectorScrewHead: Number.NaN,
    });
    expect(Number.isFinite(nanPlan.width)).toBe(true);
    expect(Number.isFinite(nanPlan.depth)).toBe(true);
    expect(Number.isFinite(nanPlan.totalHeight)).toBe(true);
  });

  it("limits countersink depth to leave at least 0.4 mm of base or wall and omits screws that do not fit with exact reasons", () => {
    // Thin base/wall (1.2 mm): countersink limited to 1.2 - 0.4 = 0.8 mm
    const thin = shelfConnectorPlan({
      shelfConnectorBase: 1.2,
      shelfConnectorWall: 1.2,
      shelfConnectorScrewHole: 3.5,
      shelfConnectorScrewHead: 7,
      shelfConnectorBaseScrews: true,
      shelfConnectorSideScrews: true,
    });
    expect(thin.baseScrewCountersinkDepth).toBeCloseTo(1.2 - SHELF_CONNECTOR_MIN_COUNTERSINK_LAND, 4);
    expect(thin.sideScrewCountersinkDepth).toBeCloseTo(1.2 - SHELF_CONNECTOR_MIN_COUNTERSINK_LAND, 4);
    expect(thin.baseScrewEffectiveHead).toBeCloseTo(3.5 + 1.6, 4);

    // Head = hole -> no countersink
    const straightHole = shelfConnectorPlan({
      shelfConnectorScrewHole: 4,
      shelfConnectorScrewHead: 4,
      shelfConnectorBaseScrews: true,
      shelfConnectorSideScrews: true,
    });
    expect(straightHole.baseScrewCountersinkDepth).toBe(0);
    expect(straightHole.sideScrewCountersinkDepth).toBe(0);

    // Thin board on one arm only (Right = 4 mm < 3.5 + 2 = 5.5 mm, Front = 18 mm)
    const partialBase = shelfConnectorPlan({
      shelfConnectorType: "corner",
      shelfConnectorPerArm: true,
      shelfConnectorBoardRight: 4,
      shelfConnectorBoardFront: 18,
      shelfConnectorBaseScrews: true,
    });
    expect(partialBase.baseScrews.map((s) => s.arm)).toEqual(["front"]);
    expect(partialBase.omittedBaseScrews).toHaveLength(1);
    expect(partialBase.omittedBaseScrews[0].arm).toBe("right");
    expect(partialBase.omittedBaseScrews[0].boardTooThin).toBe(true);
    expect(partialBase.omittedBaseScrews[0].minBoardThickness).toBeCloseTo(5.5, 2);

    // Short arm + small grip depth omits side screws and base screws with clear required minimums
    const tight = shelfConnectorPlan({
      shelfConnectorArmLength: 8,
      shelfConnectorGripDepth: 5,
      shelfConnectorBrace: "rounded",
      shelfConnectorBraceSize: 6,
      shelfConnectorBaseScrews: true,
      shelfConnectorSideScrews: true,
      shelfConnectorScrewHole: 3.5,
      shelfConnectorScrewHead: 7,
    });
    expect(tight.baseScrews).toHaveLength(0);
    expect(tight.omittedBaseScrews.every((o) => o.armTooShort && o.minArmLength === 9)).toBe(true);
    expect(tight.sideScrews).toHaveLength(0);
    expect(tight.omittedSideScrews.every((o) => o.gripTooSmall && o.armTooShort && o.minGripDepth === 9 && o.minArmLength === 15)).toBe(true);
  });

  it("shows alignment only when two opposite arms differ and makes T back face flush", () => {
    const cornerUnequal = shelfConnectorPlan({
      shelfConnectorType: "corner",
      shelfConnectorPerArm: true,
      shelfConnectorBoardRight: 18,
      shelfConnectorBoardFront: 12,
    });
    expect(cornerUnequal.hasUnequalOpposite).toBe(false);

    const tFlush = shelfConnectorPlan({
      shelfConnectorType: "t",
      shelfConnectorPerArm: true,
      shelfConnectorBoardLeft: 24,
      shelfConnectorBoardRight: 12,
      shelfConnectorBoardFront: 18,
      shelfConnectorAlign: "flush",
    });
    expect(tFlush.hasUnequalOpposite).toBe(true);
    // Flush back face: zL[0] === zR[0] (the -Z side away from the front stem).
    expect(tFlush.zL[0]).toBeCloseTo(tFlush.zR[0], 4);
    expect(tFlush.zL[1]).toBeGreaterThan(tFlush.zR[1]);
  });
});

describe("shelfConnector mesh watertightness, exact bounding box and random sweep", () => {
  const types: ShelfConnectorType[] = ["corner", "t", "cross", "straight", "corner3d"];
  const braces: ShelfConnectorBrace[] = ["none", "straight", "rounded"];

  const gridCases: Array<[string, ShelfConnectorFields]> = [];
  for (const type of types) {
    for (const brace of braces) {
      if (type === "straight" && brace !== "none") continue;
      if (type === "corner3d") {
        gridCases.push([`corner3d standing + ${brace} + no screws`, { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: brace, shelfConnectorSideScrews: false }]);
        gridCases.push([`corner3d standing + ${brace} + screws`, { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: brace, shelfConnectorSideScrews: true }]);
        gridCases.push([`corner3d axis-parallel + ${brace} + screws`, { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: false, shelfConnectorBrace: brace, shelfConnectorSideScrews: true }]);
        continue;
      }
      gridCases.push([`${type} + ${brace} + base`, { shelfConnectorType: type, shelfConnectorBrace: brace, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: false }]);
      gridCases.push([`${type} + ${brace} + both screws`, { shelfConnectorType: type, shelfConnectorBrace: brace, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }]);
      gridCases.push([`${type} + ${brace} + no screws`, { shelfConnectorType: type, shelfConnectorBrace: brace, shelfConnectorBaseScrews: false, shelfConnectorSideScrews: false }]);
    }
  }
  gridCases.push(
    ["T unequal centered", { shelfConnectorType: "t", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 24, shelfConnectorBoardRight: 12, shelfConnectorBoardFront: 18, shelfConnectorAlign: "centered", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["T unequal flush", { shelfConnectorType: "t", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 24, shelfConnectorBoardRight: 12, shelfConnectorBoardFront: 18, shelfConnectorAlign: "flush", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["Cross 4 unequal centered", { shelfConnectorType: "cross", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 32, shelfConnectorBoardRight: 10, shelfConnectorBoardFront: 28, shelfConnectorBoardBack: 12, shelfConnectorAlign: "centered", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["Cross 4 unequal flush extreme", { shelfConnectorType: "cross", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 60, shelfConnectorBoardRight: 3, shelfConnectorBoardFront: 60, shelfConnectorBoardBack: 3, shelfConnectorAlign: "flush", shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["Straight unequal flush", { shelfConnectorType: "straight", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 28, shelfConnectorBoardRight: 12, shelfConnectorAlign: "flush", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["Straight unequal w > L", { shelfConnectorType: "straight", shelfConnectorPerArm: true, shelfConnectorBoardLeft: 24, shelfConnectorBoardRight: 12, shelfConnectorAlign: "centered", shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["Brace equals arm length", { shelfConnectorType: "corner", shelfConnectorArmLength: 20, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 20, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["3D corner 3 unequal standing + screws", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorPerArm: true, shelfConnectorBoardBottom: 24, shelfConnectorBoardSide: 12, shelfConnectorBoardBack: 18, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorSideScrews: true }],
    ["3D corner 3 unequal axis-parallel + screws", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: false, shelfConnectorPerArm: true, shelfConnectorBoardBottom: 24, shelfConnectorBoardSide: 12, shelfConnectorBoardBack: 18, shelfConnectorBrace: "straight", shelfConnectorBraceSize: 10, shelfConnectorSideScrews: true }],
    ["3D corner w > L extreme (60/3/12, w=12, L=8)", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorPerArm: true, shelfConnectorBoardBottom: 60, shelfConnectorBoardSide: 3, shelfConnectorBoardBack: 12, shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorSideScrews: true }],
    ["3D corner clipped hexagon foot (board=3, w=12, L=8)", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBoardThickness: 3, shelfConnectorClearance: 0, shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8 }],
    ["3D corner brace equals arm length (straight)", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorArmLength: 20, shelfConnectorBrace: "straight", shelfConnectorBraceSize: 20, shelfConnectorSideScrews: true }],
    ["3D corner brace equals arm length (rounded)", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorArmLength: 20, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 20, shelfConnectorSideScrews: true }],
    ["3D corner straight holes (head = hole)", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorSideScrews: true, shelfConnectorScrewHole: 4, shelfConnectorScrewHead: 4 }],
    ["3D corner min limits", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBoardThickness: SHELF_CONNECTOR_MIN_BOARD, shelfConnectorClearance: 0, shelfConnectorArmLength: SHELF_CONNECTOR_MIN_ARM_LENGTH, shelfConnectorWall: SHELF_CONNECTOR_MIN_WALL, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 1, shelfConnectorSideScrews: true }],
    ["3D corner max limits", { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBoardThickness: SHELF_CONNECTOR_MAX_BOARD, shelfConnectorClearance: SHELF_CONNECTOR_MAX_CLEARANCE, shelfConnectorArmLength: SHELF_CONNECTOR_MAX_ARM_LENGTH, shelfConnectorWall: SHELF_CONNECTOR_MAX_WALL, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 50, shelfConnectorSideScrews: true, shelfConnectorScrewHole: SHELF_CONNECTOR_MAX_SCREW_HOLE, shelfConnectorScrewHead: SHELF_CONNECTOR_MAX_SCREW_HEAD }],
    ["Minimum all limits", { shelfConnectorType: "cross", shelfConnectorBoardThickness: SHELF_CONNECTOR_MIN_BOARD, shelfConnectorClearance: 0, shelfConnectorArmLength: SHELF_CONNECTOR_MIN_ARM_LENGTH, shelfConnectorGripDepth: SHELF_CONNECTOR_MIN_GRIP_DEPTH, shelfConnectorWall: SHELF_CONNECTOR_MIN_WALL, shelfConnectorBase: SHELF_CONNECTOR_MIN_BASE, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 1, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true }],
    ["Maximum all limits", { shelfConnectorType: "cross", shelfConnectorBoardThickness: SHELF_CONNECTOR_MAX_BOARD, shelfConnectorClearance: SHELF_CONNECTOR_MAX_CLEARANCE, shelfConnectorArmLength: SHELF_CONNECTOR_MAX_ARM_LENGTH, shelfConnectorGripDepth: SHELF_CONNECTOR_MAX_GRIP_DEPTH, shelfConnectorWall: SHELF_CONNECTOR_MAX_WALL, shelfConnectorBase: SHELF_CONNECTOR_MAX_BASE, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 50, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true, shelfConnectorScrewHole: SHELF_CONNECTOR_MAX_SCREW_HOLE, shelfConnectorScrewHead: SHELF_CONNECTOR_MAX_SCREW_HEAD }],
    ["Straight holes (head = hole)", { shelfConnectorType: "t", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true, shelfConnectorScrewHole: 4, shelfConnectorScrewHead: 4 }],
  );

  // Every case again with the heads inside the slots (Discussion #3263).
  gridCases.push(...gridCases.map(([name, fields]): [string, ShelfConnectorFields] => [`${name} + countersink inside`, { ...fields, shelfConnectorCountersinkInside: true }]));

  it("keeps a wide head inside the channel floor with the countersink inside", () => {
    const plan = shelfConnectorPlan({ shelfConnectorBoardThickness: 6, shelfConnectorClearance: 0, shelfConnectorScrewHole: 3.5, shelfConnectorScrewHead: 12, shelfConnectorBase: 8, shelfConnectorCountersinkInside: true });
    expect(plan.countersinkInside).toBe(true);
    expect(plan.baseScrews.length).toBeGreaterThan(0);
    for (const screw of plan.baseScrews) expect(screw.effectiveHead).toBeLessThanOrEqual(6 - 0.4 + 1e-6);
  });

  it("asks only for the arm the narrowed floor head needs, and reports no countersink choice without screws", () => {
    const short = shelfConnectorPlan({ shelfConnectorBoardThickness: 6, shelfConnectorClearance: 0, shelfConnectorBase: 12, shelfConnectorScrewHole: 3.5, shelfConnectorScrewHead: 16, shelfConnectorArmLength: 10, shelfConnectorCountersinkInside: true });
    expect(short.omittedBaseScrews).toHaveLength(0);
    expect(short.baseScrews.length).toBeGreaterThan(0);
    const bare = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "shelfConnector" || asset.kind === "shelfConnector")!, { x: 0, z: 0 });
    const summary = mcpShapeSummary({ ...bare, shelfConnectorBaseScrews: false, shelfConnectorSideScrews: false }) as Record<string, unknown>;
    expect(JSON.stringify(summary)).not.toContain("shelfConnectorCountersinkInside");
  });

  for (const [name, fields] of gridCases) {
    it(`${name}: closed two-manifold, positive volume, exact bounding box, continuous OCCT loops`, () => {
      const plan = shelfConnectorPlan(fields);
      if (plan.type === "corner3d") {
        const c3 = plan.corner3d!;
        verifyLoopContinuity(shelfConnectorCorner3dPlateLoop(c3.ex, c3.ey, plan.brace, plan.braceSize));
        verifyLoopContinuity(shelfConnectorCorner3dPlateLoop(c3.ey, c3.ez, plan.brace, plan.braceSize));
        verifyLoopContinuity(shelfConnectorCorner3dPlateLoop(c3.ez, c3.ex, plan.brace, plan.braceSize));
      } else {
        verifyLoopContinuity(shelfConnectorOuterLoop(plan));
        verifyLoopContinuity(shelfConnectorChannelLoop(plan, 1));
      }
      const geom = createShelfConnectorGeometry(fields);
      const check = checkClosedManifold(geom);
      geom.dispose();
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
      expect(check.shellCount).toBe(1);
      expect(check.signedVolume).toBeGreaterThan(0);
      expect(check.box.max.x - check.box.min.x).toBeCloseTo(plan.width, 3);
      expect(check.box.max.z - check.box.min.z).toBeCloseTo(plan.depth, 3);
      expect(check.box.min.y).toBeCloseTo(0, 3);
      expect(check.box.max.y).toBeCloseTo(plan.totalHeight, 3);
    });
  }

  it("3D corner standing on the corner has a planar foot at y = 0 and no downward face flatter than 45 degrees outside screw holes and the foot", () => {
    const configs: ShelfConnectorFields[] = [
      { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "none", shelfConnectorSideScrews: false },
      { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "straight", shelfConnectorBraceSize: 10, shelfConnectorSideScrews: true },
      { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 12, shelfConnectorSideScrews: true, shelfConnectorPerArm: true, shelfConnectorBoardBottom: 24, shelfConnectorBoardSide: 12, shelfConnectorBoardBack: 18 },
      { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBoardThickness: 6, shelfConnectorWall: 3, shelfConnectorArmLength: 20, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 6 },
      { shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBoardThickness: 3, shelfConnectorClearance: 0, shelfConnectorWall: 12, shelfConnectorArmLength: 8, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8 },
    ];
    for (const fields of configs) {
      const plan = shelfConnectorPlan(fields);
      const c3 = plan.corner3d!;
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
          const rMax = s.effectiveHead / 2 + 0.05;
          if (s.axis === "x") return Math.hypot(ly - s.u, lz - s.v) <= rMax;
          if (s.axis === "y") return Math.hypot(lz - s.u, lx - s.v) <= rMax;
          return Math.hypot(lx - s.u, ly - s.v) <= rMax;
        });

      const geom = createShelfConnectorGeometry(fields);
      const pos = geom.getAttribute("position");
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
      let footArea = 0;
      let minNonFootNy = 1;
      for (let t = 0; t < pos.count / 3; t += 1) {
        a.fromBufferAttribute(pos, t * 3);
        b.fromBufferAttribute(pos, t * 3 + 1);
        c.fromBufferAttribute(pos, t * 3 + 2);
        e1.subVectors(b, a);
        e2.subVectors(c, a);
        n.crossVectors(e1, e2);
        const area = n.length() / 2;
        if (area < 1e-8) continue;
        n.normalize();
        const atFoot = Math.abs(a.y) < 1e-3 && Math.abs(b.y) < 1e-3 && Math.abs(c.y) < 1e-3;
        if (atFoot) {
          expect(n.y).toBeCloseTo(-1, 4);
          footArea += area;
          continue;
        }
        const mx = (a.x + b.x + c.x) / 3;
        const my = (a.y + b.y + c.y) / 3;
        const mz = (a.z + b.z + c.z) / 3;
        const [lx, ly, lz] = toLocal(mx, my, mz);
        if (isInScrewHole(lx, ly, lz)) continue;
        minNonFootNy = Math.min(minNonFootNy, n.y);
      }
      geom.dispose();
      // Exact planar foot area matches the plan's footArea (triangular or clipped hexagonal) and is substantial.
      expect(footArea).toBeCloseTo(c3.footArea, 1);
      expect(footArea).toBeGreaterThan(400);
      // Every non-foot, non-hole downward face must be steeper than 45 degrees (ny >= -cos(45°), in fact -1/sqrt(3) = -0.5774).
      expect(minNonFootNy).toBeGreaterThan(-Math.SQRT1_2 + 0.05);
      expect(minNonFootNy).toBeGreaterThan(-1 / Math.sqrt(3) - 1e-3);
    }
  });

  it("produces closed two-manifold meshes with positive volume across 150 seeded random configurations (all 5 types)", () => {
    const rand = mulberry32(318101);
    const aligns: ShelfConnectorAlign[] = ["centered", "flush"];
    for (let i = 0; i < 150; i += 1) {
      const type = types[i % types.length];
      const perArm = rand() < 0.5;
      const hole = 2 + rand() * 6;
      const armLength = 8 + rand() * 80;
      const fields: ShelfConnectorFields = {
        shelfConnectorType: type,
        shelfConnectorBoardThickness: 3 + rand() * 57,
        shelfConnectorPerArm: perArm,
        ...(perArm ? {
          shelfConnectorBoardRight: 3 + rand() * 57,
          shelfConnectorBoardLeft: 3 + rand() * 57,
          shelfConnectorBoardFront: 3 + rand() * 57,
          shelfConnectorBoardBack: 3 + rand() * 57,
          shelfConnectorBoardBottom: 3 + rand() * 57,
          shelfConnectorBoardSide: 3 + rand() * 57,
        } : {}),
        shelfConnectorAlign: aligns[Math.floor(rand() * aligns.length)],
        shelfConnectorClearance: rand() * 2,
        shelfConnectorArmLength: armLength,
        shelfConnectorGripDepth: 5 + rand() * 80,
        shelfConnectorWall: 1.2 + rand() * 10.8,
        shelfConnectorBase: 1.2 + rand() * 10.8,
        shelfConnectorBrace: braces[Math.floor(rand() * braces.length)],
        shelfConnectorBraceSize: 1 + rand() * armLength,
        shelfConnectorBaseScrews: rand() < 0.7,
        shelfConnectorSideScrews: rand() < 0.7,
        shelfConnectorScrewHole: hole,
        shelfConnectorScrewHead: rand() < 0.25 ? hole : hole + rand() * (16 - hole),
        shelfConnectorStandOnCorner: rand() < 0.7,
      };
      const plan = shelfConnectorPlan(fields);
      if (plan.type === "corner3d") {
        const c3 = plan.corner3d!;
        verifyLoopContinuity(shelfConnectorCorner3dPlateLoop(c3.ex, c3.ey, plan.brace, plan.braceSize));
      } else {
        verifyLoopContinuity(shelfConnectorOuterLoop(plan));
        verifyLoopContinuity(shelfConnectorChannelLoop(plan, 1));
      }
      const geom = createShelfConnectorGeometry(fields);
      const check = checkClosedManifold(geom);
      geom.dispose();
      expect(check.openEdges, `case ${i}`).toBe(0);
      expect(check.nonManifoldEdges, `case ${i}`).toBe(0);
      expect(check.flippedEdges, `case ${i}`).toBe(0);
      expect(check.shellCount, `case ${i}`).toBe(1);
      expect(check.signedVolume, `case ${i}`).toBeGreaterThan(0);
      expect(check.box.max.x - check.box.min.x, `case ${i}`).toBeCloseTo(plan.width, 2);
      expect(check.box.max.z - check.box.min.z, `case ${i}`).toBeCloseTo(plan.depth, 2);
      expect(check.box.min.y, `case ${i}`).toBeCloseTo(0, 2);
      expect(check.box.max.y, `case ${i}`).toBeCloseTo(plan.totalHeight, 2);
    }
  });
});

describe("shelfConnector frame, resizing, node stability, mirroring, and scaling", () => {
  it("keeps the node fixed on the build plate when settings or type change (including rotated & mirrored)", () => {
    const start: WorkplaneShape = {
      ...makeConnector({ shelfConnectorType: "corner", shelfConnectorArmLength: 30 }),
      x: 20,
      z: -15,
      rotation: 35,
      mirrorX: true,
    };
    const node0 = worldNodePoint(start);

    const longer = { ...start, ...shelfConnectorResolvedPatch(start, { shelfConnectorArmLength: 55 }) };
    expect(worldNodePoint(longer).distanceTo(node0)).toBeLessThan(1e-3);

    const asT = { ...longer, ...shelfConnectorResolvedPatch(longer, { shelfConnectorType: "t" }) };
    expect(worldNodePoint(asT).distanceTo(node0)).toBeLessThan(1e-3);

    const asCross = { ...asT, ...shelfConnectorResolvedPatch(asT, { shelfConnectorType: "cross" }) };
    expect(worldNodePoint(asCross).distanceTo(node0)).toBeLessThan(1e-3);
  });

  it("changes only armLength on width/depth resize and only gripDepth on height resize without stretching board/wall/base/holes", () => {
    const corner = makeConnector({ shelfConnectorType: "corner", shelfConnectorBoardThickness: 18, shelfConnectorWall: 3, shelfConnectorBase: 3, shelfConnectorArmLength: 30, shelfConnectorGripDepth: 25 });
    const wider = shelfConnectorSizedPatch(corner, { width: corner.width + 20 });
    expect(wider.shelfConnectorArmLength).toBeCloseTo(50, 2);
    expect(wider.width).toBeCloseTo(corner.width + 20, 2);
    expect(wider.depth).toBeCloseTo(corner.depth + 20, 2);
    expect(wider.shelfConnectorBoardThickness).toBeUndefined();
    expect(wider.shelfConnectorWall).toBeUndefined();

    const taller = shelfConnectorSizedPatch(corner, { height: 43 });
    expect(taller.shelfConnectorGripDepth).toBeCloseTo(40, 2);
    expect(taller.height).toBeCloseTo(43, 2);
    expect(taller.shelfConnectorBase).toBeUndefined();

    // T: dragging width by +40 grows armLength by +20 so depth grows by +20
    const tShape = makeConnector({ shelfConnectorType: "t", shelfConnectorArmLength: 30 });
    const tWider = shelfConnectorSizedPatch(tShape, { width: tShape.width + 40 });
    expect(tWider.shelfConnectorArmLength).toBeCloseTo(50, 2);
    expect(tWider.depth).toBeCloseTo(tShape.depth + 20, 2);

    // Straight: dragging depth does not stretch board/wall
    const straight = makeConnector({ shelfConnectorType: "straight", shelfConnectorArmLength: 30 });
    const sDepth = shelfConnectorSizedPatch(straight, { depth: 80 });
    expect(sDepth.depth).toBeCloseTo(straight.depth, 3);
    expect(sDepth.shelfConnectorArmLength).toBeCloseTo(30, 3);

    // 3D corner (both standing and axis-parallel): dragging width, depth, OR height changes only armLength uniformly.
    for (const standOnCorner of [true, false]) {
      const c3 = makeConnector({ shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: standOnCorner, shelfConnectorArmLength: 30, shelfConnectorWall: 3, shelfConnectorBoardThickness: 18 });
      const byWidth = shelfConnectorSizedPatch(c3, { width: c3.width + 20 });
      expect(byWidth.shelfConnectorArmLength).toBeGreaterThan(30);
      expect(byWidth.width).toBeCloseTo(c3.width + 20, 2);
      expect(byWidth.depth).toBeGreaterThan(c3.depth);
      expect(byWidth.height).toBeGreaterThan(c3.height);
      expect(byWidth.shelfConnectorBoardThickness).toBeUndefined();
      expect(byWidth.shelfConnectorWall).toBeUndefined();

      const byHeight = shelfConnectorSizedPatch(c3, { height: c3.height + 15 });
      expect(byHeight.shelfConnectorArmLength).toBeGreaterThan(30);
      expect(byHeight.height).toBeCloseTo(c3.height + 15, 2);
      expect(byHeight.width).toBeGreaterThan(c3.width);
      expect(byHeight.depth).toBeGreaterThan(c3.depth);

      // Node stability when arm length or unequal thicknesses change
      const node0 = worldNodePoint(c3);
      const longer = { ...c3, ...shelfConnectorResolvedPatch(c3, { shelfConnectorArmLength: 55 }) };
      expect(worldNodePoint(longer).distanceTo(node0)).toBeLessThan(1e-3);
      const unequal = { ...longer, ...shelfConnectorResolvedPatch(longer, { shelfConnectorPerArm: true, shelfConnectorBoardBottom: 24, shelfConnectorBoardSide: 12, shelfConnectorBoardBack: 18 }) };
      expect(worldNodePoint(unequal).distanceTo(node0)).toBeLessThan(1e-3);
    }
  });

  it("scales height once on Shift+corner drag, Alt+Shift+corner drag, multi-select Shift drag, and typed proportional scale (all 5 types)", () => {
    for (const cfg of [
      { shelfConnectorType: "corner" as const },
      { shelfConnectorType: "t" as const },
      { shelfConnectorType: "cross" as const },
      { shelfConnectorType: "straight" as const },
      { shelfConnectorType: "corner3d" as const, shelfConnectorStandOnCorner: true },
      { shelfConnectorType: "corner3d" as const, shelfConnectorStandOnCorner: false },
    ]) {
      const sc = makeConnector({ ...cfg, shelfConnectorArmLength: 30, shelfConnectorGripDepth: 25, shelfConnectorBase: 3 });
      const frame = selectionFrameForShapes([sc], [sc.id])!;
      const anchor = new THREE.Vector3(-frame.width / 2, 0, -frame.depth / 2);
      const startPt = new THREE.Vector3(frame.width / 2, 0, frame.depth / 2);
      const endPt = anchor.clone().add(startPt.clone().sub(anchor).multiplyScalar(1.5));
      const drag: TransformDragState = {
        id: sc.id,
        ids: [sc.id],
        kind: "scale",
        handleKey: "corner-px-pz",
        rotationAxis: "y",
        pointerId: 1,
        startShape: sc,
        items: [{
          id: sc.id,
          startShape: sc,
          startCenter: frame.center.clone(),
          startFrameCenter: frame.center.clone(),
          startBounds: {
            min: new THREE.Vector3(-frame.width / 2, 0, -frame.depth / 2),
            max: new THREE.Vector3(frame.width / 2, frame.height, frame.depth / 2),
          },
        }],
        selectionFrame: frame,
        startScreenAngle: 0,
        startClientX: 0,
        startClientY: 0,
        scalePlaneY: 0,
        scaleSigns: { x: 1, z: 1 },
        scaleAnchorPoint: anchor,
        scaleStartPoint: startPt,
      };

      const is3d = cfg.shelfConnectorType === "corner3d";
      const expectedHeight = sc.height * 1.5;
      const shiftCorner = resizeShapeFromFrameHandle(drag, endPt, "corner-px-pz", true, false, 0, 500)!;
      expect(shiftCorner.height).toBeCloseTo(expectedHeight, 2);
      if (!is3d) expect(shiftCorner.shelfConnectorGripDepth).toBeCloseTo(expectedHeight - 3, 2);
      expect(shiftCorner.elevation ?? 0).toBeCloseTo(0, 2);

      // Non-Shift corner drag on corner3d also updates armLength and keeps height in sync with the solved plan.
      if (is3d) {
        const plainCorner = resizeShapeFromFrameHandle(drag, endPt, "corner-px-pz", false, false, 0, 500)!;
        const plainPlan = shelfConnectorPlan(shelfConnectorFieldsOf({ ...sc, ...plainCorner }));
        expect(plainCorner.width).toBeCloseTo(plainPlan.width, 2);
        expect(plainCorner.depth).toBeCloseTo(plainPlan.depth, 2);
        expect(plainCorner.height).toBeCloseTo(plainPlan.totalHeight, 2);
        expect(plainCorner.elevation ?? 0).toBeCloseTo(0, 2);
      }

      const altShiftCorner = resizeShapeFromFrameHandle(drag, startPt.clone().multiplyScalar(1.5), "corner-px-pz", true, true, 0, 500)!;
      expect(altShiftCorner.height).toBeCloseTo(expectedHeight, 2);
      expect((altShiftCorner.elevation ?? 0) + altShiftCorner.height! / 2).toBeCloseTo(sc.height / 2, 2);

      const second = { ...sc, id: `${sc.id}-2`, x: 120 };
      const multiFrame = selectionFrameForShapes([sc, second], [sc.id, second.id])!;
      const multiItems = [sc, second].map((s) => {
        const sf = selectionFrameForShapes([s], [s.id])!;
        return {
          id: s.id,
          startShape: s,
          startCenter: sf.center.clone(),
          startFrameCenter: sf.center.clone(),
          startBounds: {
            min: new THREE.Vector3(s.x - sf.width / 2, 0, s.z - sf.depth / 2),
            max: new THREE.Vector3(s.x + sf.width / 2, sf.height, s.z + sf.depth / 2),
          },
        };
      });
      const multiPatches = scaleSelectionItems(
        multiFrame,
        multiItems,
        { size: multiFrame.width * 1.5, scale: 1.5 },
        { size: multiFrame.depth * 1.5, scale: 1.5 },
        1.5,
        multiFrame.center.clone(),
        0,
        0,
        500,
      );
      const expectedMultiHeight = is3d
        ? shelfConnectorScaledPatch(sc, 1.5, 1.5, 1.5).height!
        : expectedHeight;
      expect(multiPatches[0].patch.height).toBeCloseTo(expectedMultiHeight, 2);
      expect(multiPatches[1].patch.height).toBeCloseTo(expectedMultiHeight, 2);

      const typedFollowers = keptProportionsPatch(sc, 1.5);
      const typedPatch = patchWithUniformHeightScale(sc, { ...typedFollowers, width: sc.width * 1.5 }, 1.5, 0, 0);
      expect(typedPatch.height).toBeCloseTo(expectedMultiHeight, 2);
      expect(typedPatch.elevation ?? 0).toBeCloseTo(0, 2);
    }
  });

  it("aligns box with clamped plan on withOwnSizeScaled and canonicalizeShape", () => {
    const sc = makeConnector({ shelfConnectorType: "t", shelfConnectorArmLength: 30 });
    const shrunk = withOwnSizeScaled(sc, "width", 0.1);
    const plan = shelfConnectorPlan(shelfConnectorFieldsOf(shrunk));
    expect(shrunk.width).toBeCloseTo(plan.width, 3);
    expect(shrunk.depth).toBeCloseTo(plan.depth, 3);
    expect(shrunk.height).toBeCloseTo(plan.totalHeight, 3);

    const mismatched: WorkplaneShape = { ...sc, width: 10, depth: 10, height: 2, shelfConnectorArmLength: 2 };
    const canonical = canonicalizeShape(mismatched);
    const cPlan = shelfConnectorPlan(shelfConnectorFieldsOf(canonical));
    expect(canonical.width).toBeCloseTo(cPlan.width, 4);
    expect(canonical.depth).toBeCloseTo(cPlan.depth, 4);
    expect(canonical.height).toBeCloseTo(cPlan.totalHeight, 4);

    // Percent scaling clamps armLength/gripDepth and keeps board/wall/base fixed
    const scaled = shelfConnectorScaledPatch(sc, 2, 2, 2);
    expect(scaled.shelfConnectorArmLength).toBeGreaterThan(30);
    expect(scaled.shelfConnectorGripDepth).toBeGreaterThan(25);
    expect(scaled.shelfConnectorBoardThickness).toBeUndefined();
    expect(scaled.shelfConnectorWall).toBeUndefined();
    expect(scaled.shelfConnectorBase).toBeUndefined();
  });
});

describe("shelfConnector wiring: STEP, lylProject, settings, multi-select, MCP, library, start-page isolation", () => {
  it("exports as exact enclosure, disables taper, supports hole mode, round-trips in .lyl (and lenient missing fields), and detects equality", async () => {
    const sc = makeConnector({
      shelfConnectorType: "t",
      shelfConnectorPerArm: true,
      shelfConnectorBoardLeft: 22,
      shelfConnectorBoardRight: 16,
      shelfConnectorBoardFront: 18,
      shelfConnectorAlign: "flush",
      shelfConnectorBrace: "straight",
      shelfConnectorBraceSize: 10,
      shelfConnectorBaseScrews: true,
      shelfConnectorSideScrews: true,
    });
    expect(stepSourceForShape(sc)).toBe("enclosure");
    expect(shapeSupportsTaper("shelfConnector")).toBe(false);
    expect(stepSourceForShape({ ...sc, hole: true })).toBe("enclosure");

    expect(workplaneShapesEqual(sc, { ...sc })).toBe(true);
    expect(workplaneShapesEqual(sc, { ...sc, shelfConnectorAlign: "centered" })).toBe(false);
    expect(workplaneShapesEqual(sc, { ...sc, shelfConnectorSideScrews: false })).toBe(false);

    const exported = await exportLylProject({
      projectName: "Shelf Test",
      shapes: [sc],
      selectedIds: [],
      snapGrid: DEFAULT_SNAP_GRID,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      assets: [],
    });
    const loaded = await importLylProject(exported);
    expect(loaded.shapes).toHaveLength(1);
    expect(loaded.shapes[0].kind).toBe("shelfConnector");
    expect(loaded.shapes[0].shelfConnectorType).toBe("t");
    expect(loaded.shapes[0].shelfConnectorAlign).toBe("flush");
    expect(loaded.shapes[0].shelfConnectorBoardLeft).toBe(22);
    expect(loaded.shapes[0].shelfConnectorSideScrews).toBe(true);

    // Lenient import: a minimal shelfConnector with missing optional fields in a .lyl archive loads cleanly.
    const archiveFiles = unzipSync(exported);
    const projectJson = JSON.parse(strFromU8(archiveFiles["project.json"]));
    const minimalDef = { ...projectJson.states[0].nodes[0].definition };
    for (const key of Object.keys(minimalDef)) {
      if (key.startsWith("shelfConnector")) delete minimalDef[key];
    }
    projectJson.states[0].nodes[0].definition = minimalDef;
    archiveFiles["project.json"] = strToU8(JSON.stringify(projectJson));
    const minimalLoaded = await importLylProject(zipSync(archiveFiles));
    expect(minimalLoaded.shapes[0].kind).toBe("shelfConnector");

    const defaults = shapeDefaultsFromShape(sc, {});
    expect(defaults?.shelfConnectorType).toBe("t");
    expect(defaults?.shelfConnectorAlign).toBe("flush");
    expect(defaults?.shelfConnectorSideScrews).toBe(true);
  });

  it("wires workspace settings, multi-select sizes, MCP summary & validation, and shape library placement/search", async () => {
    const custom = normalizeShapeCustomizations({
      shelfConnector: { shelfConnectorType: "cross", shelfConnectorBoardThickness: 16, shelfConnectorArmLength: 40, shelfConnectorSideScrews: true },
    }).shelfConnector!;
    expect(custom.shelfConnectorType).toBe("cross");
    expect(custom.shelfConnectorBoardThickness).toBe(16);
    expect(custom.shelfConnectorArmLength).toBe(40);
    expect(custom.shelfConnectorSideScrews).toBe(true);

    const fields = specialFieldsForShape("shelfConnector", shapeAssetDefaultDimensions("shelfConnector"), { shelfConnectorType: "straight" });
    expect(fields.map((f) => f.key)).not.toContain("shelfConnectorBrace");
    const cornerFields = specialFieldsForShape("shelfConnector", shapeAssetDefaultDimensions("shelfConnector"), { shelfConnectorType: "corner" });
    expect(cornerFields.map((f) => f.key)).toContain("shelfConnectorBrace");
    const corner3dFields = specialFieldsForShape("shelfConnector", shapeAssetDefaultDimensions("shelfConnector"), { shelfConnectorType: "corner3d" });
    expect(corner3dFields.map((f) => f.key)).toContain("shelfConnectorBrace");
    expect(corner3dFields.map((f) => f.key)).not.toContain("shelfConnectorGripDepth");
    expect(corner3dFields.map((f) => f.key)).not.toContain("shelfConnectorBase");

    // 3D corner round-trip, equality, and MCP summary/validation
    const c3 = makeConnector({
      shelfConnectorType: "corner3d",
      shelfConnectorPerArm: true,
      shelfConnectorBoardBottom: 24,
      shelfConnectorBoardSide: 12,
      shelfConnectorBoardBack: 18,
      shelfConnectorStandOnCorner: false,
      shelfConnectorSideScrews: true,
    });
    expect(workplaneShapesEqual(c3, { ...c3, shelfConnectorStandOnCorner: true })).toBe(false);
    expect(workplaneShapesEqual(c3, { ...c3, shelfConnectorBoardBottom: 20 })).toBe(false);
    const c3Export = await exportLylProject({
      projectName: "Shelf 3D Test",
      shapes: [c3],
      selectedIds: [],
      snapGrid: DEFAULT_SNAP_GRID,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      assets: [],
    });
    const c3Loaded = await importLylProject(c3Export);
    expect(c3Loaded.shapes[0].shelfConnectorType).toBe("corner3d");
    expect(c3Loaded.shapes[0].shelfConnectorBoardBottom).toBe(24);
    expect(c3Loaded.shapes[0].shelfConnectorBoardSide).toBe(12);
    expect(c3Loaded.shapes[0].shelfConnectorBoardBack).toBe(18);
    expect(c3Loaded.shapes[0].shelfConnectorStandOnCorner).toBe(false);

    const c3Summary = mcpShapeSummary(c3);
    expect(c3Summary.settings?.shelfConnectorType).toBe("corner3d");
    expect(c3Summary.settings?.shelfConnectorStandOnCorner).toBe(false);
    expect(c3Summary.settings?.shelfConnectorBoardBottom).toBe(24);
    expect(c3Summary.settings?.shelfConnectorBoardSide).toBe(12);
    expect(c3Summary.settings?.shelfConnectorBoardBack).toBe(18);
    expect(c3Summary.settings?.shelfConnectorGripDepth).toBeUndefined();
    expect(c3Summary.settings?.shelfConnectorBase).toBeUndefined();
    expect(c3Summary.settings?.shelfConnectorBaseScrews).toBeUndefined();

    // Multi-select
    const a = makeConnector({ shelfConnectorType: "corner", shelfConnectorBoardThickness: 18 });
    const b = makeConnector({ shelfConnectorType: "t", shelfConnectorBoardThickness: 16 });
    expect(selectionTakesSizes([a, b])).toBe(true);
    const shared = selectionSizeFields([
      [{ id: "shelfConnectorBoardThickness", label: "Board thickness", value: 18, min: 3, max: 60, onChange: () => {} } as never],
      [{ id: "shelfConnectorBoardThickness", label: "Board thickness", value: 16, min: 3, max: 60, onChange: () => {} } as never],
    ]);
    expect(shared).toHaveLength(1);
    expect(shared[0].mixed).toBe(true);

    // MCP validation & summary
    expect(() => validateShelfConnectorMcpParams({ shelfConnectorType: "cube" })).toThrow(/shelfConnectorType/);
    expect(() => validateShelfConnectorMcpParams({ shelfConnectorAlign: "left" })).toThrow(/shelfConnectorAlign/);
    expect(() => validateShelfConnectorMcpParams({ shelfConnectorBrace: "fillet" })).toThrow(/shelfConnectorBrace/);
    expect(() => validateShelfConnectorMcpParams({ shelfConnectorSideScrews: "yes" })).toThrow(/shelfConnectorSideScrews/);
    expect(() => validateShelfConnectorMcpParams({ shelfConnectorStandOnCorner: "true" })).toThrow(/shelfConnectorStandOnCorner/);

    const updated = shelfConnectorMcpUpdatePatch(a, { width: a.width + 15, height: 35 }, { width: a.width + 15, height: 35 });
    expect(updated.shelfConnectorArmLength).toBeCloseTo(45, 2);
    expect(updated.shelfConnectorGripDepth).toBeCloseTo(32, 2);

    const c3Updated = shelfConnectorMcpUpdatePatch(c3, { height: c3.height + 10 }, { height: c3.height + 10 });
    expect(c3Updated.shelfConnectorArmLength).toBeCloseTo(40, 2);

    const summary = mcpShapeSummary(a);
    expect(summary.settings?.shelfConnectorType).toBe("corner");
    expect(summary.settings?.shelfConnectorBoardThickness).toBe(18);
    expect(summary.settings?.shelfConnectorAlign).toBeUndefined();
    expect(summary.settings?.shelfConnectorBoardRight).toBeUndefined();

    // Shape library: placed right next to frenchCleat in wallSystem, searchable by keywords
    const wallSection = SHAPE_LIBRARY_SECTIONS.find((s) => s.id === "wallSystem")!;
    expect(wallSection.shapes.indexOf("shelfConnector")).toBe(wallSection.shapes.indexOf("frenchCleat") + 1);
    await setLanguage("en", false);
    const sections = shapeLibrarySections(libraryShapeAssets);
    const label = (s: (typeof libraryShapeAssets)[number]) => shapeAssetMenuLabel(s).replace(/\s+/g, " ");
    const find = (q: string) => searchShapeLibrary(sections, q, label).flatMap((sec) => sec.shapes.map((s) => s.id));
    expect(find("shelf corner")).toContain("shelfConnector");
    expect(find("3d corner")).toContain("shelfConnector");
    expect(find("bracket")).toContain("shelfConnector");
    expect(find("Regalverbinder")).toContain("shelfConnector");

    // Start page isolation: shelfConnectorSettings.ts must not import three.js
    const settingsSrc = readFileSync(resolve("apps/web/src/lib/shelfConnectorSettings.ts"), "utf8");
    expect(settingsSrc).not.toMatch(/from\s+["']three["']/);
  });
});
