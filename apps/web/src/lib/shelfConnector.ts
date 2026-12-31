import * as THREE from "three";
import type { CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";
import {
  DEFAULT_SHELF_CONNECTOR_ALIGN,
  DEFAULT_SHELF_CONNECTOR_ARM_LENGTH,
  DEFAULT_SHELF_CONNECTOR_BASE,
  DEFAULT_SHELF_CONNECTOR_BASE_SCREWS,
  DEFAULT_SHELF_CONNECTOR_BOARD,
  DEFAULT_SHELF_CONNECTOR_BRACE_SIZE,
  DEFAULT_SHELF_CONNECTOR_CLEARANCE,
  DEFAULT_SHELF_CONNECTOR_GRIP_DEPTH,
  DEFAULT_SHELF_CONNECTOR_PER_ARM,
  DEFAULT_SHELF_CONNECTOR_SCREW_HEAD,
  DEFAULT_SHELF_CONNECTOR_SCREW_HOLE,
  DEFAULT_SHELF_CONNECTOR_SIDE_SCREWS,
  DEFAULT_SHELF_CONNECTOR_STAND_ON_CORNER,
  DEFAULT_SHELF_CONNECTOR_WALL,
  SHELF_CONNECTOR_BASE_SCREW_BOARD_MARGIN,
  SHELF_CONNECTOR_KEYS,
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
  SHELF_CONNECTOR_MIN_BRACE_SIZE,
  SHELF_CONNECTOR_MIN_CLEARANCE,
  SHELF_CONNECTOR_MIN_COUNTERSINK_LAND,
  SHELF_CONNECTOR_MIN_GRIP_DEPTH,
  SHELF_CONNECTOR_MIN_SCREW_HOLE,
  SHELF_CONNECTOR_MIN_WALL,
  SHELF_CONNECTOR_SCREW_EDGE_MARGIN,
  isShelfConnectorAlign,
  isShelfConnectorBrace,
  isShelfConnectorType,
  normalizeShelfConnectorAlign,
  normalizeShelfConnectorBrace,
  normalizeShelfConnectorType,
  shelfConnectorArmsForType,
  validateShelfConnectorMcpParams,
  type ShelfConnectorAlign,
  type ShelfConnectorArm,
  type ShelfConnectorBrace,
  type ShelfConnectorFields,
  type ShelfConnectorType,
} from "@/lib/shelfConnectorSettings";
import type { WorkplaneShape } from "@/types/layerling";

export * from "@/lib/shelfConnectorSettings";

/*
 * Parametric shelf connector (Discussion #3181): joins wooden or MDF boards into a shelf unit.
 * Four layouts: corner (Right + Front), T (Left + Right + Front), cross (all 4 arms) and straight (Left + Right).
 * Lies flat with its closed base on y = 0 and open U-channels facing +Y so it prints without supports.
 *
 * Single source of truth: `shelfConnectorPlan` computes exact node-centred coordinates, bounding box,
 * outer footprint, channel union, wall islands, braces, and active/omitted screw holes. Both the
 * Three.js display mesh (`createShelfConnectorGeometry`) and the exact OCCT B-Rep solid
 * (`shelfConnectorSolid.ts`) build from the exact same plan.
 */

const round4 = (value: number) => Math.round(value * 10000) / 10000;
const ceil2 = (value: number) => Math.ceil(value * 100 - 1e-9) / 100;
// Local copies to avoid a circular import with workplaneShapes (which imports this module via pulleyGeometry).
const cleanNearZero = (value: number) => (Math.abs(value) < 0.005 ? 0 : value);
const mirrorSign = (value?: boolean) => (value ? -1 : 1);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const finite = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

type Pt2 = { x: number; z: number };
type Arc2 = { cx: number; cz: number; r: number; start: number; end: number; startPt: Pt2; endPt: Pt2 };
type PathItem = { kind: "point"; x: number; z: number } | { kind: "arc"; arc: Arc2 };

export type ShelfConnectorBaseScrew = {
  arm: ShelfConnectorArm;
  x: number;
  z: number;
  holeDiameter: number;
  effectiveHead: number;
  countersinkDepth: number;
};

export type ShelfConnectorSideWallHole = {
  /** Outward face coordinate (on X for front/back arms, on Z for left/right arms). */
  outerX: number;
  outerZ: number;
  /** Inner channel wall coordinate. */
  innerX: number;
  innerZ: number;
  /** Outward unit normal in XZ (pointing away from the wall into empty air). */
  nx: number;
  nz: number;
  /** Wall thickness at this hole. */
  wallThickness: number;
  /** Channel width of this arm (bounds inward overcut in OCCT). */
  channelWidth: number;
};

export type ShelfConnectorSideScrew = {
  arm: ShelfConnectorArm;
  y: number;
  holeDiameter: number;
  effectiveHead: number;
  countersinkDepth: number;
  walls: [ShelfConnectorSideWallHole, ShelfConnectorSideWallHole];
};

export type ShelfConnectorBaseScrewOmission = {
  arm: ShelfConnectorArm;
  armTooShort: boolean;
  boardTooThin: boolean;
  minArmLength: number;
  minBoardThickness: number;
};

export type ShelfConnectorSideScrewOmission = {
  arm: ShelfConnectorArm;
  gripTooSmall: boolean;
  armTooShort: boolean;
  minGripDepth: number;
  minArmLength: number;
};

export type ShelfConnectorCorner3dBoardAxis = "x" | "y" | "z";

export type ShelfConnectorCorner3dScrew = {
  arm: "side" | "bottom" | "back";
  axis: ShelfConnectorCorner3dBoardAxis;
  /** Center on the two in-plane axes (u, v) in cyclic order: x->(y,z), y->(z,x), z->(x,y). */
  u: number;
  v: number;
  holeDiameter: number;
  effectiveHead: number;
  countersinkDepth: number;
};

export type ShelfConnectorCorner3dPlan = {
  standOnCorner: boolean;
  /** Local slot widths s_i = board_i + clearance: x = side, y = bottom, z = back. */
  sx: number;
  sy: number;
  sz: number;
  /** Inner plate inner face coordinates: a_i = w + s_i. */
  ax: number;
  ay: number;
  az: number;
  /** Pocket back-wall / inner plate outer face coordinates: b_i = 2*w + s_i. */
  bx: number;
  by: number;
  bz: number;
  /** Far edge coordinates: E_i = 2*w + s_i + L. */
  ex: number;
  ey: number;
  ez: number;
  /** Foot plane constant d = min(10w, (5 - sqrt(3))*w + min(sy+sz, sx+sz, sx+sy)) in local x + y + z = d when standOnCorner is true, else 0. */
  footD: number;
  /** Exact planar area of the cut foot at Y = 0 in mm^2 when standOnCorner is true, else 0. */
  footArea: number;
  /** Row-major 3x4 rigid transform from local (x, y, z) to centred world (X, Y, Z) with bottom at Y = 0. */
  matrix12: readonly [
    number, number, number, number,
    number, number, number, number,
    number, number, number, number,
  ];
  /** Active board face screws (one per board, through outer and inner plate). */
  screws: ShelfConnectorCorner3dScrew[];
};

export type ShelfConnectorPlan = {
  type: ShelfConnectorType;
  arms: readonly ShelfConnectorArm[];
  boardThickness: number;
  perArm: boolean;
  armBoards: Record<ShelfConnectorArm, number>;
  armChannels: Record<ShelfConnectorArm, number>;
  hasUnequalOpposite: boolean;
  align: ShelfConnectorAlign;
  clearance: number;
  armLength: number;
  gripDepth: number;
  wall: number;
  base: number;
  brace: ShelfConnectorBrace;
  braceSize: number;
  baseScrewsEnabled: boolean;
  sideScrewsEnabled: boolean;
  screwHole: number;
  screwHead: number;
  standOnCorner: boolean;
  countersinkInside: boolean;
  baseScrewCountersinkDepth: number;
  baseScrewEffectiveHead: number;
  sideScrewCountersinkDepth: number;
  sideScrewEffectiveHead: number;
  /** Bounding box dimensions (width along X, depth along Z, totalHeight along Y). */
  width: number;
  depth: number;
  totalHeight: number;
  /** Node origin in final centred local coordinates (kept stationary when settings change). */
  nodeX: number;
  nodeZ: number;
  /** Node-frame channel spans (shifted into local centred coordinates). */
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  /** Node core width (cV + 2*wall for Corner/T/Cross, 0 for Straight) and depth (cH + 2*wall). */
  nodeSpanX: number;
  nodeSpanZ: number;
  /** Resolved per-arm channel bounds in centred local coordinates. */
  zL: [number, number];
  zR: [number, number];
  xF: [number, number];
  xB: [number, number];
  cH: number;
  cV: number;
  /** Active screw holes that fit cleanly. */
  baseScrews: ShelfConnectorBaseScrew[];
  sideScrews: ShelfConnectorSideScrew[];
  /** Omitted screw holes with reasons and minimum values that would fit. */
  omittedBaseScrews: ShelfConnectorBaseScrewOmission[];
  omittedSideScrews: ShelfConnectorSideScrewOmission[];
  /** Resolved 3D-corner-specific geometry and rigid transform (defined only when type === "corner3d"). */
  corner3d?: ShelfConnectorCorner3dPlan;
};

const INV_SQRT2 = Math.SQRT1_2;
const INV_SQRT3 = 1 / Math.sqrt(3);
const INV_SQRT6 = 1 / Math.sqrt(6);
const STAND_E1: readonly [number, number, number] = [INV_SQRT2, 0, -INV_SQRT2];
const STAND_E2: readonly [number, number, number] = [INV_SQRT3, INV_SQRT3, INV_SQRT3];
const STAND_E3: readonly [number, number, number] = [INV_SQRT6, -2 * INV_SQRT6, INV_SQRT6];

function corner3dFootPolygon(ex: number, ey: number, ez: number, d: number): Array<[number, number, number]> {
  if (d <= 1e-9) return [];
  const pts: Array<[number, number, number]> = [];
  if (d > ex + 1e-6) pts.push([ex, 0, d - ex], [ex, d - ex, 0]);
  else pts.push([d >= ex - 1e-6 ? ex : d, 0, 0]);
  if (d > ey + 1e-6) pts.push([d - ey, ey, 0], [0, ey, d - ey]);
  else pts.push([0, d >= ey - 1e-6 ? ey : d, 0]);
  if (d > ez + 1e-6) pts.push([0, d - ez, ez], [d - ez, 0, ez]);
  else pts.push([0, 0, d >= ez - 1e-6 ? ez : d]);
  return pts;
}

function maxDotCorner3dEngaged(
  n0: number,
  n1: number,
  bU: number,
  eU: number,
  bV: number,
  eV: number,
  brace: ShelfConnectorBrace,
  r: number,
  vn: number,
  vu: number,
  vv: number,
): number {
  const nMax = Math.max(vn * n0, vn * n1);
  let best = Math.max(vu * bU + vv * bV, vu * eU + vv * bV, vu * bU + vv * eV);
  if (brace === "none" || r <= 1e-9) {
    best = Math.max(best, vu * eU + vv * eV);
  } else {
    best = Math.max(best, vu * (eU - r) + vv * eV, vu * eU + vv * (eV - r));
    if (brace === "rounded" && vu > 0 && vv > 0) {
      const len = Math.hypot(vu, vv);
      const uStar = eU - r + (r * vu) / len;
      const vStar = eV - r + (r * vv) / len;
      best = Math.max(best, vu * uStar + vv * vStar);
    }
  }
  return nMax + best;
}

function maxDotCorner3dBody(
  w: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  ex: number,
  ey: number,
  ez: number,
  brace: ShelfConnectorBrace,
  r: number,
  footD: number,
  vx: number,
  vy: number,
  vz: number,
): number {
  let best = -Infinity;
  const visit = (x: number, y: number, z: number) => {
    const dot = vx * x + vy * y + vz * z;
    if (dot > best) best = dot;
  };
  for (const [x, y, z] of corner3dFootPolygon(ex, ey, ez, footD)) {
    visit(x, y, z);
  }
  const blocks: Array<[number, number, number]> = [
    [ex, by, bz],
    [bx, ey, bz],
    [bx, by, ez],
  ];
  for (const [mx, my, mz] of blocks) {
    for (const x of [0, mx]) {
      for (const y of [0, my]) {
        for (const z of [0, mz]) {
          if (x + y + z >= footD - 1e-9) visit(x, y, z);
        }
      }
    }
  }
  return Math.max(
    best,
    maxDotCorner3dEngaged(0, w, by, ey, bz, ez, brace, r, vx, vy, vz),
    maxDotCorner3dEngaged(ax, bx, by, ey, bz, ez, brace, r, vx, vy, vz),
    maxDotCorner3dEngaged(0, w, bz, ez, bx, ex, brace, r, vy, vz, vx),
    maxDotCorner3dEngaged(ay, by, bz, ez, bx, ex, brace, r, vy, vz, vx),
    maxDotCorner3dEngaged(0, w, bx, ex, by, ey, brace, r, vz, vx, vy),
    maxDotCorner3dEngaged(az, bz, bx, ex, by, ey, brace, r, vz, vx, vy),
  );
}

function shortestAngleDelta(from: number, to: number) {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function shelfConnectorPlan(fields: ShelfConnectorFields = {}): ShelfConnectorPlan {
  const type = normalizeShelfConnectorType(fields.shelfConnectorType);
  const arms = shelfConnectorArmsForType(type);
  const hasRight = arms.includes("right");
  const hasLeft = arms.includes("left");
  const hasFront = arms.includes("front");
  const hasBack = arms.includes("back");

  const boardThickness = round4(clamp(finite(fields.shelfConnectorBoardThickness, DEFAULT_SHELF_CONNECTOR_BOARD), SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD));
  const perArm = Boolean(fields.shelfConnectorPerArm ?? DEFAULT_SHELF_CONNECTOR_PER_ARM);
  const armBoard = (value: unknown) => round4(clamp(finite(value, boardThickness), SHELF_CONNECTOR_MIN_BOARD, SHELF_CONNECTOR_MAX_BOARD));

  const armBoards: Record<ShelfConnectorArm, number> = {
    right: perArm ? armBoard(fields.shelfConnectorBoardRight) : boardThickness,
    left: perArm ? armBoard(fields.shelfConnectorBoardLeft) : boardThickness,
    front: perArm ? armBoard(fields.shelfConnectorBoardFront) : boardThickness,
    back: perArm ? armBoard(fields.shelfConnectorBoardBack) : boardThickness,
    bottom: perArm ? armBoard(fields.shelfConnectorBoardBottom) : boardThickness,
    side: perArm ? armBoard(fields.shelfConnectorBoardSide) : boardThickness,
  };

  const hasUnequalOpposite =
    type !== "corner3d" && perArm && (
      (hasLeft && hasRight && Math.abs(armBoards.left - armBoards.right) > 1e-4)
      || (hasFront && hasBack && Math.abs(armBoards.front - armBoards.back) > 1e-4)
    );
  const align = hasUnequalOpposite ? normalizeShelfConnectorAlign(fields.shelfConnectorAlign) : DEFAULT_SHELF_CONNECTOR_ALIGN;

  const clearance = round4(clamp(finite(fields.shelfConnectorClearance, DEFAULT_SHELF_CONNECTOR_CLEARANCE), SHELF_CONNECTOR_MIN_CLEARANCE, SHELF_CONNECTOR_MAX_CLEARANCE));
  const armLength = round4(clamp(finite(fields.shelfConnectorArmLength, DEFAULT_SHELF_CONNECTOR_ARM_LENGTH), SHELF_CONNECTOR_MIN_ARM_LENGTH, SHELF_CONNECTOR_MAX_ARM_LENGTH));
  const gripDepth = round4(clamp(finite(fields.shelfConnectorGripDepth, DEFAULT_SHELF_CONNECTOR_GRIP_DEPTH), SHELF_CONNECTOR_MIN_GRIP_DEPTH, SHELF_CONNECTOR_MAX_GRIP_DEPTH));
  const wall = round4(clamp(finite(fields.shelfConnectorWall, DEFAULT_SHELF_CONNECTOR_WALL), SHELF_CONNECTOR_MIN_WALL, SHELF_CONNECTOR_MAX_WALL));
  const base = round4(clamp(finite(fields.shelfConnectorBase, DEFAULT_SHELF_CONNECTOR_BASE), SHELF_CONNECTOR_MIN_BASE, SHELF_CONNECTOR_MAX_BASE));

  const rawBrace = type === "straight" ? "none" : normalizeShelfConnectorBrace(fields.shelfConnectorBrace);
  const brace: ShelfConnectorBrace = rawBrace;
  const braceSize = brace === "none"
    ? 0
    : round4(clamp(finite(fields.shelfConnectorBraceSize, DEFAULT_SHELF_CONNECTOR_BRACE_SIZE), SHELF_CONNECTOR_MIN_BRACE_SIZE, armLength));

  const baseScrewsEnabled = fields.shelfConnectorBaseScrews ?? DEFAULT_SHELF_CONNECTOR_BASE_SCREWS;
  const sideScrewsEnabled = fields.shelfConnectorSideScrews ?? DEFAULT_SHELF_CONNECTOR_SIDE_SCREWS;
  const standOnCorner = fields.shelfConnectorStandOnCorner ?? DEFAULT_SHELF_CONNECTOR_STAND_ON_CORNER;
  const screwHole = round4(clamp(finite(fields.shelfConnectorScrewHole, DEFAULT_SHELF_CONNECTOR_SCREW_HOLE), SHELF_CONNECTOR_MIN_SCREW_HOLE, SHELF_CONNECTOR_MAX_SCREW_HOLE));
  const screwHead = round4(clamp(finite(fields.shelfConnectorScrewHead, DEFAULT_SHELF_CONNECTOR_SCREW_HEAD), screwHole, SHELF_CONNECTOR_MAX_SCREW_HEAD));

  // The heads sit flush in the faces the boards rest on (Discussion #3263) instead of the outer faces.
  const countersinkInside = Boolean(fields.shelfConnectorCountersinkInside);
  const desiredCsDepth = Math.max(0, (screwHead - screwHole) / 2);
  const baseScrewCountersinkDepth = round4(Math.min(desiredCsDepth, Math.max(0, base - SHELF_CONNECTOR_MIN_COUNTERSINK_LAND)));
  const baseScrewEffectiveHead = round4(screwHole + 2 * baseScrewCountersinkDepth);
  const sideScrewCountersinkDepth = round4(Math.min(desiredCsDepth, Math.max(0, wall - SHELF_CONNECTOR_MIN_COUNTERSINK_LAND)));
  const sideScrewEffectiveHead = round4(screwHole + 2 * sideScrewCountersinkDepth);

  const armChannels: Record<ShelfConnectorArm, number> = {
    right: round4(armBoards.right + clearance),
    left: round4(armBoards.left + clearance),
    front: round4(armBoards.front + clearance),
    back: round4(armBoards.back + clearance),
    bottom: round4(armBoards.bottom + clearance),
    side: round4(armBoards.side + clearance),
  };
  const insideBaseDepth = (arm: ShelfConnectorArm) => round4(Math.min(baseScrewCountersinkDepth, Math.max(0, (armChannels[arm] - screwHole) / 2 - 0.2)));

  if (type === "corner3d") {
    // Local corner frame (vertex at origin, growing toward +x, +y, +z):
    // x = Side board normal, y = Bottom board normal, z = Back board normal.
    const sx = armChannels.side;
    const sy = armChannels.bottom;
    const sz = armChannels.back;
    const ax = round4(wall + sx);
    const ay = round4(wall + sy);
    const az = round4(wall + sz);
    const bx = round4(2 * wall + sx);
    const by = round4(2 * wall + sy);
    const bz = round4(2 * wall + sz);
    const ex = round4(bx + armLength);
    const ey = round4(by + armLength);
    const ez = round4(bz + armLength);
    const minPocketSum = 5 * wall + Math.min(sy + sz, sx + sz, sx + sy);
    const footD = standOnCorner ? Math.min(10 * wall, minPocketSum - Math.sqrt(3) * wall) : 0;
    const footArea = standOnCorner
      ? round4((Math.sqrt(3) / 2) * (
        footD * footD
        - Math.max(0, footD - ex) ** 2
        - Math.max(0, footD - ey) ** 2
        - Math.max(0, footD - ez) ** 2
      ))
      : 0;

    let width: number;
    let depth: number;
    let totalHeight: number;
    let nodeX: number;
    let nodeZ: number;
    let matrix12: readonly [
      number, number, number, number,
      number, number, number, number,
      number, number, number, number,
    ];

    if (standOnCorner) {
      const qXMax = maxDotCorner3dBody(wall, ax, ay, az, bx, by, bz, ex, ey, ez, brace, braceSize, footD, STAND_E1[0], STAND_E1[1], STAND_E1[2]);
      const qXMin = -maxDotCorner3dBody(wall, ax, ay, az, bx, by, bz, ex, ey, ez, brace, braceSize, footD, -STAND_E1[0], -STAND_E1[1], -STAND_E1[2]);
      const qYMax = maxDotCorner3dBody(wall, ax, ay, az, bx, by, bz, ex, ey, ez, brace, braceSize, footD, STAND_E2[0], STAND_E2[1], STAND_E2[2]);
      const qYMin = footD * INV_SQRT3;
      const qZMax = maxDotCorner3dBody(wall, ax, ay, az, bx, by, bz, ex, ey, ez, brace, braceSize, footD, STAND_E3[0], STAND_E3[1], STAND_E3[2]);
      const qZMin = -maxDotCorner3dBody(wall, ax, ay, az, bx, by, bz, ex, ey, ez, brace, braceSize, footD, -STAND_E3[0], -STAND_E3[1], -STAND_E3[2]);
      width = round4(qXMax - qXMin);
      depth = round4(qZMax - qZMin);
      totalHeight = round4(qYMax - qYMin);
      const tx = -(qXMin + qXMax) / 2;
      const ty = -qYMin;
      const tz = -(qZMin + qZMax) / 2;
      nodeX = round4(tx);
      nodeZ = round4(tz);
      matrix12 = [
        STAND_E1[0], STAND_E1[1], STAND_E1[2], tx,
        STAND_E2[0], STAND_E2[1], STAND_E2[2], ty,
        STAND_E3[0], STAND_E3[1], STAND_E3[2], tz,
      ];
    } else {
      width = ex;
      depth = ez;
      totalHeight = ey;
      const tx = -ex / 2;
      const tz = -ez / 2;
      nodeX = round4(tx);
      nodeZ = round4(tz);
      matrix12 = [
        1, 0, 0, tx,
        0, 1, 0, 0,
        0, 0, 1, tz,
      ];
    }

    const screws: ShelfConnectorCorner3dScrew[] = [];
    const omittedSideScrews: ShelfConnectorSideScrewOmission[] = [];
    if (sideScrewsEnabled) {
      const reqRadius = sideScrewEffectiveHead / 2 + SHELF_CONNECTOR_SCREW_EDGE_MARGIN;
      const minArmRaw = brace === "none"
        ? 2 * reqRadius
        : brace === "straight"
        ? Math.max(2 * reqRadius, braceSize + Math.SQRT2 * reqRadius)
        : Math.max(2 * reqRadius, braceSize * (2 - Math.SQRT2) + Math.SQRT2 * reqRadius);
      const minArm = ceil2(minArmRaw);
      if (armLength + 1e-6 < minArm) {
        for (const arm of arms) {
          omittedSideScrews.push({
            arm,
            gripTooSmall: false,
            armTooShort: true,
            minGripDepth: 0,
            minArmLength: minArm,
          });
        }
      } else {
        // One hole per board through outer and inner plate at the middle of the engaged area.
        screws.push(
          { arm: "side", axis: "x", u: round4(by + armLength / 2), v: round4(bz + armLength / 2), holeDiameter: screwHole, effectiveHead: sideScrewEffectiveHead, countersinkDepth: sideScrewCountersinkDepth },
          { arm: "bottom", axis: "y", u: round4(bz + armLength / 2), v: round4(bx + armLength / 2), holeDiameter: screwHole, effectiveHead: sideScrewEffectiveHead, countersinkDepth: sideScrewCountersinkDepth },
          { arm: "back", axis: "z", u: round4(bx + armLength / 2), v: round4(by + armLength / 2), holeDiameter: screwHole, effectiveHead: sideScrewEffectiveHead, countersinkDepth: sideScrewCountersinkDepth },
        );
      }
    }

    return {
      type,
      arms,
      boardThickness,
      perArm,
      armBoards,
      armChannels,
      hasUnequalOpposite: false,
      align: DEFAULT_SHELF_CONNECTOR_ALIGN,
      clearance,
      armLength,
      gripDepth,
      wall,
      base,
      brace,
      braceSize,
      baseScrewsEnabled,
      sideScrewsEnabled,
      screwHole,
      screwHead,
      standOnCorner,
      countersinkInside,
      baseScrewCountersinkDepth,
      baseScrewEffectiveHead,
      sideScrewCountersinkDepth,
      sideScrewEffectiveHead,
      width,
      depth,
      totalHeight,
      nodeX,
      nodeZ,
      xMin: round4(-width / 2),
      xMax: round4(width / 2),
      zMin: round4(-depth / 2),
      zMax: round4(depth / 2),
      nodeSpanX: bx,
      nodeSpanZ: bz,
      zL: [0, 0],
      zR: [0, 0],
      xF: [0, 0],
      xB: [0, 0],
      cH: 0,
      cV: 0,
      baseScrews: [],
      sideScrews: [],
      omittedBaseScrews: [],
      omittedSideScrews,
      corner3d: {
        standOnCorner,
        sx,
        sy,
        sz,
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        ex,
        ey,
        ez,
        footD,
        footArea,
        matrix12,
        screws,
      },
    };
  }

  // Node-frame intervals before centering to the bounding box.
  const cH = Math.max(hasLeft ? armChannels.left : 0, hasRight ? armChannels.right : 0);
  const cV = Math.max(hasFront ? armChannels.front : 0, hasBack ? armChannels.back : 0);

  const makeInterval = (c: number, cMax: number, useFlush: boolean): [number, number] =>
    useFlush ? [-cMax / 2, -cMax / 2 + c] : [-c / 2, c / 2];

  const flushH = align === "flush" && hasLeft && hasRight;
  const flushV = align === "flush" && hasFront && hasBack;
  const zLNode = makeInterval(armChannels.left, cH, flushH);
  const zRNode = makeInterval(armChannels.right, cH, flushH);
  const xFNode = makeInterval(armChannels.front, cV, flushV);
  const xBNode = makeInterval(armChannels.back, cV, flushV);

  // Outer extents in node coordinates.
  let uMin: number;
  let uMax: number;
  let vMin: number;
  let vMax: number;
  let nodeSpanX: number;
  let nodeSpanZ: number;

  if (type === "straight") {
    uMin = -armLength;
    uMax = armLength;
    vMin = -cH / 2 - wall;
    vMax = cH / 2 + wall;
    nodeSpanX = 0;
    nodeSpanZ = round4(cH + 2 * wall);
  } else {
    nodeSpanX = round4(cV + 2 * wall);
    nodeSpanZ = round4(cH + 2 * wall);
    uMin = hasLeft ? -cV / 2 - wall - armLength : -cV / 2 - wall;
    uMax = hasRight ? cV / 2 + wall + armLength : cV / 2 + wall;
    vMin = hasBack ? -cH / 2 - wall - armLength : -cH / 2 - wall;
    vMax = hasFront ? cH / 2 + wall + armLength : cH / 2 + wall;
  }

  const width = round4(uMax - uMin);
  const depth = round4(vMax - vMin);
  const totalHeight = round4(base + gripDepth);
  const offsetX = -(uMin + uMax) / 2;
  const offsetZ = -(vMin + vMax) / 2;

  const shiftX = (u: number) => round4(u + offsetX);
  const shiftZ = (v: number) => round4(v + offsetZ);
  const xMin = round4(-width / 2);
  const xMax = round4(width / 2);
  const zMin = round4(-depth / 2);
  const zMax = round4(depth / 2);

  const zL: [number, number] = [shiftZ(zLNode[0]), shiftZ(zLNode[1])];
  const zR: [number, number] = [shiftZ(zRNode[0]), shiftZ(zRNode[1])];
  const xF: [number, number] = [shiftX(xFNode[0]), shiftX(xFNode[1])];
  const xB: [number, number] = [shiftX(xBNode[0]), shiftX(xBNode[1])];

  // Resolve base screws and side screws per arm.
  const baseScrews: ShelfConnectorBaseScrew[] = [];
  const omittedBaseScrews: ShelfConnectorBaseScrewOmission[] = [];
  const sideScrews: ShelfConnectorSideScrew[] = [];
  const omittedSideScrews: ShelfConnectorSideScrewOmission[] = [];

  const minBoardForBase = ceil2(
    Math.max(
      screwHole + SHELF_CONNECTOR_BASE_SCREW_BOARD_MARGIN,
      // Inside, a wide head gets a shallower cone on the floor instead (insideBaseDepth), so it asks for no more board.
      countersinkInside ? 0 : baseScrewEffectiveHead + 2 * SHELF_CONNECTOR_SCREW_EDGE_MARGIN - clearance - 2 * wall,
    ),
  );
  const minGripForSide = ceil2(sideScrewEffectiveHead + 2 * SHELF_CONNECTOR_SCREW_EDGE_MARGIN);

  for (const arm of arms) {
    const board = armBoards[arm];
    const ch = armChannels[arm];

    // Base screw position: on channel axis, in the middle of the arm length.
    if (baseScrewsEnabled) {
      // Inside, the head on this arm's floor may be narrower than the typed one, and then needs less arm.
      const floorHead = countersinkInside ? round4(screwHole + 2 * insideBaseDepth(arm)) : baseScrewEffectiveHead;
      const minArmForBase = ceil2(floorHead + 2 * SHELF_CONNECTOR_SCREW_EDGE_MARGIN);
      const armTooShort = armLength + 1e-6 < minArmForBase;
      const boardTooThin = board + 1e-6 < minBoardForBase;
      if (armTooShort || boardTooThin) {
        omittedBaseScrews.push({
          arm,
          armTooShort,
          boardTooThin,
          minArmLength: minArmForBase,
          minBoardThickness: minBoardForBase,
        });
      } else {
        let bx = 0;
        let bz = 0;
        if (arm === "right") {
          bx = type === "straight" ? shiftX(armLength / 2) : shiftX(cV / 2 + wall + armLength / 2);
          bz = round4((zR[0] + zR[1]) / 2);
        } else if (arm === "left") {
          bx = type === "straight" ? shiftX(-armLength / 2) : shiftX(-cV / 2 - wall - armLength / 2);
          bz = round4((zL[0] + zL[1]) / 2);
        } else if (arm === "front") {
          bx = round4((xF[0] + xF[1]) / 2);
          bz = shiftZ(cH / 2 + wall + armLength / 2);
        } else {
          bx = round4((xB[0] + xB[1]) / 2);
          bz = shiftZ(-cH / 2 - wall - armLength / 2);
        }
        baseScrews.push({
          arm,
          x: bx,
          z: bz,
          holeDiameter: screwHole,
          // Inside, the head lies on the channel floor and has to stay between its walls.
          effectiveHead: floorHead,
          countersinkDepth: countersinkInside ? insideBaseDepth(arm) : baseScrewCountersinkDepth,
        });
      }
    }

    // Side screw position: at half grip depth, in the middle of the part of the arm that the brace (or Straight step) does not cover.
    if (sideScrewsEnabled) {
      let coveredLength = braceSize;
      if (type === "straight") {
        const otherArm: ShelfConnectorArm = arm === "left" ? "right" : "left";
        const narrowerThanOther = armChannels[arm] + 1e-6 < armChannels[otherArm];
        coveredLength = narrowerThanOther ? wall : 0;
      }
      const minArmForSide = ceil2(coveredLength + sideScrewEffectiveHead + 2 * SHELF_CONNECTOR_SCREW_EDGE_MARGIN);
      const gripTooSmall = gripDepth + 1e-6 < minGripForSide;
      const armTooShort = armLength + 1e-6 < minArmForSide;
      if (gripTooSmall || armTooShort) {
        omittedSideScrews.push({
          arm,
          gripTooSmall,
          armTooShort,
          minGripDepth: minGripForSide,
          minArmLength: minArmForSide,
        });
      } else {
        const clearMidFromStart = (coveredLength + armLength) / 2;
        const yScrew = round4(base + gripDepth / 2);
        let walls: [ShelfConnectorSideWallHole, ShelfConnectorSideWallHole];
        if (arm === "right") {
          const sx = type === "straight" ? shiftX(clearMidFromStart) : shiftX(cV / 2 + wall + clearMidFromStart);
          walls = [
            { outerX: sx, outerZ: round4(zR[0] - wall), innerX: sx, innerZ: zR[0], nx: 0, nz: -1, wallThickness: wall, channelWidth: ch },
            { outerX: sx, outerZ: round4(zR[1] + wall), innerX: sx, innerZ: zR[1], nx: 0, nz: 1, wallThickness: wall, channelWidth: ch },
          ];
        } else if (arm === "left") {
          const sx = type === "straight" ? shiftX(-clearMidFromStart) : shiftX(-cV / 2 - wall - clearMidFromStart);
          walls = [
            { outerX: sx, outerZ: round4(zL[0] - wall), innerX: sx, innerZ: zL[0], nx: 0, nz: -1, wallThickness: wall, channelWidth: ch },
            { outerX: sx, outerZ: round4(zL[1] + wall), innerX: sx, innerZ: zL[1], nx: 0, nz: 1, wallThickness: wall, channelWidth: ch },
          ];
        } else if (arm === "front") {
          const sz = shiftZ(cH / 2 + wall + clearMidFromStart);
          walls = [
            { outerX: round4(xF[0] - wall), outerZ: sz, innerX: xF[0], innerZ: sz, nx: -1, nz: 0, wallThickness: wall, channelWidth: ch },
            { outerX: round4(xF[1] + wall), outerZ: sz, innerX: xF[1], innerZ: sz, nx: 1, nz: 0, wallThickness: wall, channelWidth: ch },
          ];
        } else {
          const sz = shiftZ(-cH / 2 - wall - clearMidFromStart);
          walls = [
            { outerX: round4(xB[0] - wall), outerZ: sz, innerX: xB[0], innerZ: sz, nx: -1, nz: 0, wallThickness: wall, channelWidth: ch },
            { outerX: round4(xB[1] + wall), outerZ: sz, innerX: xB[1], innerZ: sz, nx: 1, nz: 0, wallThickness: wall, channelWidth: ch },
          ];
        }
        sideScrews.push({
          arm,
          y: yScrew,
          holeDiameter: screwHole,
          effectiveHead: sideScrewEffectiveHead,
          countersinkDepth: sideScrewCountersinkDepth,
          walls,
        });
      }
    }
  }

  return {
    type,
    arms,
    boardThickness,
    perArm,
    armBoards,
    armChannels,
    hasUnequalOpposite,
    align,
    clearance,
    armLength,
    gripDepth,
    wall,
    base,
    brace,
    braceSize,
    baseScrewsEnabled,
    sideScrewsEnabled,
    screwHole,
    screwHead,
    standOnCorner,
    countersinkInside,
    baseScrewCountersinkDepth,
    baseScrewEffectiveHead,
    sideScrewCountersinkDepth,
    sideScrewEffectiveHead,
    width,
    depth,
    totalHeight,
    nodeX: round4(offsetX),
    nodeZ: round4(offsetZ),
    xMin,
    xMax,
    zMin,
    zMax,
    nodeSpanX,
    nodeSpanZ,
    zL,
    zR,
    xF,
    xB,
    cH: round4(cH),
    cV: round4(cV),
    baseScrews,
    sideScrews,
    omittedBaseScrews,
    omittedSideScrews,
  };
}

// ---------------------------------------------------------------------------
// 2D exact paths (lines + optional quarter-circle concave brace arcs)
// All closed loops are oriented CCW looking down from +Y (areaXZ < 0),
// so walking p0 -> p1 has outward normal (-dz, 0, +dx).
// ---------------------------------------------------------------------------

function pt(x: number, z: number): PathItem {
  return { kind: "point", x, z };
}

/**
 * Emits the path items for an inner 90-degree corner at (cx, cz), where the incoming wall
 * arrives from direction `dirIn` (pointing away from the corner along the incoming wall)
 * and the outgoing wall leaves in direction `dirOut` (pointing away from the corner along the outgoing wall).
 */
function braceCornerItems(
  cx: number,
  cz: number,
  dirInX: number,
  dirInZ: number,
  dirOutX: number,
  dirOutZ: number,
  brace: ShelfConnectorBrace,
  b: number,
): PathItem[] {
  if (brace === "none" || b <= 1e-6) return [pt(cx, cz)];
  const ax = cx + dirInX * b;
  const az = cz + dirInZ * b;
  const bx = cx + dirOutX * b;
  const bz = cz + dirOutZ * b;
  if (brace === "straight") return [pt(ax, az), pt(bx, bz)];
  const ox = cx + (dirInX + dirOutX) * b;
  const oz = cz + (dirInZ + dirOutZ) * b;
  const start = Math.atan2(az - oz, ax - ox);
  const end = start + shortestAngleDelta(start, Math.atan2(bz - oz, bx - ox));
  return [{ kind: "arc", arc: { cx: ox, cz: oz, r: b, start, end, startPt: { x: ax, z: az }, endPt: { x: bx, z: bz } } }];
}

function arcPoint(arc: Arc2, angle: number): Pt2 {
  return { x: arc.cx + arc.r * Math.cos(angle), z: arc.cz + arc.r * Math.sin(angle) };
}

function sampleBraceSegments(radius: number): number {
  return Math.max(12, Math.min(48, Math.ceil(radius * 1.5)));
}

/** Samples a closed list of PathItems into a clean polygon of 2D points (no duplicate closing vertex, no zero-length edges). */
function samplePathToPoints(items: PathItem[]): Pt2[] {
  const raw: Pt2[] = [];
  const pushPt = (p: Pt2) => {
    const prev = raw[raw.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) > 1e-6) raw.push(p);
  };
  for (const item of items) {
    if (item.kind === "point") {
      pushPt({ x: item.x, z: item.z });
    } else {
      const steps = sampleBraceSegments(item.arc.r);
      for (let i = 0; i <= steps; i += 1) {
        if (i === 0) {
          pushPt(item.arc.startPt);
        } else if (i === steps) {
          pushPt(item.arc.endPt);
        } else {
          const angle = item.arc.start + ((item.arc.end - item.arc.start) * i) / steps;
          pushPt(arcPoint(item.arc, angle));
        }
      }
    }
  }
  while (raw.length > 1 && Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].z - raw[raw.length - 1].z) <= 1e-6) {
    raw.pop();
  }
  return raw;
}

/**
 * Splits a closed 2D polygon into runs between genuine (non-collinear) corners.
 * Used so the bottom face (y = 0) never contains collinear intermediate vertices (which earcut could clip
 * into zero-area slivers), while the base outer vertical band still fans cleanly up to every split vertex at y = base.
 */
function splitCollinearChains(pts: Pt2[]): Array<{ start: Pt2; end: Pt2; topChain: Pt2[] }> {
  const n = pts.length;
  const isCorner = (i: number): boolean => {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const dx1 = cur.x - prev.x;
    const dz1 = cur.z - prev.z;
    const dx2 = next.x - cur.x;
    const dz2 = next.z - cur.z;
    const l1 = Math.hypot(dx1, dz1);
    const l2 = Math.hypot(dx2, dz2);
    if (l1 <= 1e-7 || l2 <= 1e-7) return false;
    const cross = Math.abs(dx1 * dz2 - dz1 * dx2) / (l1 * l2);
    const dot = (dx1 * dx2 + dz1 * dz2) / (l1 * l2);
    return !(cross < 1e-5 && dot > 0);
  };
  const corners: number[] = [];
  for (let i = 0; i < n; i += 1) {
    if (isCorner(i)) corners.push(i);
  }
  const chains: Array<{ start: Pt2; end: Pt2; topChain: Pt2[] }> = [];
  for (let c = 0; c < corners.length; c += 1) {
    const i0 = corners[c];
    const i1 = corners[(c + 1) % corners.length];
    const topChain: Pt2[] = [pts[i0]];
    let k = (i0 + 1) % n;
    while (k !== i1) {
      topChain.push(pts[k]);
      k = (k + 1) % n;
    }
    topChain.push(pts[i1]);
    chains.push({ start: pts[i0], end: pts[i1], topChain });
  }
  return chains;
}

/** Converts a closed list of PathItems into an exact CadModifierProfileLoop (true circular arcs, no collinear duplicate points). */
function pathItemsToProfileLoop(items: PathItem[], mergeCollinearLines = false): CadModifierProfileLoop {
  type Expanded = { kind: "point"; x: number; z: number } | { kind: "arc"; arc: Arc2 };
  const cleaned: Expanded[] = [];
  for (const item of items) {
    if (item.kind === "point") {
      const prev = cleaned[cleaned.length - 1];
      if (prev?.kind === "point" && Math.hypot(item.x - prev.x, item.z - prev.z) <= 1e-6) continue;
      if (prev?.kind === "arc") {
        const prevEnd = prev.arc.endPt;
        if (Math.hypot(item.x - prevEnd.x, item.z - prevEnd.z) <= 1e-6) continue;
      }
      cleaned.push(item);
    } else {
      const arcStart = item.arc.startPt;
      const prev = cleaned[cleaned.length - 1];
      if (prev?.kind === "point" && Math.hypot(arcStart.x - prev.x, arcStart.z - prev.z) <= 1e-6) {
        cleaned.pop();
      }
      cleaned.push(item);
    }
  }
  // Remove trailing point coinciding with first item's start.
  while (cleaned.length > 1) {
    const first = cleaned[0];
    const last = cleaned[cleaned.length - 1];
    const firstStart = first.kind === "arc" ? first.arc.startPt : first;
    if (last.kind === "point" && Math.hypot(last.x - firstStart.x, last.z - firstStart.z) <= 1e-6) {
      cleaned.pop();
    } else {
      break;
    }
  }

  // Optionally collapse collinear intermediate point vertices (used for OCCT outer loop where open-end split points aren't needed).
  let finalItems = cleaned;
  if (mergeCollinearLines) {
    let changed = true;
    while (changed && finalItems.length > 3) {
      changed = false;
      const next: Expanded[] = [];
      const n = finalItems.length;
      for (let i = 0; i < n; i += 1) {
        const cur = finalItems[i];
        const prev = finalItems[(i - 1 + n) % n];
        const after = finalItems[(i + 1) % n];
        if (cur.kind === "point" && prev.kind === "point" && after.kind === "point") {
          const dx1 = cur.x - prev.x;
          const dz1 = cur.z - prev.z;
          const dx2 = after.x - cur.x;
          const dz2 = after.z - cur.z;
          const len1 = Math.hypot(dx1, dz1);
          const len2 = Math.hypot(dx2, dz2);
          if (len1 > 1e-7 && len2 > 1e-7) {
            const cross = Math.abs((dx1 * dz2 - dz1 * dx2) / (len1 * len2));
            const dot = (dx1 * dx2 + dz1 * dz2) / (len1 * len2);
            if (cross < 1e-6 && dot > 0) {
              changed = true;
              continue;
            }
          }
        }
        next.push(cur);
      }
      finalItems = next;
    }
  }

  const first = finalItems[0];
  const start = first.kind === "arc" ? first.arc.startPt : { x: first.x, z: first.z };
  const segments: CadModifierProfileSegment[] = [];
  let current = start;
  for (let i = 0; i < finalItems.length; i += 1) {
    const item = finalItems[i];
    if (i > 0) {
      const target = item.kind === "arc" ? item.arc.startPt : { x: item.x, z: item.z };
      if (Math.hypot(target.x - current.x, target.z - current.z) > 1e-7) {
        segments.push({ kind: "line", x: target.x, z: target.z });
      }
      current = target;
    }
    if (item.kind === "arc") {
      const endPt = item.arc.endPt;
      segments.push({
        kind: "arc",
        x: endPt.x,
        z: endPt.z,
        cx: item.arc.cx,
        cz: item.arc.cz,
        rx: item.arc.r,
        rz: item.arc.r,
        start: item.arc.start,
        end: item.arc.end,
      });
      current = endPt;
    }
  }
  if (Math.hypot(start.x - current.x, start.z - current.z) > 1e-7) {
    segments.push({ kind: "line", x: start.x, z: start.z });
  }
  return { x: start.x, z: start.z, segments };
}

type Connector2DPaths = {
  outer: PathItem[];
  channel: PathItem[];
  wallIslands: PathItem[][];
};

function buildConnector2DPaths(plan: ShelfConnectorPlan, channelReach = 0): Connector2DPaths {
  const { type, wall: w, brace, braceSize: b, xMin, xMax, zMin, zMax, zL, zR, xF, xB } = plan;

  if (type === "corner") {
    const outer: PathItem[] = [
      pt(xMax, zR[0] - w),
      pt(xMin, zR[0] - w),
      pt(xMin, zMax),
      pt(xF[0], zMax),
      pt(xF[1], zMax),
      pt(xF[1] + w, zMax),
      ...braceCornerItems(xF[1] + w, zR[1] + w, 0, 1, 1, 0, brace, b),
      pt(xMax, zR[1] + w),
      pt(xMax, zR[1]),
      pt(xMax, zR[0]),
    ];
    const channel: PathItem[] = [
      pt(xMax + channelReach, zR[0]),
      pt(xF[0], zR[0]),
      pt(xF[0], zMax + channelReach),
      pt(xF[1], zMax + channelReach),
      pt(xF[1], zR[1]),
      pt(xMax + channelReach, zR[1]),
    ];
    const islandOuterL: PathItem[] = [
      pt(xMax, zR[0] - w),
      pt(xMin, zR[0] - w),
      pt(xMin, zMax),
      pt(xF[0], zMax),
      pt(xF[0], zR[0]),
      pt(xMax, zR[0]),
    ];
    const islandInner: PathItem[] = [
      pt(xF[1], zMax),
      pt(xF[1] + w, zMax),
      ...braceCornerItems(xF[1] + w, zR[1] + w, 0, 1, 1, 0, brace, b),
      pt(xMax, zR[1] + w),
      pt(xMax, zR[1]),
      pt(xF[1], zR[1]),
    ];
    return { outer, channel, wallIslands: [islandOuterL, islandInner] };
  }

  if (type === "t") {
    // Back outer path (+X -> -X) and back channel path (+X -> -X).
    const backOuter: PathItem[] = [pt(xMax, zR[0] - w)];
    const backChan: PathItem[] = [pt(xMax + channelReach, zR[0])];
    if (zL[0] < zR[0] - 1e-6) {
      backOuter.push(pt(xF[1] + w, zR[0] - w), pt(xF[1] + w, zL[0] - w));
      backChan.push(pt(xF[1], zR[0]), pt(xF[1], zL[0]));
    } else if (zR[0] < zL[0] - 1e-6) {
      backOuter.push(pt(xF[0] - w, zR[0] - w), pt(xF[0] - w, zL[0] - w));
      backChan.push(pt(xF[0], zR[0]), pt(xF[0], zL[0]));
    }
    backOuter.push(pt(xMin, zL[0] - w));
    backChan.push(pt(xMin - channelReach, zL[0]));

    const outer: PathItem[] = [
      ...backOuter,
      pt(xMin, zL[0]),
      pt(xMin, zL[1]),
      pt(xMin, zL[1] + w),
      ...braceCornerItems(xF[0] - w, zL[1] + w, -1, 0, 0, 1, brace, b),
      pt(xF[0] - w, zMax),
      pt(xF[0], zMax),
      pt(xF[1], zMax),
      pt(xF[1] + w, zMax),
      ...braceCornerItems(xF[1] + w, zR[1] + w, 0, 1, 1, 0, brace, b),
      pt(xMax, zR[1] + w),
      pt(xMax, zR[1]),
      pt(xMax, zR[0]),
    ];

    const channel: PathItem[] = [
      ...backChan,
      pt(xMin - channelReach, zL[1]),
      pt(xF[0], zL[1]),
      pt(xF[0], zMax + channelReach),
      pt(xF[1], zMax + channelReach),
      pt(xF[1], zR[1]),
      pt(xMax + channelReach, zR[1]),
    ];

    const backChanNoReach: PathItem[] = [pt(xMax, zR[0])];
    if (zL[0] < zR[0] - 1e-6) backChanNoReach.push(pt(xF[1], zR[0]), pt(xF[1], zL[0]));
    else if (zR[0] < zL[0] - 1e-6) backChanNoReach.push(pt(xF[0], zR[0]), pt(xF[0], zL[0]));
    backChanNoReach.push(pt(xMin, zL[0]));

    const islandBack: PathItem[] = [
      ...backOuter,
      ...backChanNoReach.slice().reverse(),
    ];
    const islandLeftFront: PathItem[] = [
      pt(xMin, zL[1]),
      pt(xMin, zL[1] + w),
      ...braceCornerItems(xF[0] - w, zL[1] + w, -1, 0, 0, 1, brace, b),
      pt(xF[0] - w, zMax),
      pt(xF[0], zMax),
      pt(xF[0], zL[1]),
    ];
    const islandRightFront: PathItem[] = [
      pt(xF[1], zMax),
      pt(xF[1] + w, zMax),
      ...braceCornerItems(xF[1] + w, zR[1] + w, 0, 1, 1, 0, brace, b),
      pt(xMax, zR[1] + w),
      pt(xMax, zR[1]),
      pt(xF[1], zR[1]),
    ];
    return { outer, channel, wallIslands: [islandBack, islandLeftFront, islandRightFront] };
  }

  if (type === "cross") {
    const outer: PathItem[] = [
      pt(xMax, zR[0] - w),
      ...braceCornerItems(xB[1] + w, zR[0] - w, 1, 0, 0, -1, brace, b),
      pt(xB[1] + w, zMin),
      pt(xB[1], zMin),
      pt(xB[0], zMin),
      pt(xB[0] - w, zMin),
      ...braceCornerItems(xB[0] - w, zL[0] - w, 0, -1, -1, 0, brace, b),
      pt(xMin, zL[0] - w),
      pt(xMin, zL[0]),
      pt(xMin, zL[1]),
      pt(xMin, zL[1] + w),
      ...braceCornerItems(xF[0] - w, zL[1] + w, -1, 0, 0, 1, brace, b),
      pt(xF[0] - w, zMax),
      pt(xF[0], zMax),
      pt(xF[1], zMax),
      pt(xF[1] + w, zMax),
      ...braceCornerItems(xF[1] + w, zR[1] + w, 0, 1, 1, 0, brace, b),
      pt(xMax, zR[1] + w),
      pt(xMax, zR[1]),
      pt(xMax, zR[0]),
    ];

    const channel: PathItem[] = [
      pt(xMax + channelReach, zR[0]),
      pt(xB[1], zR[0]),
      pt(xB[1], zMin - channelReach),
      pt(xB[0], zMin - channelReach),
      pt(xB[0], zL[0]),
      pt(xMin - channelReach, zL[0]),
      pt(xMin - channelReach, zL[1]),
      pt(xF[0], zL[1]),
      pt(xF[0], zMax + channelReach),
      pt(xF[1], zMax + channelReach),
      pt(xF[1], zR[1]),
      pt(xMax + channelReach, zR[1]),
    ];

    const islandRightBack: PathItem[] = [
      pt(xMax, zR[0] - w),
      ...braceCornerItems(xB[1] + w, zR[0] - w, 1, 0, 0, -1, brace, b),
      pt(xB[1] + w, zMin),
      pt(xB[1], zMin),
      pt(xB[1], zR[0]),
      pt(xMax, zR[0]),
    ];
    const islandLeftBack: PathItem[] = [
      pt(xB[0], zMin),
      pt(xB[0] - w, zMin),
      ...braceCornerItems(xB[0] - w, zL[0] - w, 0, -1, -1, 0, brace, b),
      pt(xMin, zL[0] - w),
      pt(xMin, zL[0]),
      pt(xB[0], zL[0]),
    ];
    const islandLeftFront: PathItem[] = [
      pt(xMin, zL[1]),
      pt(xMin, zL[1] + w),
      ...braceCornerItems(xF[0] - w, zL[1] + w, -1, 0, 0, 1, brace, b),
      pt(xF[0] - w, zMax),
      pt(xF[0], zMax),
      pt(xF[0], zL[1]),
    ];
    const islandRightFront: PathItem[] = [
      pt(xF[1], zMax),
      pt(xF[1] + w, zMax),
      ...braceCornerItems(xF[1] + w, zR[1] + w, 0, 1, 1, 0, brace, b),
      pt(xMax, zR[1] + w),
      pt(xMax, zR[1]),
      pt(xF[1], zR[1]),
    ];

    return { outer, channel, wallIslands: [islandRightBack, islandLeftBack, islandLeftFront, islandRightFront] };
  }

  // Straight (left + right, seam at nodeX = 0).
  const xSeam = plan.nodeX;
  const xStepR = Math.min(xMax, round4(xSeam + w));
  const xStepL = Math.max(xMin, round4(xSeam - w));

  const zBackOuterL = (zR[0] < zL[0] - 1e-6 && xStepL <= xMin + 1e-6) ? round4(zR[0] - w) : round4(zL[0] - w);
  const zBackOuterR = (zL[0] < zR[0] - 1e-6 && xStepR >= xMax - 1e-6) ? round4(zL[0] - w) : round4(zR[0] - w);
  const backOuter: PathItem[] = [pt(xMax, zBackOuterR)];
  if (zBackOuterL < zBackOuterR - 1e-6) backOuter.push(pt(xStepR, zBackOuterR), pt(xStepR, zBackOuterL));
  else if (zBackOuterR < zBackOuterL - 1e-6) backOuter.push(pt(xStepL, zBackOuterR), pt(xStepL, zBackOuterL));
  backOuter.push(pt(xMin, zBackOuterL));

  const zFrontOuterL = (zR[1] > zL[1] + 1e-6 && xStepL <= xMin + 1e-6) ? round4(zR[1] + w) : round4(zL[1] + w);
  const zFrontOuterR = (zL[1] > zR[1] + 1e-6 && xStepR >= xMax - 1e-6) ? round4(zL[1] + w) : round4(zR[1] + w);
  const frontOuter: PathItem[] = [pt(xMin, zFrontOuterL)];
  if (zFrontOuterL > zFrontOuterR + 1e-6) frontOuter.push(pt(xStepR, zFrontOuterL), pt(xStepR, zFrontOuterR));
  else if (zFrontOuterR > zFrontOuterL + 1e-6) frontOuter.push(pt(xStepL, zFrontOuterL), pt(xStepL, zFrontOuterR));
  frontOuter.push(pt(xMax, zFrontOuterR));

  const backChan = (reach: number): PathItem[] => {
    const out: PathItem[] = [pt(xMax + reach, zR[0])];
    if (Math.abs(zL[0] - zR[0]) > 1e-6) out.push(pt(xSeam, zR[0]), pt(xSeam, zL[0]));
    out.push(pt(xMin - reach, zL[0]));
    return out;
  };
  const frontChan = (reach: number): PathItem[] => {
    const out: PathItem[] = [pt(xMin - reach, zL[1])];
    if (Math.abs(zL[1] - zR[1]) > 1e-6) out.push(pt(xSeam, zL[1]), pt(xSeam, zR[1]));
    out.push(pt(xMax + reach, zR[1]));
    return out;
  };

  const outer: PathItem[] = [
    ...backOuter,
    pt(xMin, zL[0]),
    pt(xMin, zL[1]),
    ...frontOuter,
    pt(xMax, zR[1]),
    pt(xMax, zR[0]),
  ];
  const channel: PathItem[] = [
    ...backChan(channelReach),
    ...frontChan(channelReach),
  ];
  const islandBack: PathItem[] = [
    ...backOuter,
    ...backChan(0).reverse(),
  ];
  const islandFront: PathItem[] = [
    ...frontOuter,
    ...frontChan(0).reverse(),
  ];
  return { outer, channel, wallIslands: [islandBack, islandFront] };
}

/** Exact outer footprint profile loop for OCCT extrusion (true lines and quarter-circle brace arcs). */
export function shelfConnectorOuterLoop(plan: ShelfConnectorPlan): CadModifierProfileLoop {
  return pathItemsToProfileLoop(buildConnector2DPaths(plan, 0).outer, true);
}

/** Exact channel union profile loop for OCCT cutting, extended past open arm ends by `reach`. */
export function shelfConnectorChannelLoop(plan: ShelfConnectorPlan, reach = 1): CadModifierProfileLoop {
  return pathItemsToProfileLoop(buildConnector2DPaths(plan, reach).channel, true);
}

/** Exact 2D plate profile loop in (x, z) in [0, eU] x [0, eV] with optional far-corner chamfer or true circular arc for 3D corner OCCT extrusion. */
export function shelfConnectorCorner3dPlateLoop(
  eU: number,
  eV: number,
  brace: ShelfConnectorBrace,
  braceSize: number,
): CadModifierProfileLoop {
  const r = brace === "none" ? 0 : braceSize;
  const items: PathItem[] = [pt(0, 0), pt(0, eV)];
  if (brace === "none" || r <= 1e-6) {
    items.push(pt(eU, eV));
  } else if (brace === "straight") {
    items.push(pt(eU - r, eV), pt(eU, eV - r));
  } else {
    const cx = eU - r;
    const cz = eV - r;
    items.push({
      kind: "arc",
      arc: {
        cx,
        cz,
        r,
        start: Math.PI / 2,
        end: 0,
        startPt: { x: eU - r, z: eV },
        endPt: { x: eU, z: eV - r },
      },
    });
  }
  items.push(pt(eU, 0));
  return pathItemsToProfileLoop(items, true);
}

// ---------------------------------------------------------------------------
// Analytic closed two-manifold Three.js display mesh
// ---------------------------------------------------------------------------

const HOLE_SEGMENTS = 32;

type PlanarHoleOpening = {
  /** World-aligned 3D hole center on the wall face. */
  x: number;
  y: number;
  z: number;
  /** Outward unit normal of the face on which this opening lies. */
  nx: number;
  nz: number;
  /** Radius of this opening on the wall face. */
  radius: number;
  /** Canonical horizontal tangent for consistent ring indexing across outer/inner faces. */
  e1x: number;
  e1z: number;
};

function sampleCorner3dArcSegments(radius: number): number {
  const raw = Math.max(16, Math.min(48, Math.ceil(radius * 1.5)));
  return raw % 2 === 0 ? raw : raw + 1;
}

function buildCorner3dGeometry(plan: ShelfConnectorPlan): THREE.BufferGeometry {
  const c3 = plan.corner3d!;
  const { wall: w, armLength: L, brace, braceSize } = plan;
  const r = brace === "none" ? 0 : braceSize;
  const { ax, ay, az, bx, by, bz, ex, ey, ez, footD, standOnCorner, matrix12, screws } = c3;
  const inside = plan.countersinkInside;
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11] = matrix12;

  const positions: number[] = [];
  const indices: number[] = [];
  const vertexMap = new Map<string, number>();

  const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
    m0 * lx + m1 * ly + m2 * lz + m3,
    m4 * lx + m5 * ly + m6 * lz + m7,
    m8 * lx + m9 * ly + m10 * lz + m11,
  ];

  const normToWorld = (nx: number, ny: number, nz: number): [number, number, number] => [
    m0 * nx + m1 * ny + m2 * nz,
    m4 * nx + m5 * ny + m6 * nz,
    m8 * nx + m9 * ny + m10 * nz,
  ];

  const addLocalVertex = (lx: number, ly: number, lz: number): number => {
    const key = `${Math.round(lx * 1e5)},${Math.round(ly * 1e5)},${Math.round(lz * 1e5)}`;
    const existing = vertexMap.get(key);
    if (existing !== undefined) return existing;
    const [wx, wy, wz] = toWorld(lx, ly, lz);
    const id = positions.length / 3;
    positions.push(wx, wy, wz);
    vertexMap.set(key, id);
    return id;
  };

  const pushLocalTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    targetLocalNormal: [number, number, number],
  ) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-22) return;
    const dot = nx * targetLocalNormal[0] + ny * targetLocalNormal[1] + nz * targetLocalNormal[2];
    const ia = addLocalVertex(a[0], a[1], a[2]);
    const ib = addLocalVertex(b[0], b[1], b[2]);
    const ic = addLocalVertex(c[0], c[1], c[2]);
    if (ia === ib || ib === ic || ic === ia) return;
    // matrix12 is always a proper rotation (det = +1), so local winding matches world winding.
    if (dot >= 0) indices.push(ia, ib, ic);
    else indices.push(ia, ic, ib);
  };

  const pushLocalQuad = (
    p00: [number, number, number],
    p10: [number, number, number],
    p11: [number, number, number],
    p01: [number, number, number],
    normal: [number, number, number],
  ) => {
    pushLocalTri(p00, p10, p11, normal);
    pushLocalTri(p00, p11, p01, normal);
  };

  const pushRingBand = (
    ringA: Array<[number, number, number]>,
    ringB: Array<[number, number, number]>,
    centerA: [number, number, number],
    centerB: [number, number, number],
  ) => {
    const n = ringA.length;
    for (let k = 0; k < n; k += 1) {
      const next = (k + 1) % n;
      const a0 = ringA[k];
      const a1 = ringA[next];
      const b0 = ringB[k];
      const b1 = ringB[next];
      const mx = (a0[0] + a1[0] + b0[0] + b1[0]) / 4;
      const my = (a0[1] + a1[1] + b0[1] + b1[1]) / 4;
      const mz = (a0[2] + a1[2] + b0[2] + b1[2]) / 4;
      const cx = (centerA[0] + centerB[0]) / 2;
      const cy = (centerA[1] + centerB[1]) / 2;
      const cz = (centerA[2] + centerB[2]) / 2;
      pushLocalQuad(a0, a1, b1, b0, [cx - mx, cy - my, cz - mz]);
    }
  };

  const farCornerCurve = (eU: number, eV: number): Array<[number, number]> => {
    if (brace === "none" || r <= 1e-6) return [[eU, eV]];
    if (brace === "straight") return [[eU, eV - r], [eU - r, eV]];
    const steps = sampleCorner3dArcSegments(r);
    const pts: Array<[number, number]> = [];
    for (let k = 0; k <= steps; k += 1) {
      if (k === 0) pts.push([eU, eV - r]);
      else if (k === steps) pts.push([eU - r, eV]);
      else {
        const phi = (Math.PI / 2) * (k / steps);
        pts.push([eU - r + r * Math.cos(phi), eV - r + r * Math.sin(phi)]);
      }
    }
    return pts;
  };

  const circleUV = (cu: number, cv: number, radius: number): Array<[number, number]> => {
    const ring: Array<[number, number]> = [];
    for (let k = 0; k < HOLE_SEGMENTS; k += 1) {
      const a = (Math.PI * 2 * k) / HOLE_SEGMENTS;
      ring.push([cu + radius * Math.cos(a), cv + radius * Math.sin(a)]);
    }
    return ring;
  };

  type AxisSpec = {
    axis: ShelfConnectorCorner3dBoardAxis;
    aU: number; bU: number; eU: number;
    aV: number; bV: number; eV: number;
    aN: number; bN: number; eN: number;
    toLocal: (u: number, v: number, n: number) => [number, number, number];
    nPlus: [number, number, number];
    nMinus: [number, number, number];
    vecLocal: (du: number, dv: number, dn: number) => [number, number, number];
  };

  const axisSpecs: AxisSpec[] = [
    {
      axis: "x",
      aU: ay, bU: by, eU: ey,
      aV: az, bV: bz, eV: ez,
      aN: ax, bN: bx, eN: ex,
      toLocal: (u, v, n) => [n, u, v],
      nPlus: [1, 0, 0],
      nMinus: [-1, 0, 0],
      vecLocal: (du, dv, dn) => [dn, du, dv],
    },
    {
      axis: "y",
      aU: az, bU: bz, eU: ez,
      aV: ax, bV: bx, eV: ex,
      aN: ay, bN: by, eN: ey,
      toLocal: (u, v, n) => [v, n, u],
      nPlus: [0, 1, 0],
      nMinus: [0, -1, 0],
      vecLocal: (du, dv, dn) => [dv, dn, du],
    },
    {
      axis: "z",
      aU: ax, bU: bx, eU: ex,
      aV: ay, bV: by, eV: ey,
      aN: az, bN: bz, eN: ez,
      toLocal: (u, v, n) => [u, v, n],
      nPlus: [0, 0, 1],
      nMinus: [0, 0, -1],
      vecLocal: (du, dv, dn) => [du, dv, dn],
    },
  ];

  for (const spec of axisSpecs) {
    const { axis, aU, bU, eU, aV, bV, eV, aN, bN, eN, toLocal, nPlus, nMinus, vecLocal } = spec;
    const screw = screws.find((s) => s.axis === axis);
    const farCurve = farCornerCurve(eU, eV);

    const pushPlanarUV = (
      nCoord: number,
      contour: Array<[number, number]>,
      holes: Array<Array<[number, number]>>,
      normal: [number, number, number],
    ) => {
      const contourV2 = contour.map(([u, v]) => new THREE.Vector2(u, v));
      const holesV2 = holes.map((h) => h.map(([u, v]) => new THREE.Vector2(u, v)));
      const allUV: Array<[number, number]> = [...contour, ...holes.flat()];
      const tris = THREE.ShapeUtils.triangulateShape(contourV2, holesV2);
      for (const [i0, i1, i2] of tris) {
        const p0 = allUV[i0];
        const p1 = allUV[i1];
        const p2 = allUV[i2];
        pushLocalTri(toLocal(p0[0], p0[1], nCoord), toLocal(p1[0], p1[1], nCoord), toLocal(p2[0], p2[1], nCoord), normal);
      }
    };

    const pushRectUV = (nCoord: number, u0: number, v0: number, u1: number, v1: number, normal: [number, number, number]) => {
      pushLocalQuad(
        toLocal(u0, v0, nCoord),
        toLocal(u1, v0, nCoord),
        toLocal(u1, v1, nCoord),
        toLocal(u0, v1, nCoord),
        normal,
      );
    };

    // 1. Outer plate outer face at n = 0 (normal -n), optionally clipped by u + v >= footD and punched by outer countersink.
    let outerContour: Array<[number, number]>;
    if (standOnCorner) {
      const uFoot: [number, number] = footD > eU + 1e-6 ? [eU, footD - eU] : footD >= eU - 1e-6 ? [eU, 0] : [footD, 0];
      const vFoot: [number, number] = footD > eV + 1e-6 ? [footD - eV, eV] : footD >= eV - 1e-6 ? [0, eV] : [0, footD];
      outerContour = [uFoot];
      if (footD < eU - 1e-6) outerContour.push([eU, 0]);
      outerContour.push(...farCurve);
      if (footD < eV - 1e-6) outerContour.push([0, eV]);
      outerContour.push(vFoot);
    } else {
      outerContour = [[0, 0], [eU, 0], ...farCurve, [0, eV]];
    }
    const outerHoles = screw ? [circleUV(screw.u, screw.v, (inside ? screw.holeDiameter : screw.effectiveHead) / 2)] : [];
    pushPlanarUV(0, outerContour, outerHoles, nMinus);

    // 2. Pocket clamping planes (n = w, n = aN) and inner-plate / pocket-back-wall plane (n = bN).
    // Node cube and the three edge channels are solid, so only the engaged pocket flaps exist at n = w and n = aN,
    // while n = bN exposes the two adjacent pockets' back walls plus the engaged inner-plate outer face.
    const fullBraceCut = brace !== "none" && r >= L - 1e-6;
    const engagedContour: Array<[number, number]> = fullBraceCut
      ? [[bU, bV], ...farCurve]
      : [[bU, bV], [eU, bV], ...farCurve, [bU, eV]];

    const planeLevels: Array<{ nCoord: number; normal: [number, number, number]; holeR: number }> = [
      { nCoord: w, normal: nPlus, holeR: screw ? (inside ? screw.effectiveHead : screw.holeDiameter) / 2 : 0 },
      { nCoord: aN, normal: nMinus, holeR: screw ? (inside ? screw.effectiveHead : screw.holeDiameter) / 2 : 0 },
      { nCoord: bN, normal: nPlus, holeR: screw ? (inside ? screw.holeDiameter : screw.effectiveHead) / 2 : 0 },
    ];
    for (const lvl of planeLevels) {
      const holes = screw && lvl.holeR > 0 ? [circleUV(screw.u, screw.v, lvl.holeR)] : [];
      pushPlanarUV(lvl.nCoord, engagedContour, holes, lvl.normal);
    }
    pushRectUV(bN, w, bV, aU, eV, nPlus);
    pushRectUV(bN, bU, w, eU, aV, nPlus);

    // 3. Far end-cap at n = eN (normal +n): solid block [0, bU] x [0, bV] (clipped by u + v >= t when footD > eN)
    // plus optional plate-edge tabs when r < L, triangulated explicitly with zero T-junctions and zero degenerate slivers.
    const uEnd = fullBraceCut ? bU : eU - r;
    const vEnd = fullBraceCut ? bV : eV - r;
    const hasUTab = uEnd > bU + 1e-6;
    const hasVTab = vEnd > bV + 1e-6;
    const t = standOnCorner && footD > eN + 1e-6 ? footD - eN : 0;
    const P = (u: number, v: number) => toLocal(u, v, eN);

    // Outer V-plate tab [bU, uEnd] x [0, w] keeps bottom edge (t, 0) -> (uEnd, 0) unbroken.
    if (hasUTab) {
      pushLocalTri(P(t, 0), P(uEnd, 0), P(uEnd, w), nPlus);
      pushLocalTri(P(t, 0), P(uEnd, w), P(bU, w), nPlus);
      pushRectUV(eN, bU, aV, uEnd, bV, nPlus);
    }
    // Outer U-plate tab [0, w] x [bV, vEnd] keeps left edge (0, t) -> (0, vEnd) unbroken.
    if (hasVTab) {
      pushLocalTri(P(0, t), P(w, bV), P(w, vEnd), nPlus);
      pushLocalTri(P(0, t), P(w, vEnd), P(0, vEnd), nPlus);
      pushRectUV(eN, aU, bV, bU, vEnd, nPlus);
    }
    // Remaining solid core of the end-cap is strictly convex and strictly contains interior center M = ((t+bU)/2, (t+bV)/2).
    const coreLoop: Array<[number, number]> = [[t, 0]];
    if (!hasUTab) coreLoop.push([bU, 0]);
    coreLoop.push([bU, w], [bU, aV], [bU, bV], [aU, bV], [w, bV]);
    if (!hasVTab) coreLoop.push([0, bV]);
    if (t > 1e-6) coreLoop.push([0, t]);
    const mid = P((t + bU) / 2, (t + bV) / 2);
    for (let k = 0; k < coreLoop.length; k += 1) {
      const c0 = coreLoop[k];
      const c1 = coreLoop[(k + 1) % coreLoop.length];
      pushLocalTri(mid, P(c0[0], c0[1]), P(c1[0], c1[1]), nPlus);
    }

    // 4. Far-corner brace strips on outer plate (0..w) and inner plate (aN..bN).
    if (brace !== "none" && r > 1e-6) {
      for (let k = 0; k < farCurve.length - 1; k += 1) {
        const p0 = farCurve[k];
        const p1 = farCurve[k + 1];
        const du = p1[0] - p0[0];
        const dv = p1[1] - p0[1];
        const len = Math.hypot(du, dv);
        if (len <= 1e-7) continue;
        const bNormal = vecLocal(dv / len, -du / len, 0);
        pushLocalQuad(
          toLocal(p0[0], p0[1], 0),
          toLocal(p1[0], p1[1], 0),
          toLocal(p1[0], p1[1], w),
          toLocal(p0[0], p0[1], w),
          bNormal,
        );
        pushLocalQuad(
          toLocal(p0[0], p0[1], aN),
          toLocal(p1[0], p1[1], aN),
          toLocal(p1[0], p1[1], bN),
          toLocal(p0[0], p0[1], bN),
          bNormal,
        );
      }
    }

    // 5. Screw hole interiors through outer plate (0..w) and inner plate (aN..bN), countersunk on their outer or slot faces.
    if (screw) {
      const rOuter = screw.effectiveHead / 2;
      const rInner = screw.holeDiameter / 2;
      const ringAt = (nCoord: number, radius: number) =>
        circleUV(screw.u, screw.v, radius).map(([u, v]) => toLocal(u, v, nCoord));
      const cAt = (nCoord: number) => toLocal(screw.u, screw.v, nCoord);

      // The cone of each plate opens on its outer face, or on the slot face when the heads sit inside.
      const plate = (from: number, to: number, coneAtFrom: boolean) => {
        const start = ringAt(from, coneAtFrom ? rOuter : rInner);
        const end = ringAt(to, coneAtFrom ? rInner : rOuter);
        if (screw.countersinkDepth > 1e-6) {
          const mid = coneAtFrom ? from + screw.countersinkDepth : to - screw.countersinkDepth;
          const midRing = ringAt(mid, rInner);
          pushRingBand(start, midRing, cAt(from), cAt(mid));
          pushRingBand(midRing, end, cAt(mid), cAt(to));
        } else {
          pushRingBand(start, end, cAt(from), cAt(to));
        }
      };
      plate(0, w, !inside);
      plate(aN, bN, inside);
    }
  }

  // 6. Flat foot polygon at x + y + z = footD (world Y = 0, normal -Y).
  if (standOnCorner) {
    const footPoly = corner3dFootPolygon(ex, ey, ez, footD);
    for (let k = 1; k + 1 < footPoly.length; k += 1) {
      pushLocalTri(footPoly[0], footPoly[k], footPoly[k + 1], [-1, -1, -1]);
    }
  }

  // Keep unused helper reference clean
  void normToWorld;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const crisp = geometry.toNonIndexed();
  geometry.dispose();
  crisp.computeVertexNormals();
  crisp.computeBoundingBox();
  crisp.computeBoundingSphere();
  return crisp;
}

/** Builds a clean closed two-manifold BufferGeometry from a ShelfConnectorPlan. */
export function createShelfConnectorGeometry(fields: ShelfConnectorFields = {}): THREE.BufferGeometry {
  const plan = shelfConnectorPlan(fields);
  if (plan.type === "corner3d") return buildCorner3dGeometry(plan);
  const inside = plan.countersinkInside;
  const paths = buildConnector2DPaths(plan, 0);
  const outerPts = samplePathToPoints(paths.outer);
  const channelPts = samplePathToPoints(paths.channel);
  const wallIslandPolys = paths.wallIslands.map(samplePathToPoints);

  const positions: number[] = [];
  const indices: number[] = [];
  const vertexMap = new Map<string, number>();

  const addVertex = (x: number, y: number, z: number): number => {
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
    const existing = vertexMap.get(key);
    if (existing !== undefined) return existing;
    const id = positions.length / 3;
    positions.push(x, y, z);
    vertexMap.set(key, id);
    return id;
  };

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    targetNormal: [number, number, number],
    collinearWinding?: "same" | "flip",
  ) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const degenerate = nx * nx + ny * ny + nz * nz < 1e-22;
    if (degenerate && !collinearWinding) return;
    const dot = nx * targetNormal[0] + ny * targetNormal[1] + nz * targetNormal[2];
    const ia = addVertex(a[0], a[1], a[2]);
    const ib = addVertex(b[0], b[1], b[2]);
    const ic = addVertex(c[0], c[1], c[2]);
    if (ia === ib || ib === ic || ic === ia) return;
    const same = degenerate ? collinearWinding === "same" : dot >= 0;
    if (same) indices.push(ia, ib, ic);
    else indices.push(ia, ic, ib);
  };

  const pushQuad = (
    p00: [number, number, number],
    p10: [number, number, number],
    p11: [number, number, number],
    p01: [number, number, number],
    targetNormal: [number, number, number],
  ) => {
    pushTri(p00, p10, p11, targetNormal);
    pushTri(p00, p11, p01, targetNormal);
  };

  const pushHorizontalFace = (y: number, contour: Pt2[], holes: Pt2[][], faceUp: boolean) => {
    const contourV2 = contour.map((p) => new THREE.Vector2(p.x, p.z));
    const holesV2 = holes.map((h) => h.map((p) => new THREE.Vector2(p.x, p.z)));
    const allPts: Pt2[] = [...contour, ...holes.flat()];
    const tris = THREE.ShapeUtils.triangulateShape(contourV2, holesV2);
    const normal: [number, number, number] = faceUp ? [0, 1, 0] : [0, -1, 0];
    // Earcut winds every triangle CCW in (x, z), which points along -Y in 3D: keep collinear
    // 3-vertex bridge triangles with that winding instead of dropping them and leaving open edges.
    const collinearWinding = faceUp ? "flip" : "same";
    for (const [i0, i1, i2] of tris) {
      const a = allPts[i0];
      const b = allPts[i1];
      const c = allPts[i2];
      pushTri([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], normal, collinearWinding);
    }
  };

  const horizontalCircleXZ = (cx: number, cz: number, radius: number): Pt2[] => {
    const ring: Pt2[] = [];
    for (let k = 0; k < HOLE_SEGMENTS; k += 1) {
      const a = (Math.PI * 2 * k) / HOLE_SEGMENTS;
      ring.push({ x: cx + radius * Math.cos(a), z: cz + radius * Math.sin(a) });
    }
    return ring;
  };

  // Connect two aligned rings of 3D points (outward normal pointing INWARD toward the hole center).
  const pushRingBand = (
    ringA: Array<[number, number, number]>,
    ringB: Array<[number, number, number]>,
    centerA: [number, number, number],
    centerB: [number, number, number],
  ) => {
    const n = ringA.length;
    for (let k = 0; k < n; k += 1) {
      const next = (k + 1) % n;
      const a0 = ringA[k];
      const a1 = ringA[next];
      const b0 = ringB[k];
      const b1 = ringB[next];
      // Midpoint of quad minus midpoint of axis points OUTWARD from hole axis;
      // interior hole wall faces INWARD toward the hole axis.
      const mx = (a0[0] + a1[0] + b0[0] + b1[0]) / 4;
      const my = (a0[1] + a1[1] + b0[1] + b1[1]) / 4;
      const mz = (a0[2] + a1[2] + b0[2] + b1[2]) / 4;
      const ax = (centerA[0] + centerB[0]) / 2;
      const ay = (centerA[1] + centerB[1]) / 2;
      const az = (centerA[2] + centerB[2]) / 2;
      const inward: [number, number, number] = [ax - mx, ay - my, az - mz];
      pushQuad(a0, a1, b1, b0, inward);
    }
  };

  // 1. Base bottom face (y = 0) with underside base-screw holes (using strictly non-collinear corners).
  const outerChains = splitCollinearChains(outerPts);
  const outerBottomPts = outerChains.map((c) => c.start);
  const baseBottomHoles = plan.baseScrews.map((s) => horizontalCircleXZ(s.x, s.z, (inside ? s.holeDiameter : s.effectiveHead) / 2));
  pushHorizontalFace(0, outerBottomPts, baseBottomHoles, false);

  // 2. Base outer vertical band (y = 0 .. base), fanning open-arm segments cleanly up to their split vertices at y = base.
  for (const { start, end, topChain } of outerChains) {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const len = Math.hypot(dx, dz);
    if (len <= 1e-7) continue;
    const normal: [number, number, number] = [-dz / len, 0, dx / len];
    if (topChain.length <= 2) {
      pushQuad([start.x, 0, start.z], [end.x, 0, end.z], [end.x, plan.base, end.z], [start.x, plan.base, start.z], normal);
    } else {
      const last = topChain[topChain.length - 1];
      pushTri([start.x, 0, start.z], [end.x, 0, end.z], [last.x, plan.base, last.z], normal);
      for (let k = topChain.length - 2; k >= 0; k -= 1) {
        const hi = topChain[k + 1];
        const lo = topChain[k];
        pushTri([start.x, 0, start.z], [hi.x, plan.base, hi.z], [lo.x, plan.base, lo.z], normal);
      }
    }
  }

  // 3. Channel floor face (y = base) with straight base-screw holes.
  const baseTopHoles = plan.baseScrews.map((s) => horizontalCircleXZ(s.x, s.z, (inside ? s.effectiveHead : s.holeDiameter) / 2));
  pushHorizontalFace(plan.base, channelPts, baseTopHoles, true);

  // 4. Base screw hole interiors (underside cone + vertical shaft cylinder).
  for (const screw of plan.baseScrews) {
    const rOuter = screw.effectiveHead / 2;
    const rInner = screw.holeDiameter / 2;
    const ringAt = (y: number, r: number): Array<[number, number, number]> => horizontalCircleXZ(screw.x, screw.z, r).map((p) => [p.x, y, p.z]);
    const bottomRing = ringAt(0, inside ? rInner : rOuter);
    const topRing = ringAt(plan.base, inside ? rOuter : rInner);
    if (screw.countersinkDepth > 1e-6) {
      const midY = inside ? plan.base - screw.countersinkDepth : screw.countersinkDepth;
      const midRing = ringAt(midY, rInner);
      pushRingBand(bottomRing, midRing, [screw.x, 0, screw.z], [screw.x, midY, screw.z]);
      pushRingBand(midRing, topRing, [screw.x, midY, screw.z], [screw.x, plan.base, screw.z]);
    } else {
      pushRingBand(bottomRing, topRing, [screw.x, 0, screw.z], [screw.x, plan.base, screw.z]);
    }
  }

  // 5. Collect all planar side-screw wall openings so wall panels punch them cleanly.
  const sideOpenings: PlanarHoleOpening[] = [];
  for (const screw of plan.sideScrews) {
    const rOuter = screw.effectiveHead / 2;
    const rInner = screw.holeDiameter / 2;
    for (const wallHole of screw.walls) {
      const e1x = Math.abs(wallHole.nz) > 0.5 ? 1 : 0;
      const e1z = Math.abs(wallHole.nz) > 0.5 ? 0 : 1;
      sideOpenings.push({
        x: wallHole.outerX,
        y: screw.y,
        z: wallHole.outerZ,
        nx: wallHole.nx,
        nz: wallHole.nz,
        radius: inside ? rInner : rOuter,
        e1x,
        e1z,
      });
      sideOpenings.push({
        x: wallHole.innerX,
        y: screw.y,
        z: wallHole.innerZ,
        nx: -wallHole.nx,
        nz: -wallHole.nz,
        radius: inside ? rOuter : rInner,
        e1x,
        e1z,
      });
    }
  }

  // 6. Wall islands: top cap (y = totalHeight) and vertical side panels (y = base .. totalHeight), punching any side-screw holes.
  for (const island of wallIslandPolys) {
    pushHorizontalFace(plan.totalHeight, island, [], true);
    for (let i = 0; i < island.length; i += 1) {
      const p0 = island[i];
      const p1 = island[(i + 1) % island.length];
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const len = Math.hypot(dx, dz);
      if (len <= 1e-7) continue;
      const tx = dx / len;
      const tz = dz / len;
      const nx = -tz;
      const nz = tx;
      const normal: [number, number, number] = [nx, 0, nz];

      // Find all side-screw openings lying on this vertical rectangle.
      const panelHoles = sideOpenings.filter((o) => {
        if (nx * o.nx + nz * o.nz < 0.999) return false;
        const planeDist = Math.abs((o.x - p0.x) * nx + (o.z - p0.z) * nz);
        if (planeDist > 1e-3) return false;
        const u = (o.x - p0.x) * tx + (o.z - p0.z) * tz;
        return u > o.radius + 1e-3 && u < len - o.radius - 1e-3;
      });

      if (panelHoles.length === 0) {
        pushQuad([p0.x, plan.base, p0.z], [p1.x, plan.base, p1.z], [p1.x, plan.totalHeight, p1.z], [p0.x, plan.totalHeight, p0.z], normal);
      } else {
        const rect2D: THREE.Vector2[] = [
          new THREE.Vector2(0, plan.base),
          new THREE.Vector2(len, plan.base),
          new THREE.Vector2(len, plan.totalHeight),
          new THREE.Vector2(0, plan.totalHeight),
        ];
        const rect3D: Array<[number, number, number]> = [
          [p0.x, plan.base, p0.z],
          [p1.x, plan.base, p1.z],
          [p1.x, plan.totalHeight, p1.z],
          [p0.x, plan.totalHeight, p0.z],
        ];
        const holes2D: THREE.Vector2[][] = [];
        const all3D: Array<[number, number, number]> = [...rect3D];
        for (const o of panelHoles) {
          const ring2D: THREE.Vector2[] = [];
          for (let k = 0; k < HOLE_SEGMENTS; k += 1) {
            const a = (Math.PI * 2 * k) / HOLE_SEGMENTS;
            const c = Math.cos(a) * o.radius;
            const s = Math.sin(a) * o.radius;
            const px = o.x + o.e1x * c;
            const py = o.y + s;
            const pz = o.z + o.e1z * c;
            const u = (px - p0.x) * tx + (pz - p0.z) * tz;
            ring2D.push(new THREE.Vector2(u, py));
            all3D.push([px, py, pz]);
          }
          holes2D.push(ring2D);
        }
        const tris = THREE.ShapeUtils.triangulateShape(rect2D, holes2D);
        for (const [i0, i1, i2] of tris) {
          pushTri(all3D[i0], all3D[i1], all3D[i2], normal);
        }
      }
    }
  }

  // 7. Side screw hole interiors (outer cone + horizontal shaft cylinder through each wall).
  for (const screw of plan.sideScrews) {
    const rOuter = screw.effectiveHead / 2;
    const rInner = screw.holeDiameter / 2;
    for (const wallHole of screw.walls) {
      const e1x = Math.abs(wallHole.nz) > 0.5 ? 1 : 0;
      const e1z = Math.abs(wallHole.nz) > 0.5 ? 0 : 1;
      const ringAt = (cx: number, cz: number, r: number): Array<[number, number, number]> => {
        const ring: Array<[number, number, number]> = [];
        for (let k = 0; k < HOLE_SEGMENTS; k += 1) {
          const a = (Math.PI * 2 * k) / HOLE_SEGMENTS;
          ring.push([cx + e1x * r * Math.cos(a), screw.y + r * Math.sin(a), cz + e1z * r * Math.cos(a)]);
        }
        return ring;
      };
      const outerRing = ringAt(wallHole.outerX, wallHole.outerZ, inside ? rInner : rOuter);
      const innerRing = ringAt(wallHole.innerX, wallHole.innerZ, inside ? rOuter : rInner);
      if (screw.countersinkDepth > 1e-6) {
        const midX = inside ? wallHole.innerX + wallHole.nx * screw.countersinkDepth : wallHole.outerX - wallHole.nx * screw.countersinkDepth;
        const midZ = inside ? wallHole.innerZ + wallHole.nz * screw.countersinkDepth : wallHole.outerZ - wallHole.nz * screw.countersinkDepth;
        const midRing = ringAt(midX, midZ, rInner);
        pushRingBand(outerRing, midRing, [wallHole.outerX, screw.y, wallHole.outerZ], [midX, screw.y, midZ]);
        pushRingBand(midRing, innerRing, [midX, screw.y, midZ], [wallHole.innerX, screw.y, wallHole.innerZ]);
      } else {
        pushRingBand(outerRing, innerRing, [wallHole.outerX, screw.y, wallHole.outerZ], [wallHole.innerX, screw.y, wallHole.innerZ]);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  // Keep crisp flat/crease shading while preserving indexed topology via non-indexed normals only on draw if needed;
  // matching turningKnob / other parametric shapes, computeVertexNormals on non-indexed gives crisp edges.
  const crisp = geometry.toNonIndexed();
  geometry.dispose();
  crisp.computeVertexNormals();
  crisp.computeBoundingBox();
  crisp.computeBoundingSphere();
  return crisp;
}

// ---------------------------------------------------------------------------
// Shape field extraction, node-keeping, resizing, scaling, and MCP patches
// ---------------------------------------------------------------------------

export function shelfConnectorFieldsOf(shape: Partial<WorkplaneShape>): ShelfConnectorFields {
  const out: ShelfConnectorFields = {};
  for (const key of SHELF_CONNECTOR_KEYS) {
    if (shape[key] !== undefined) (out as Record<string, unknown>)[key] = shape[key];
  }
  return out;
}

/**
 * Keeps the connector's node origin stationary in world space when settings change
 * (e.g. changing arm length on a Corner or T extends the open arm tips instead of jumping the corner).
 */
export function shelfConnectorNodeKeepPatch(
  oldShape: Pick<WorkplaneShape, "x" | "z" | "elevation" | "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorZ"> & ShelfConnectorFields,
  nextPlan: ShelfConnectorPlan,
): Partial<WorkplaneShape> {
  const oldPlan = shelfConnectorPlan(shelfConnectorFieldsOf(oldShape));
  const dNodeX = nextPlan.nodeX - oldPlan.nodeX;
  const dNodeZ = nextPlan.nodeZ - oldPlan.nodeZ;
  if (Math.abs(dNodeX) < 1e-9 && Math.abs(dNodeZ) < 1e-9) return {};

  const delta = new THREE.Vector3(
    dNodeX * mirrorSign(oldShape.mirrorX),
    0,
    dNodeZ * mirrorSign(oldShape.mirrorZ),
  ).applyEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(oldShape.rotationX ?? 0),
      THREE.MathUtils.degToRad(oldShape.rotation),
      THREE.MathUtils.degToRad(oldShape.rotationZ ?? 0),
      "XYZ",
    ),
  );

  const patch: Partial<WorkplaneShape> = {
    x: cleanNearZero(oldShape.x - delta.x),
    z: cleanNearZero(oldShape.z - delta.z),
  };
  if (Math.abs(delta.y) > 1e-9) {
    patch.elevation = cleanNearZero((oldShape.elevation ?? 0) - delta.y);
  }
  return patch;
}

/**
 * Resolves a partial edit to a shelf connector into a complete valid patch (including box size,
 * clamped fields, and node-keep position shift) for a single undo step.
 */
export function shelfConnectorResolvedPatch(shape: WorkplaneShape, edits: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const merged: WorkplaneShape = { ...shape, ...edits };
  // When turning on "Different thickness per arm", seed any unset arm with the current common board thickness.
  if (edits.shelfConnectorPerArm === true && !shape.shelfConnectorPerArm) {
    const baseBoard = merged.shelfConnectorBoardThickness ?? DEFAULT_SHELF_CONNECTOR_BOARD;
    if (merged.shelfConnectorBoardRight === undefined) merged.shelfConnectorBoardRight = baseBoard;
    if (merged.shelfConnectorBoardLeft === undefined) merged.shelfConnectorBoardLeft = baseBoard;
    if (merged.shelfConnectorBoardFront === undefined) merged.shelfConnectorBoardFront = baseBoard;
    if (merged.shelfConnectorBoardBack === undefined) merged.shelfConnectorBoardBack = baseBoard;
    if (merged.shelfConnectorBoardBottom === undefined) merged.shelfConnectorBoardBottom = baseBoard;
    if (merged.shelfConnectorBoardSide === undefined) merged.shelfConnectorBoardSide = baseBoard;
  }
  const plan = shelfConnectorPlan(shelfConnectorFieldsOf(merged));
  const nodePatch = shelfConnectorNodeKeepPatch(shape, plan);
  if (edits.x !== undefined) delete nodePatch.x;
  if (edits.z !== undefined) delete nodePatch.z;
  if (edits.elevation !== undefined) delete nodePatch.elevation;
  const resolved: Partial<WorkplaneShape> = {
    ...edits,
    ...nodePatch,
    width: plan.width,
    depth: plan.depth,
    size: Math.max(plan.width, plan.depth),
    height: plan.totalHeight,
    shelfConnectorType: plan.type,
    shelfConnectorBoardThickness: plan.boardThickness,
    shelfConnectorPerArm: plan.perArm,
    shelfConnectorClearance: plan.clearance,
    shelfConnectorArmLength: plan.armLength,
    shelfConnectorGripDepth: plan.gripDepth,
    shelfConnectorWall: plan.wall,
    shelfConnectorBase: plan.base,
    shelfConnectorBaseScrews: plan.baseScrewsEnabled,
    shelfConnectorSideScrews: plan.sideScrewsEnabled,
    shelfConnectorCountersinkInside: plan.countersinkInside,
    shelfConnectorScrewHole: plan.screwHole,
    shelfConnectorScrewHead: plan.screwHead,
  };
  if (plan.type === "corner3d" || shape.shelfConnectorStandOnCorner !== undefined || edits.shelfConnectorStandOnCorner !== undefined) {
    resolved.shelfConnectorStandOnCorner = plan.standOnCorner;
  }
  if (plan.perArm) {
    resolved.shelfConnectorBoardRight = plan.armBoards.right;
    resolved.shelfConnectorBoardLeft = plan.armBoards.left;
    resolved.shelfConnectorBoardFront = plan.armBoards.front;
    resolved.shelfConnectorBoardBack = plan.armBoards.back;
    resolved.shelfConnectorBoardBottom = plan.armBoards.bottom;
    resolved.shelfConnectorBoardSide = plan.armBoards.side;
  }
  if (plan.hasUnequalOpposite) {
    resolved.shelfConnectorAlign = plan.align;
  }
  if (plan.type !== "straight") {
    resolved.shelfConnectorBrace = plan.brace;
    if (plan.brace !== "none") resolved.shelfConnectorBraceSize = plan.braceSize;
  }
  return resolved;
}

function solveCorner3dArmLength(
  baseFields: ShelfConnectorFields,
  dimKey: "width" | "depth" | "totalHeight",
  targetDim: number,
): number {
  const measure = (armLength: number) => shelfConnectorPlan({ ...baseFields, shelfConnectorArmLength: armLength })[dimKey];
  const loVal = measure(SHELF_CONNECTOR_MIN_ARM_LENGTH);
  if (targetDim <= loVal) return SHELF_CONNECTOR_MIN_ARM_LENGTH;
  const hiVal = measure(SHELF_CONNECTOR_MAX_ARM_LENGTH);
  if (targetDim >= hiVal) return SHELF_CONNECTOR_MAX_ARM_LENGTH;
  let lo = SHELF_CONNECTOR_MIN_ARM_LENGTH;
  let hi = SHELF_CONNECTOR_MAX_ARM_LENGTH;
  for (let i = 0; i < 36; i += 1) {
    const mid = (lo + hi) / 2;
    if (measure(mid) < targetDim) lo = mid;
    else hi = mid;
  }
  return round4((lo + hi) / 2);
}

/** A split, rounded, hollowed or cut connector: a body of its own that stretches with its box. */
export const isBakedShelfConnector = (shape: Partial<WorkplaneShape>) =>
  Boolean(shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length);

/**
 * Handles viewport handle drags and typed box dimensions (hooked into `pulleySizedPatch`):
 * - For flat types: width/depth change arm length (one common value); height changes grip depth.
 * - For 3D corner: dragging ANY handle (width, depth or height) changes arm length uniformly.
 * - Board thickness, clearance, wall, base and screw holes are never stretched.
 */
export function shelfConnectorSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "shelfConnector" || isBakedShelfConnector(shape)) return patch;
  const current = shelfConnectorPlan(shelfConnectorFieldsOf(shape));
  const edits: Partial<WorkplaneShape> = {};

  const changeRatio = (next: number | undefined, prev: number) =>
    typeof next === "number" && Number.isFinite(next) && next > 0 && prev > 0 && Math.abs(next - prev) > 1e-6
      ? Math.abs(Math.log(next / prev))
      : 0;

  const wChange = changeRatio(patch.width, current.width);
  const dChange = changeRatio(patch.depth, current.depth);
  const hChange = changeRatio(patch.height, current.totalHeight);

  if (current.type === "corner3d") {
    const maxChange = Math.max(wChange, dChange, hChange);
    if (maxChange > 0) {
      const baseFields = shelfConnectorFieldsOf({ ...shape, ...patch });
      if (hChange >= wChange && hChange >= dChange) {
        edits.shelfConnectorArmLength = solveCorner3dArmLength(baseFields, "totalHeight", patch.height as number);
      } else if (dChange > wChange) {
        edits.shelfConnectorArmLength = solveCorner3dArmLength(baseFields, "depth", patch.depth as number);
      } else {
        edits.shelfConnectorArmLength = solveCorner3dArmLength(baseFields, "width", patch.width as number);
      }
    }
    const nextPlan = shelfConnectorPlan(shelfConnectorFieldsOf({ ...shape, ...patch, ...edits }));
    return {
      ...patch,
      ...edits,
      width: nextPlan.width,
      depth: nextPlan.depth,
      size: Math.max(nextPlan.width, nextPlan.depth),
      height: nextPlan.totalHeight,
      shelfConnectorArmLength: nextPlan.armLength,
      ...(nextPlan.brace !== "none" ? { shelfConnectorBraceSize: nextPlan.braceSize } : {}),
    };
  }

  const xArmsCount = current.type === "corner" ? 1 : 2;
  const zArmsCount = current.type === "straight" ? 0 : current.type === "cross" ? 2 : 1;

  if (wChange > 0 || (dChange > 0 && zArmsCount > 0)) {
    const useDepth = zArmsCount > 0 && dChange > wChange + 1e-6;
    const rawArmLength = useDepth
      ? ((patch.depth as number) - current.nodeSpanZ) / zArmsCount
      : ((patch.width as number) - current.nodeSpanX) / xArmsCount;
    edits.shelfConnectorArmLength = round4(clamp(rawArmLength, SHELF_CONNECTOR_MIN_ARM_LENGTH, SHELF_CONNECTOR_MAX_ARM_LENGTH));
  }

  if (typeof patch.height === "number" && Number.isFinite(patch.height) && patch.height > 0 && Math.abs(patch.height - current.totalHeight) > 1e-6) {
    edits.shelfConnectorGripDepth = round4(clamp(patch.height - current.base, SHELF_CONNECTOR_MIN_GRIP_DEPTH, SHELF_CONNECTOR_MAX_GRIP_DEPTH));
  }

  const nextPlan = shelfConnectorPlan(shelfConnectorFieldsOf({ ...shape, ...patch, ...edits }));
  return {
    ...patch,
    ...edits,
    width: nextPlan.width,
    depth: nextPlan.depth,
    size: Math.max(nextPlan.width, nextPlan.depth),
    height: nextPlan.totalHeight,
    shelfConnectorArmLength: nextPlan.armLength,
    shelfConnectorGripDepth: nextPlan.gripDepth,
    ...(nextPlan.type !== "straight" && nextPlan.brace !== "none" ? { shelfConnectorBraceSize: nextPlan.braceSize } : {}),
  };
}

/**
 * Scales the connector by percent or inside a stretched group:
 * changes only arm length (from horizontal scale) and grip depth (from height scale);
 * board thickness, clearance, wall, base and screw holes are never stretched.
 */
export function shelfConnectorScaledPatch(
  shape: WorkplaneShape,
  scaleX: number,
  scaleZ = scaleX,
  scaleHeight = scaleX,
): Partial<WorkplaneShape> {
  if (shape.kind !== "shelfConnector" || isBakedShelfConnector(shape)) return {};
  const current = shelfConnectorPlan(shelfConnectorFieldsOf(shape));
  const target: Partial<WorkplaneShape> = {};
  if (Math.abs(scaleX - 1) > 1e-6) target.width = round4(current.width * scaleX);
  if (Math.abs(scaleZ - 1) > 1e-6) target.depth = round4(current.depth * scaleZ);
  if (Math.abs(scaleHeight - 1) > 1e-6) target.height = round4(current.totalHeight * scaleHeight);
  return shelfConnectorSizedPatch(shape, target);
}

/**
 * Resolves an AI bridge (MCP) update on a shelf connector: validates enums/booleans,
 * maps box width/depth/height onto armLength/gripDepth when explicit parameters were omitted,
 * and resolves clamping and node-keeping.
 */
export function shelfConnectorMcpUpdatePatch(
  target: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  params: Record<string, unknown>,
): Partial<WorkplaneShape> {
  if (isBakedShelfConnector(target)) return patch;
  validateShelfConnectorMcpParams(params);
  const basePatch: Partial<WorkplaneShape> = { ...patch };

  // If any per-arm thickness is passed explicitly without shelfConnectorPerArm, enable perArm automatically.
  const hasPerArmParam =
    params.shelfConnectorBoardRight !== undefined
    || params.shelfConnectorBoardLeft !== undefined
    || params.shelfConnectorBoardFront !== undefined
    || params.shelfConnectorBoardBack !== undefined
    || params.shelfConnectorBoardBottom !== undefined
    || params.shelfConnectorBoardSide !== undefined;
  if (hasPerArmParam && params.shelfConnectorPerArm === undefined && !target.shelfConnectorPerArm) {
    basePatch.shelfConnectorPerArm = true;
  }

  // If box width/depth/height were requested without explicit armLength/gripDepth, derive them from the post-edit plan.
  const hasBoxWidth = typeof patch.width === "number" && Number.isFinite(patch.width);
  const hasBoxDepth = typeof patch.depth === "number" && Number.isFinite(patch.depth);
  const hasBoxHeight = typeof patch.height === "number" && Number.isFinite(patch.height);
  const nextType = normalizeShelfConnectorType(basePatch.shelfConnectorType ?? target.shelfConnectorType);

  if (
    (params.shelfConnectorArmLength === undefined && (hasBoxWidth || hasBoxDepth || (nextType === "corner3d" && hasBoxHeight)))
    || (nextType !== "corner3d" && params.shelfConnectorGripDepth === undefined && hasBoxHeight)
  ) {
    const intermediate: WorkplaneShape = { ...target, ...basePatch };
    const sized = shelfConnectorSizedPatch(intermediate, {
      ...(params.shelfConnectorArmLength === undefined && hasBoxWidth ? { width: patch.width } : {}),
      ...(params.shelfConnectorArmLength === undefined && hasBoxDepth ? { depth: patch.depth } : {}),
      ...((params.shelfConnectorGripDepth === undefined || nextType === "corner3d") && hasBoxHeight ? { height: patch.height } : {}),
    });
    if (params.shelfConnectorArmLength === undefined && sized.shelfConnectorArmLength !== undefined) {
      basePatch.shelfConnectorArmLength = sized.shelfConnectorArmLength;
    }
    if (nextType !== "corner3d" && params.shelfConnectorGripDepth === undefined && sized.shelfConnectorGripDepth !== undefined) {
      basePatch.shelfConnectorGripDepth = sized.shelfConnectorGripDepth;
    }
  }

  return shelfConnectorResolvedPatch(target, basePatch);
}

// Keep unused-export helpers explicitly referenced for consumers
export { isShelfConnectorType, isShelfConnectorAlign, isShelfConnectorBrace, normalizeShelfConnectorType, normalizeShelfConnectorAlign, normalizeShelfConnectorBrace, validateShelfConnectorMcpParams };
