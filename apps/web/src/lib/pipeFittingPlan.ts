/*
 * Pure geometry plan, limits, bounding frame, end-A anchor preservation, and resize/scale math
 * for the parametric Pipe fitting shape (Discussion #3212).
 *
 * ZERO three.js imports so workplaneSettings, CAD worker, and tests can import it without cycles.
 *
 * Coordinate convention:
 * - Stands on end A with its rim flat on the build plate (Y = 0), axis upright along +Y.
 * - Lies in the XY plane; elbow end B and tee/wye branch C reach toward +X (right).
 * - Local frame is centred on X and Z (x in [-width/2, +width/2], z in [-depth/2, +depth/2])
 *   with bottom at Y = 0 and top at Y = height.
 * - End A's centre axis is at local (xOffset, 0, 0); its rim is at Y = yOffset, which is 0 unless an elbow bent past
 *   90 degrees reaches further down with end B: then the fitting stands on end B.
 */

import {
  DEFAULT_PIPE_FITTING_CLEARANCE,
  DEFAULT_PIPE_FITTING_CONNECTION,
  DEFAULT_PIPE_FITTING_DIAMETER,
  DEFAULT_PIPE_FITTING_LENGTH,
  DEFAULT_PIPE_FITTING_MIDDLE_LENGTH,
  DEFAULT_PIPE_FITTING_WALL,
  PIPE_FITTING_BEND_RADIUS_MARGIN,
  PIPE_FITTING_CURVED_TEE_JUNCTION_ANGLE,
  PIPE_FITTING_CURVED_WYE_JUNCTION_ANGLE,
  PIPE_FITTING_ELBOW_END_GAP,
  PIPE_FITTING_KEYS,
  PIPE_FITTING_MAX_BEND_RADIUS_FACTOR,
  PIPE_FITTING_MAX_CLEARANCE,
  PIPE_FITTING_MAX_DIAMETER,
  PIPE_FITTING_MAX_LENGTH,
  PIPE_FITTING_MAX_MIDDLE_LENGTH,
  PIPE_FITTING_MAX_STOP_LEDGE,
  PIPE_FITTING_MAX_STRAIGHT,
  PIPE_FITTING_MAX_WALL,
  PIPE_FITTING_MIN_CLEARANCE,
  PIPE_FITTING_MIN_DIAMETER,
  PIPE_FITTING_MIN_LENGTH,
  PIPE_FITTING_MIN_MIDDLE_LENGTH,
  PIPE_FITTING_MIN_SPIGOT_PASSAGE,
  PIPE_FITTING_MIN_STOP_OPEN_RATIO,
  PIPE_FITTING_MIN_WALL,
  normalizePipeFittingConnection,
  normalizePipeFittingType,
  pipeFittingAngleBounds,
  pipeFittingEndsForType,
  pipeFittingHasAngle,
  pipeFittingHasBendRadius,
  pipeFittingHasEndC,
  pipeFittingHasEndD,
  pipeFittingSupportsCurvedBranch,
  validatePipeFittingMcpParams,
  type PipeFittingConnection,
  type PipeFittingEndId,
  type PipeFittingFields,
  type PipeFittingType,
} from "@/lib/pipeFittingSettings";
import {
  buildSocketProfiles,
  cleanSocketProfile,
  SOCKET_SQRT2_MINUS_1,
  socketInnerRadius,
  type SocketProfilePoint,
} from "@/lib/pipeSocketMath";
import type { WorkplaneShape } from "@/types/layerling";

export * from "@/lib/pipeFittingSettings";

const SQRT2_MINUS_1 = SOCKET_SQRT2_MINUS_1;
const DEG2RAD = Math.PI / 180;
const EPS = 1e-6;
/** Straight collar beyond the exact outer cylinder intersection seam so sockets/cones never kiss the seam edge. */
const JUNCTION_CLEARANCE = 1;
/** Minimum gap kept between a curved branch (torus or end C) and the run or end B socket (mm). */
const CURVED_BRANCH_CLEAR_GAP = 1.5;
/** Angular margin kept past the highest x=0 torus seam on a double elbow so full circles reach ends B and C cleanly. */
const DOUBLE_ELBOW_SEAM_ANGLE_MARGIN = 6 * DEG2RAD;

const round4 = (value: number) => Math.round(value * 10000) / 10000;
const ceil2 = (value: number) => Math.ceil(value * 100 - 1e-9) / 100;
const floor2 = (value: number) => Math.floor(value * 100 + 1e-9) / 100;
const cleanNearZero = (value: number) => (Math.abs(value) < 0.005 ? 0 : value);
const mirrorSign = (value?: boolean) => (value ? -1 : 1);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const finite = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

/** A station (s along the end axis inward from the rim, radius r). */
export type PipeFittingProfilePoint = SocketProfilePoint;

export type PipeFittingEndPlan = {
  id: PipeFittingEndId;
  connection: PipeFittingConnection;
  /** Normalized nominal pipe diameter (OD for socket, ID for spigot). */
  diameter: number;
  /** Normalized socket depth or spigot reach. */
  length: number;
  /** Inner radius at the open rim. */
  rimInnerRadius: number;
  /** Outer radius at the open rim. */
  rimOuterRadius: number;
  /** Free passage radius behind the stop (socket) or inside the spigot. */
  passageRadius: number;
  /** Stop ledge width per side (0 for spigot). */
  stopLedge: number;
  /** Total axial length from the open rim (s = 0) until both outer and inner reach body radii. */
  totalEndLength: number;
  /** Outer radius profile from rim (s = 0) to s = totalEndLength (ending at bodyOuterRadius). */
  outerProfile: PipeFittingProfilePoint[];
  /** Inner radius profile from rim (s = 0) to s = totalEndLength (ending at bodyInnerRadius). */
  innerProfile: PipeFittingProfilePoint[];
  /** Elbow: straight pipe of the body's size between the end's cones and the bend, already part of totalEndLength (mm). */
  straight: number;
  /** Elbow: from the centre of the bend to the opening (see `elbowCentreOffset`); its least and largest value (mm). 0 elsewhere. */
  centre: number;
  minCentre: number;
  maxCentre: number;
};

export type PipeFittingLimits = {
  minSpigotDiameter: number;
  maxWall: number;
  maxClearance: number;
  hasSpigot: boolean;
  /** True when at least one active spigot restricts wall or clearance below its global maximum. */
  spigotRestrictsWallOrClearance: boolean;
  minBendRadius: number;
  maxBendRadius: number;
  defaultBendRadius: number;
};

export type PipeFittingPlan = {
  type: PipeFittingType;
  /** True on a tee or wye whose branch leaves the run at a shallow angle and curves smoothly to the outlet (Discussion #3230). */
  curvedBranch: boolean;
  /** Bend angle (elbow: 15..180) or branch outlet angle from run +Y (tee: 90, wye: 30..60, curved wye: 60..90), in degrees. */
  angle: number;
  angleRad: number;
  /** Angle from run +Y where the branch cylinder meets the run (equals angleRad when straight; 60 deg for curved tee, 45 deg for curved wye). */
  junctionAngleRad: number;
  wall: number;
  clearance: number;
  /** Body passage radius (largest passage of all active ends). */
  bodyInnerRadius: number;
  /** Body outer radius (bodyInnerRadius + wall). */
  bodyOuterRadius: number;
  /** Smallest free passage diameter across all active ends (mm). */
  smallestPassage: number;
  /** Centre-line bend radius for elbow or curved branch (mm). */
  bendRadius: number;
  /** Straight middle piece between the two ends' cones on a coupler (0..200 mm, default 0). */
  middleLength: number;
  ends: {
    a: PipeFittingEndPlan;
    b: PipeFittingEndPlan;
    c: PipeFittingEndPlan;
    d: PipeFittingEndPlan;
  };
  activeEnds: readonly PipeFittingEndId[];
  /** For tee/wye/cross/doubleWye: Y coordinate of the junction centre (measured from build plate Y = 0). */
  junctionY: number;
  /** For tee/wye/cross/doubleWye: straight distance from junction centre along -Y to start of end A transition. */
  juncA: number;
  /** For tee/wye/cross/doubleWye: straight distance from junction centre along +Y to start of end B transition. */
  juncB: number;
  /** For tee/wye/cross/doubleWye: straight distance from junction centre along branch C axis to start of end C transition (or start of bend when curved). */
  juncC: number;
  /** For cross/doubleWye: straight distance from junction centre along branch D (-X) axis to start of end D transition. */
  juncD: number;
  /** For curved tee/wye: extra straight body-radius neck after the torus bend before end C transition (mm, usually 0). */
  branchOutStraight: number;
  /** For curved tee/wye: uncentered (x from end A axis, y from build plate) point where the branch bend starts. */
  bendStart: [number, number];
  /** For curved tee/wye: uncentered (x, y) centre of the branch bend torus. */
  bendCenter: [number, number];
  /** For curved tee/wye: uncentered (x, y) point where the branch bend ends. */
  bendEnd: [number, number];
  /** Total run height for tee/wye/cross/doubleWye (from rim A at y = 0 to rim B at y = runHeight). */
  runHeight: number;
  /** Total branch reach for tee/wye/cross/doubleWye (from junction centre to rim C along branch path). */
  branchTotalLength: number;
  /** Total branch D reach for cross/doubleWye (from junction centre to rim D along branch D axis). */
  branchDTotalLength: number;
  /** Exact bounding box extents in local frame. */
  width: number;
  height: number;
  depth: number;
  /** Uncentered X bounds [rawMinX, rawMaxX] relative to end A axis at x = 0. */
  rawMinX: number;
  rawMaxX: number;
  /** Local X coordinate of end A's centre axis (= -(rawMinX + rawMaxX) / 2). */
  xOffset: number;
  /** Local Y coordinate of end A's rim: 0, or how much further down end B of an elbow past 90 degrees reaches. */
  yOffset: number;
  /** Dynamic field limits for the inspector. */
  limits: PipeFittingLimits;
};

/** Minimum valid spigot diameter for a given wall thickness and clearance. */
export function pipeFittingMinSpigotDiameter(wall: number, clearance: number): number {
  return Math.max(
    PIPE_FITTING_MIN_DIAMETER,
    ceil2(2 * wall + 2 * clearance + PIPE_FITTING_MIN_SPIGOT_PASSAGE),
  );
}

/** Deduplicates nearly identical consecutive (s, r) profile points. */
const cleanProfile = cleanSocketProfile;

/**
 * Deduplicates consecutive coincident points and collapses intermediate collinear points
 * along an axial `(s, r)` profile so equal-radius cylinders or matching cones never carry
 * needless split edges, zero-width rings, or double faces.
 */
export function simplifyAxialProfile(points: PipeFittingProfilePoint[]): PipeFittingProfilePoint[] {
  const deduped = cleanProfile(points);
  if (deduped.length <= 2) return deduped;
  const out: PipeFittingProfilePoint[] = [deduped[0]];
  for (let i = 1; i < deduped.length; i += 1) {
    const next = deduped[i];
    while (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const ds1 = b.s - a.s;
      const dr1 = b.r - a.r;
      const ds2 = next.s - a.s;
      const dr2 = next.r - a.r;
      const len = Math.hypot(ds2, dr2);
      const cross = Math.abs(ds1 * dr2 - dr1 * ds2);
      const forwardDot = ds1 * (next.s - b.s) + dr1 * (next.r - b.r);
      if (len < EPS || (cross <= EPS * len && forwardDot >= -EPS)) {
        out.pop();
      } else {
        break;
      }
    }
    const prev = out[out.length - 1];
    if (Math.abs(prev.s - next.s) >= EPS || Math.abs(prev.r - next.r) >= EPS) {
      out.push(next);
    }
  }
  return out;
}

/**
 * Combined, collinear-simplified outer and inner axial profiles `(s in [0, height], r)` for a
 * straight coupler (Discussion #3231), shared by display mesh, exact OCCT solid, and tests.
 */
export function couplerProfiles(plan: PipeFittingPlan): {
  outerProfile: PipeFittingProfilePoint[];
  innerProfile: PipeFittingProfilePoint[];
} {
  const totalHeight = plan.ends.a.totalEndLength + plan.middleLength + plan.ends.b.totalEndLength;
  const revB = (profile: PipeFittingProfilePoint[]) =>
    [...profile].reverse().map((pt) => ({ s: totalHeight - pt.s, r: pt.r }));
  return {
    outerProfile: simplifyAxialProfile([...plan.ends.a.outerProfile, ...revB(plan.ends.b.outerProfile)]),
    innerProfile: simplifyAxialProfile([...plan.ends.a.innerProfile, ...revB(plan.ends.b.innerProfile)]),
  };
}

const NO_CENTRE = { straight: 0, centre: 0, minCentre: 0, maxCentre: 0 };

/**
 * From the end of an elbow's bend to its centre, along the end's axis: up to 90 degrees the centre is where the two axes
 * cross, as fittings are measured. That point runs away towards 180 degrees, so past 90 it stays level with the outermost
 * point of the centre line: on a U-bend the measure is the drop from the top of the bend to the opening.
 */
export function elbowCentreOffset(bendRadius: number, angleRad: number): number {
  return bendRadius * Math.tan(Math.min(angleRad, Math.PI / 2) / 2);
}

/** An elbow's end with the straight piece that brings its opening to `wanted` from the centre of the bend. */
function withElbowStraight(end: PipeFittingEndPlan, offset: number, wanted: unknown): PipeFittingEndPlan {
  const minCentre = round4(offset + end.totalEndLength);
  const maxCentre = round4(minCentre + PIPE_FITTING_MAX_STRAIGHT);
  const centre = round4(clamp(finite(wanted, minCentre), minCentre, maxCentre));
  const straight = round4(centre - minCentre);
  if (straight < 1e-3) return { ...end, straight: 0, centre: minCentre, minCentre, maxCentre };
  const totalEndLength = end.totalEndLength + straight;
  // A profile that already ends in a piece of the body's pipe is only made longer, so no seam is left in it.
  const longer = (profile: PipeFittingProfilePoint[]) => {
    const last = profile[profile.length - 1];
    const before = profile[profile.length - 2];
    const kept = before && Math.abs(before.r - last.r) < EPS ? profile.slice(0, -1) : profile;
    return [...kept, { s: totalEndLength, r: last.r }];
  };
  return {
    ...end,
    straight,
    centre,
    minCentre,
    maxCentre,
    totalEndLength,
    outerProfile: longer(end.outerProfile),
    innerProfile: longer(end.innerProfile),
  };
}

function buildEndPlan(
  id: PipeFittingEndId,
  connection: PipeFittingConnection,
  diameter: number,
  length: number,
  wall: number,
  clearance: number,
  bodyInnerRadius: number,
): PipeFittingEndPlan {
  const bodyOuterRadius = bodyInnerRadius + wall;

  if (connection === "spigot") {
    const rOut = diameter / 2 - clearance;
    const rPass = rOut - wall;
    const delta = Math.max(0, bodyInnerRadius - rPass);

    if (delta <= EPS) {
      return {
        id,
        connection,
        diameter,
        length,
        rimInnerRadius: rPass,
        rimOuterRadius: rOut,
        passageRadius: rPass,
        stopLedge: 0,
        totalEndLength: length,
        outerProfile: cleanProfile([
          { s: 0, r: rOut },
          { s: length, r: bodyOuterRadius },
        ]),
        innerProfile: cleanProfile([
          { s: 0, r: rPass },
          { s: length, r: bodyInnerRadius },
        ]),
        ...NO_CENTRE,
      };
    }

    const sOutEnd = length + delta;
    const sInStart = length + wall * SQRT2_MINUS_1;
    const sInEnd = sInStart + delta;
    const totalEndLength = sInEnd;

    return {
      id,
      connection,
      diameter,
      length,
      rimInnerRadius: rPass,
      rimOuterRadius: rOut,
      passageRadius: rPass,
      stopLedge: 0,
      totalEndLength,
      outerProfile: cleanProfile([
        { s: 0, r: rOut },
        { s: length, r: rOut },
        { s: sOutEnd, r: bodyOuterRadius },
        { s: totalEndLength, r: bodyOuterRadius },
      ]),
      innerProfile: cleanProfile([
        { s: 0, r: rPass },
        { s: sInStart, r: rPass },
        { s: sInEnd, r: bodyInnerRadius },
      ]),
      ...NO_CENTRE,
    };
  }

  // Socket end (shared coaxial socket math from pipeSocketMath.ts)
  const rSockIn = socketInnerRadius(diameter, clearance);
  const minOpenRadius = (PIPE_FITTING_MIN_STOP_OPEN_RATIO * diameter) / 2;
  const stopLedge = Math.max(0, Math.min(wall, PIPE_FITTING_MAX_STOP_LEDGE, rSockIn - minOpenRadius));
  const socket = buildSocketProfiles({
    pipeOuterDiameter: diameter,
    depth: length,
    wall,
    clearance,
    bodyInnerRadius,
    stopLedge,
  });

  return {
    id,
    connection,
    diameter,
    length,
    rimInnerRadius: socket.rimInnerRadius,
    rimOuterRadius: socket.rimOuterRadius,
    passageRadius: socket.passageRadius,
    stopLedge: socket.stopLedge,
    totalEndLength: socket.totalEndLength,
    outerProfile: socket.outerProfile,
    innerProfile: socket.innerProfile,
    ...NO_CENTRE,
  };
}

/**
 * Computes the complete, self-consistent geometry plan for a pipe fitting.
 * Shared by display mesh, exact OCCT solid, bounding frame, inspector, and MCP.
 */
export function pipeFittingPlan(fields: PipeFittingFields = {}): PipeFittingPlan {
  const type = normalizePipeFittingType(fields.pipeFittingType);
  const supportsCurved = pipeFittingSupportsCurvedBranch(type);
  const hasEndC = pipeFittingHasEndC(type);
  const hasEndD = pipeFittingHasEndD(type);
  const curvedBranch = supportsCurved && Boolean(fields.pipeFittingCurvedBranch);
  const activeEnds = pipeFittingEndsForType(type);
  const angleBounds = pipeFittingAngleBounds(type, curvedBranch);
  const angle = type === "tee" || type === "cross"
    ? 90
    : round4(clamp(finite(fields.pipeFittingAngle, angleBounds.fallback), angleBounds.min, angleBounds.max));
  const angleRad = angle * DEG2RAD;
  const junctionAngleRad = curvedBranch
    ? (type === "tee" ? PIPE_FITTING_CURVED_TEE_JUNCTION_ANGLE : PIPE_FITTING_CURVED_WYE_JUNCTION_ANGLE) * DEG2RAD
    : angleRad;
  const middleLength = round4(
    clamp(finite(fields.pipeFittingMiddleLength, DEFAULT_PIPE_FITTING_MIDDLE_LENGTH), PIPE_FITTING_MIN_MIDDLE_LENGTH, PIPE_FITTING_MAX_MIDDLE_LENGTH),
  );

  const connA = normalizePipeFittingConnection(fields.pipeFittingEndAConnection);
  const connB = normalizePipeFittingConnection(fields.pipeFittingEndBConnection);
  const connC = normalizePipeFittingConnection(fields.pipeFittingEndCConnection);
  const connD = normalizePipeFittingConnection(fields.pipeFittingEndDConnection);

  const wall = round4(clamp(finite(fields.pipeFittingWall, DEFAULT_PIPE_FITTING_WALL), PIPE_FITTING_MIN_WALL, PIPE_FITTING_MAX_WALL));
  const clearance = round4(clamp(finite(fields.pipeFittingClearance, DEFAULT_PIPE_FITTING_CLEARANCE), PIPE_FITTING_MIN_CLEARANCE, PIPE_FITTING_MAX_CLEARANCE));

  const minSpigD = pipeFittingMinSpigotDiameter(wall, clearance);

  const normDiam = (raw: unknown, conn: PipeFittingConnection) => {
    const d = clamp(finite(raw, DEFAULT_PIPE_FITTING_DIAMETER), PIPE_FITTING_MIN_DIAMETER, PIPE_FITTING_MAX_DIAMETER);
    return round4(conn === "spigot" ? Math.max(d, minSpigD) : d);
  };
  const normLen = (raw: unknown) =>
    round4(clamp(finite(raw, DEFAULT_PIPE_FITTING_LENGTH), PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH));

  const diamA = normDiam(fields.pipeFittingEndADiameter, connA);
  const diamB = normDiam(fields.pipeFittingEndBDiameter, connB);
  const diamC = normDiam(fields.pipeFittingEndCDiameter, connC);
  const diamD = normDiam(fields.pipeFittingEndDDiameter, connD);

  const lenA = normLen(fields.pipeFittingEndALength);
  const lenB = normLen(fields.pipeFittingEndBLength);
  const lenC = normLen(fields.pipeFittingEndCLength);
  const lenD = normLen(fields.pipeFittingEndDLength);

  const passageOf = (conn: PipeFittingConnection, d: number) => {
    if (conn === "spigot") return d / 2 - clearance - wall;
    const rSockIn = d / 2 + clearance;
    const minOpen = (PIPE_FITTING_MIN_STOP_OPEN_RATIO * d) / 2;
    const ledge = Math.max(0, Math.min(wall, PIPE_FITTING_MAX_STOP_LEDGE, rSockIn - minOpen));
    return rSockIn - ledge;
  };

  const passA = passageOf(connA, diamA);
  const passB = passageOf(connB, diamB);
  const passC = passageOf(connC, diamC);
  const passD = passageOf(connD, diamD);

  const activePassages = [passA, passB];
  if (hasEndC) activePassages.push(passC);
  if (hasEndD) activePassages.push(passD);
  const bodyInnerRadius = Math.max(...activePassages);
  const bodyOuterRadius = bodyInnerRadius + wall;
  const smallestPassage = round4(2 * Math.min(...activePassages));

  let endA = buildEndPlan("a", connA, diamA, lenA, wall, clearance, bodyInnerRadius);
  let endB = buildEndPlan("b", connB, diamB, lenB, wall, clearance, bodyInnerRadius);
  const endC = buildEndPlan("c", connC, diamC, lenC, wall, clearance, bodyInnerRadius);
  const endD = buildEndPlan("d", connD, diamD, lenD, wall, clearance, bodyInnerRadius);

  // Dynamic limits for the inspector based on active spigot diameters
  const activeSpigotDiams: number[] = [];
  if (connA === "spigot") activeSpigotDiams.push(diamA);
  if (connB === "spigot") activeSpigotDiams.push(diamB);
  if (hasEndC && connC === "spigot") activeSpigotDiams.push(diamC);
  if (hasEndD && connD === "spigot") activeSpigotDiams.push(diamD);

  const hasSpigot = activeSpigotDiams.length > 0;
  const smallestSpigotDiam = hasSpigot ? Math.min(...activeSpigotDiams) : PIPE_FITTING_MAX_DIAMETER;
  const maxWall = hasSpigot
    ? clamp(floor2((smallestSpigotDiam - 2 * clearance - PIPE_FITTING_MIN_SPIGOT_PASSAGE) / 2), PIPE_FITTING_MIN_WALL, PIPE_FITTING_MAX_WALL)
    : PIPE_FITTING_MAX_WALL;
  const maxClearance = hasSpigot
    ? clamp(floor2((smallestSpigotDiam - 2 * wall - PIPE_FITTING_MIN_SPIGOT_PASSAGE) / 2), PIPE_FITTING_MIN_CLEARANCE, PIPE_FITTING_MAX_CLEARANCE)
    : PIPE_FITTING_MAX_CLEARANCE;

  const bodyOuterDiameter = 2 * bodyOuterRadius;
  // Bent past 90 degrees, end B comes back down beside end A: the bend stays wide enough that their rims never touch.
  const backTurn = type === "elbow" && angle > 90 ? Math.abs(Math.cos(angleRad)) : 0;
  const sideBySideRadius = backTurn > 0
    ? (Math.max(bodyOuterRadius, endA.rimOuterRadius) + Math.max(bodyOuterRadius, endB.rimOuterRadius) * backTurn + PIPE_FITTING_ELBOW_END_GAP) / (1 + backTurn)
    : 0;
  // Double elbow: the torus-plane seam at x = 0 must finish before angleRad (with margin) and leave room between B and C.
  let doubleElbowMinRadius = 0;
  if (type === "doubleElbow") {
    const cosA = Math.cos(angleRad);
    const cosSeamLimit = Math.cos(Math.max(EPS, angleRad - DOUBLE_ELBOW_SEAM_ANGLE_MARGIN));
    const seamMinRadius = (bodyOuterRadius * cosSeamLimit) / Math.max(EPS, 1 - cosSeamLimit);
    const gapMinRadius = (bodyOuterRadius * cosA + PIPE_FITTING_ELBOW_END_GAP / 2) / Math.max(EPS, 1 - cosA);
    doubleElbowMinRadius = Math.max(seamMinRadius, gapMinRadius);
  }
  const minBendRadius = ceil2(Math.max(bodyOuterRadius + PIPE_FITTING_BEND_RADIUS_MARGIN, sideBySideRadius, doubleElbowMinRadius));
  const maxBendRadius = round4(PIPE_FITTING_MAX_BEND_RADIUS_FACTOR * bodyOuterDiameter);
  const defaultBendRadius = Math.max(minBendRadius, round4(bodyOuterDiameter));
  const bendRadius = round4(clamp(finite(fields.pipeFittingBendRadius, defaultBendRadius), minBendRadius, maxBendRadius));

  if (type === "elbow") {
    const centreOffset = elbowCentreOffset(bendRadius, angleRad);
    endA = withElbowStraight(endA, centreOffset, fields.pipeFittingEndACentre);
    endB = withElbowStraight(endB, centreOffset, fields.pipeFittingEndBCentre);
  }

  // Compute exact analytical bounding box in uncentered coordinates (end A axis at x = 0, rim A at y = 0).
  let rawMinX = Infinity;
  let rawMaxX = -Infinity;
  let rawMaxY = 0;
  let maxOuterR = bodyOuterRadius;
  let yOffset = 0;

  const expandCircle = (cx: number, cy: number, tx: number, ty: number, r: number) => {
    const absTy = Math.abs(ty);
    const absTx = Math.abs(tx);
    rawMinX = Math.min(rawMinX, cx - r * absTy);
    rawMaxX = Math.max(rawMaxX, cx + r * absTy);
    rawMaxY = Math.max(rawMaxY, cy + r * absTx);
    maxOuterR = Math.max(maxOuterR, r);
  };

  let junctionY = 0;
  let juncA = 0;
  let juncB = 0;
  let juncC = 0;
  let juncD = 0;
  let branchOutStraight = 0;
  let bendStart: [number, number] = [0, 0];
  let bendCenter: [number, number] = [0, 0];
  let bendEnd: [number, number] = [0, 0];
  let runHeight = 0;
  let branchTotalLength = 0;
  let branchDTotalLength = 0;

  if (type === "elbow") {
    // End A along +Y from y = 0 to y = endA.totalEndLength
    for (const pt of endA.outerProfile) {
      expandCircle(0, pt.s, 0, 1, pt.r);
    }
    // Bend torus from t = 0 to t = angleRad around (bendRadius, endA.totalEndLength)
    // Exact extremes on torus:
    // x(t, phi) = bendRadius - (bendRadius + r*cos(phi))*cos(t)
    // y(t, phi) = endA.totalEndLength + (bendRadius + r*cos(phi))*sin(t)
    const sinA = Math.sin(angleRad);
    const cosA = Math.cos(angleRad);
    const yBendCenter = endA.totalEndLength;
    rawMinX = Math.min(rawMinX, -bodyOuterRadius);
    // Past 90 degrees the bend has its top at t = 90, and its outer side reaches furthest out.
    const past90 = angle > 90;
    rawMaxX = Math.max(rawMaxX, past90 ? bendRadius - (bendRadius + bodyOuterRadius) * cosA : bendRadius - (bendRadius - bodyOuterRadius) * cosA);
    rawMaxY = Math.max(rawMaxY, yBendCenter + (bendRadius + bodyOuterRadius) * (past90 ? 1 : sinA));

    // End B starts at P_B0 and extends along T = (sinA, cosA) to rim B
    const pB0x = bendRadius * (1 - cosA);
    const pB0y = yBendCenter + bendRadius * sinA;
    for (const pt of endB.outerProfile) {
      const distFromB0 = endB.totalEndLength - pt.s;
      expandCircle(pB0x + distFromB0 * sinA, pB0y + distFromB0 * cosA, sinA, cosA, pt.r);
      // Where end B reaches below end A's rim, the fitting stands on end B.
      if (past90) yOffset = Math.max(yOffset, pt.r * sinA - pB0y - distFromB0 * cosA);
    }
  } else if (type === "coupler") {
    // Straight coaxial coupler along +Y: end A at bottom (y = 0), optional straight middleLength, end B at top
    runHeight = endA.totalEndLength + middleLength + endB.totalEndLength;
    for (const pt of endA.outerProfile) {
      expandCircle(0, pt.s, 0, 1, pt.r);
    }
    for (const pt of endB.outerProfile) {
      expandCircle(0, runHeight - pt.s, 0, 1, pt.r);
    }
  } else if (type === "doubleElbow") {
    // End A along +Y from y = 0 to y = endA.totalEndLength, splitting into mirrored right (B, +X) and left (C, -X) bends
    const sinA = Math.sin(angleRad);
    const cosA = Math.cos(angleRad);
    const yBendCenter = endA.totalEndLength;
    for (const pt of endA.outerProfile) {
      expandCircle(0, pt.s, 0, 1, pt.r);
    }
    const bendSideReach = bendRadius - (bendRadius - bodyOuterRadius) * cosA;
    rawMinX = Math.min(rawMinX, -bendSideReach);
    rawMaxX = Math.max(rawMaxX, bendSideReach);
    rawMaxY = Math.max(rawMaxY, yBendCenter + (bendRadius + bodyOuterRadius) * sinA);

    const pB0x = bendRadius * (1 - cosA);
    const pB0y = yBendCenter + bendRadius * sinA;
    for (const pt of endB.outerProfile) {
      const distFromB0 = endB.totalEndLength - pt.s;
      expandCircle(pB0x + distFromB0 * sinA, pB0y + distFromB0 * cosA, sinA, cosA, pt.r);
    }
    for (const pt of endC.outerProfile) {
      const distFromC0 = endC.totalEndLength - pt.s;
      expandCircle(-pB0x - distFromC0 * sinA, pB0y + distFromC0 * cosA, -sinA, cosA, pt.r);
    }
  } else if (curvedBranch) {
    // Curved tee (sanitary tee, 60 -> 90 deg) or curved wye (long-sweep wye, 45 -> 60..90 deg):
    // Branch leaves the straight run at junctionAngleRad, sweeps clockwise along a circular arc to angleRad,
    // and ends in end C along (sinOut, cosOut).
    const alpha0 = junctionAngleRad;
    const sin0 = Math.sin(alpha0);
    const cos0 = Math.cos(alpha0);
    const sinOut = Math.sin(angleRad);
    const cosOut = Math.cos(angleRad);
    const half0 = alpha0 / 2;
    const tanHalf0 = Math.tan(half0);
    const cotHalf0 = 1 / tanHalf0;
    const maxRB = Math.max(bodyOuterRadius, endB.rimOuterRadius);

    juncA = bodyOuterRadius * tanHalf0 + JUNCTION_CLEARANCE;
    juncB = bodyOuterRadius * cotHalf0 + Math.max(0, (maxRB - bodyOuterRadius) * (cotHalf0 - 1)) + JUNCTION_CLEARANCE;
    juncC = bodyOuterRadius * cotHalf0 + JUNCTION_CLEARANCE;

    // Coordinates relative to (0, junctionY) before checking build-plate floor clearance
    const p0x = juncC * sin0;
    const p0yRel = juncC * cos0;
    const cx = p0x + bendRadius * cos0;
    const cyRel = p0yRel - bendRadius * sin0;
    const p1x = cx - bendRadius * cosOut;
    const p1yRel = cyRel + bendRadius * sinOut;

    // 1. Keep End B's widened socket clear of the torus upper-left flank.
    const rTop = bendRadius + bodyOuterRadius;
    const xTop0 = cx - rTop * cos0;
    if (xTop0 < maxRB + CURVED_BRANCH_CLEAR_GAP) {
      const cosClear = (cx - (maxRB + CURVED_BRANCH_CLEAR_GAP)) / rTop;
      const tClear = cosClear <= cosOut ? angleRad : Math.acos(clamp(cosClear, -1, 1));
      const yClearRel = cyRel + rTop * Math.sin(tClear);
      juncB = Math.max(juncB, yClearRel + CURVED_BRANCH_CLEAR_GAP);
    }

    // 2. Keep End C's outer profile clear of the run and End B's widened socket.
    for (const pt of endC.outerProfile) {
      const dist0 = endC.totalEndLength - pt.s;
      const xLeft0 = p1x + dist0 * sinOut - pt.r * cosOut;
      if (xLeft0 < maxRB + CURVED_BRANCH_CLEAR_GAP) {
        const needed = (maxRB + CURVED_BRANCH_CLEAR_GAP - xLeft0) / sinOut;
        branchOutStraight = Math.max(branchOutStraight, needed);
      }
    }

    // 3. Keep the torus and End C at or above build plate Y = 0.
    const rBot = bendRadius - bodyOuterRadius;
    let minYRel = cyRel + rBot * sin0;
    for (const pt of endC.outerProfile) {
      const dist = branchOutStraight + endC.totalEndLength - pt.s;
      minYRel = Math.min(minYRel, p1yRel + dist * cosOut - pt.r * sinOut);
    }
    const baseJunctionY = endA.totalEndLength + juncA;
    if (baseJunctionY + minYRel < 0) {
      juncA += -(baseJunctionY + minYRel);
    }

    junctionY = endA.totalEndLength + juncA;
    runHeight = junctionY + juncB + endB.totalEndLength;
    bendStart = [p0x, junctionY + p0yRel];
    bendCenter = [cx, junctionY + cyRel];
    bendEnd = [p1x, junctionY + p1yRel];
    branchTotalLength = juncC + bendRadius * (angleRad - alpha0) + branchOutStraight + endC.totalEndLength;

    // End A along +Y from y = 0 to endA.totalEndLength
    for (const pt of endA.outerProfile) {
      expandCircle(0, pt.s, 0, 1, pt.r);
    }
    // End B along -Y from y = runHeight down to runHeight - endB.totalEndLength
    for (const pt of endB.outerProfile) {
      expandCircle(0, runHeight - pt.s, 0, 1, pt.r);
    }
    // Torus bend from t = alpha0 to t = angleRad (both in (0, pi/2], so x and y extremes occur at the endpoints)
    rawMinX = Math.min(rawMinX, -bodyOuterRadius);
    rawMaxX = Math.max(rawMaxX, cx - (bendRadius - bodyOuterRadius) * cosOut);
    rawMaxY = Math.max(rawMaxY, bendCenter[1] + (bendRadius + bodyOuterRadius) * sinOut);
    maxOuterR = Math.max(maxOuterR, bodyOuterRadius);
    // End C along u = (sinOut, cosOut) from bendEnd + branchOutStraight
    for (const pt of endC.outerProfile) {
      const dist = branchOutStraight + endC.totalEndLength - pt.s;
      expandCircle(bendEnd[0] + dist * sinOut, bendEnd[1] + dist * cosOut, sinOut, cosOut, pt.r);
    }
  } else if (hasEndD) {
    // Cross (90 deg) or Double Wye (30..60 deg): straight run along +Y, mirrored branches C (+X) and D (-X)
    const halfAngle = angleRad / 2;
    const tanHalf = Math.tan(halfAngle);
    const cotHalf = 1 / tanHalf;
    const sinA = Math.sin(angleRad);
    const cosA = Math.cos(angleRad);
    const maxRB = Math.max(bodyOuterRadius, endB.rimOuterRadius);
    const maxRC = Math.max(bodyOuterRadius, endC.rimOuterRadius);
    const maxRD = Math.max(bodyOuterRadius, endD.rimOuterRadius);

    juncA = bodyOuterRadius * tanHalf + JUNCTION_CLEARANCE;
    juncB = bodyOuterRadius * cotHalf + Math.max(0, (maxRB - bodyOuterRadius) * (cotHalf - 1)) + JUNCTION_CLEARANCE;
    juncC = bodyOuterRadius * cotHalf + Math.max(0, (maxRC - bodyOuterRadius) * (cotHalf - 1)) + JUNCTION_CLEARANCE;
    juncD = bodyOuterRadius * cotHalf + Math.max(0, (maxRD - bodyOuterRadius) * (cotHalf - 1)) + JUNCTION_CLEARANCE;

    branchTotalLength = juncC + endC.totalEndLength;
    branchDTotalLength = juncD + endD.totalEndLength;

    // Keep both branches strictly at or above build plate Y = 0
    let minBranchYRel = 0;
    for (const pt of endC.outerProfile) {
      const dist = branchTotalLength - pt.s;
      minBranchYRel = Math.min(minBranchYRel, dist * cosA - pt.r * sinA);
    }
    for (const pt of endD.outerProfile) {
      const dist = branchDTotalLength - pt.s;
      minBranchYRel = Math.min(minBranchYRel, dist * cosA - pt.r * sinA);
    }
    const baseJunctionY = endA.totalEndLength + juncA;
    if (baseJunctionY + minBranchYRel < 0) {
      juncA += -(baseJunctionY + minBranchYRel);
    }

    junctionY = endA.totalEndLength + juncA;
    runHeight = junctionY + juncB + endB.totalEndLength;

    for (const pt of endA.outerProfile) {
      expandCircle(0, pt.s, 0, 1, pt.r);
    }
    for (const pt of endB.outerProfile) {
      expandCircle(0, runHeight - pt.s, 0, 1, pt.r);
    }
    for (const pt of endC.outerProfile) {
      const dist = branchTotalLength - pt.s;
      expandCircle(dist * sinA, junctionY + dist * cosA, sinA, cosA, pt.r);
    }
    for (const pt of endD.outerProfile) {
      const dist = branchDTotalLength - pt.s;
      expandCircle(-dist * sinA, junctionY + dist * cosA, -sinA, cosA, pt.r);
    }
  } else {
    // Straight Tee or Wye: straight run along +Y, branch C leaving from (0, junctionY) along (sinA, cosA)
    const halfAngle = angleRad / 2;
    const tanHalf = Math.tan(halfAngle);
    const cotHalf = 1 / tanHalf;
    const maxRB = Math.max(bodyOuterRadius, endB.rimOuterRadius);
    const maxRC = Math.max(bodyOuterRadius, endC.rimOuterRadius);

    juncA = bodyOuterRadius * tanHalf + JUNCTION_CLEARANCE;
    juncB = bodyOuterRadius * cotHalf + Math.max(0, (maxRB - bodyOuterRadius) * (cotHalf - 1)) + JUNCTION_CLEARANCE;
    juncC = bodyOuterRadius * cotHalf + Math.max(0, (maxRC - bodyOuterRadius) * (cotHalf - 1)) + JUNCTION_CLEARANCE;

    junctionY = endA.totalEndLength + juncA;
    runHeight = junctionY + juncB + endB.totalEndLength;
    branchTotalLength = juncC + endC.totalEndLength;

    // End A along +Y from y = 0 to endA.totalEndLength
    for (const pt of endA.outerProfile) {
      expandCircle(0, pt.s, 0, 1, pt.r);
    }
    // End B along -Y from y = runHeight down to runHeight - endB.totalEndLength
    for (const pt of endB.outerProfile) {
      expandCircle(0, runHeight - pt.s, 0, 1, pt.r);
    }
    // End C along u = (sinA, cosA) from junction centre to branchTotalLength
    const sinA = Math.sin(angleRad);
    const cosA = Math.cos(angleRad);
    for (const pt of endC.outerProfile) {
      const dist = branchTotalLength - pt.s;
      expandCircle(dist * sinA, junctionY + dist * cosA, sinA, cosA, pt.r);
    }
  }

  const width = round4(rawMaxX - rawMinX);
  const height = round4(rawMaxY + yOffset);
  const depth = round4(2 * maxOuterR);
  const xOffset = -(rawMinX + rawMaxX) / 2 || 0;

  return {
    type,
    curvedBranch,
    angle,
    angleRad,
    junctionAngleRad,
    wall,
    clearance,
    bodyInnerRadius,
    bodyOuterRadius,
    smallestPassage,
    bendRadius,
    middleLength,
    ends: { a: endA, b: endB, c: endC, d: endD },
    activeEnds,
    junctionY,
    juncA,
    juncB,
    juncC,
    juncD,
    branchOutStraight,
    bendStart,
    bendCenter,
    bendEnd,
    runHeight,
    branchTotalLength,
    branchDTotalLength,
    width,
    height,
    depth,
    rawMinX,
    rawMaxX,
    xOffset,
    yOffset,
    limits: {
      minSpigotDiameter: minSpigD,
      maxWall,
      maxClearance,
      hasSpigot,
      spigotRestrictsWallOrClearance: hasSpigot && (maxWall < PIPE_FITTING_MAX_WALL || maxClearance < PIPE_FITTING_MAX_CLEARANCE),
      minBendRadius,
      maxBendRadius,
      defaultBendRadius,
    },
  };
}

// ---------------------------------------------------------------------------
// Shape field extraction, end-A anchor preservation, resizing, scaling, MCP
// ---------------------------------------------------------------------------

export function pipeFittingFieldsOf(shape: Partial<WorkplaneShape>): PipeFittingFields {
  const out: PipeFittingFields = {};
  for (const key of PIPE_FITTING_KEYS) {
    if (shape[key] !== undefined) (out as Record<string, unknown>)[key] = shape[key];
  }
  return out;
}

/** A split, rounded, hollowed or cut fitting: a body of its own that stretches with its box. */
export const isBakedPipeFitting = (shape: Partial<WorkplaneShape>) =>
  Boolean(shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length);

/** Applies Three.js-compatible Euler XYZ rotation (Rx * Ry * Rz) to a local vector without importing three.js. */
function rotateEulerXYZ(vx: number, vy: number, vz: number, rxDeg: number, ryDeg: number, rzDeg: number): [number, number, number] {
  const rx = rxDeg * DEG2RAD;
  const ry = ryDeg * DEG2RAD;
  const rz = rzDeg * DEG2RAD;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // First Rz
  const x1 = cz * vx - sz * vy;
  const y1 = sz * vx + cz * vy;
  const z1 = vz;
  // Then Ry
  const x2 = cy * x1 + sy * z1;
  const y2 = y1;
  const z2 = -sy * x1 + cy * z1;
  // Then Rx
  const x3 = x2;
  const y3 = cx * y2 - sx * z2;
  const z3 = sx * y2 + cx * z2;
  return [x3, y3, z3];
}

/**
 * Keeps end A stationary in world space when settings change (e.g. changing branch length,
 * bend radius, angle, or type keeps end A sitting where it stands on the build plate).
 */
export function pipeFittingAnchorKeepPatch(
  oldShape: Pick<WorkplaneShape, "x" | "z" | "elevation" | "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorY" | "mirrorZ"> & PipeFittingFields,
  nextPlan: PipeFittingPlan,
): Partial<WorkplaneShape> {
  const oldPlan = pipeFittingPlan(pipeFittingFieldsOf(oldShape));
  const dxLocal = nextPlan.xOffset - oldPlan.xOffset;
  const dh = nextPlan.height - oldPlan.height;
  // Upright, a fitting stays on the plate even when it comes to stand on end B; tilted or upside down, end A stays where it is.
  const upright = !oldShape.rotationX && !oldShape.rotationZ && !oldShape.mirrorY;
  const dyRim = upright ? 0 : nextPlan.yOffset - oldPlan.yOffset;
  if (Math.abs(dxLocal) < 1e-9 && Math.abs(dh) < 1e-9 && Math.abs(dyRim) < 1e-9) return {};

  const [dx, dyRot, dz] = rotateEulerXYZ(
    dxLocal * mirrorSign(oldShape.mirrorX),
    (dyRim - dh / 2) * mirrorSign(oldShape.mirrorY),
    0,
    oldShape.rotationX ?? 0,
    oldShape.rotation ?? 0,
    oldShape.rotationZ ?? 0,
  );
  const dy = dh / 2 + dyRot;

  const patch: Partial<WorkplaneShape> = {};
  if (Math.abs(dx) > 1e-9) patch.x = cleanNearZero(oldShape.x - dx);
  if (Math.abs(dz) > 1e-9) patch.z = cleanNearZero(oldShape.z - dz);
  if (Math.abs(dy) > 1e-9) patch.elevation = cleanNearZero((oldShape.elevation ?? 0) - dy);
  return patch;
}

/**
 * Resolves a partial edit to a pipe fitting into a complete valid patch (including box size,
 * clamped fields, and end-A anchor shift) for a single undo step.
 */
export function pipeFittingResolvedPatch(shape: WorkplaneShape, edits: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const oldPlan = pipeFittingPlan(pipeFittingFieldsOf(shape));
  const merged: WorkplaneShape = { ...shape, ...edits };
  const nextType = normalizePipeFittingType(merged.pipeFittingType);
  const supportsCurved = pipeFittingSupportsCurvedBranch(nextType);
  const hasEndC = pipeFittingHasEndC(nextType);
  const hasEndD = pipeFittingHasEndD(nextType);
  const nextCurvedBranch = supportsCurved && Boolean(merged.pipeFittingCurvedBranch);
  const typeChanged = edits.pipeFittingType !== undefined && edits.pipeFittingType !== shape.pipeFittingType;
  const curvedChanged = edits.pipeFittingCurvedBranch !== undefined && Boolean(edits.pipeFittingCurvedBranch) !== Boolean(shape.pipeFittingCurvedBranch);
  // Toggling Curved branch on a wye resets angle to the new mode's default unless explicitly edited.
  // Switching to an angled type keeps a stored angle that still lies in range; otherwise resets to that type's default.
  if (edits.pipeFittingAngle === undefined) {
    if (curvedChanged && nextType === "wye") {
      merged.pipeFittingAngle = pipeFittingAngleBounds("wye", nextCurvedBranch).fallback;
    } else if (typeChanged && pipeFittingHasAngle(nextType)) {
      const bounds = pipeFittingAngleBounds(nextType, nextCurvedBranch);
      const prevAngle = shape.pipeFittingAngle;
      if (typeof prevAngle !== "number" || !Number.isFinite(prevAngle) || prevAngle < bounds.min || prevAngle > bounds.max) {
        merged.pipeFittingAngle = bounds.fallback;
      }
    }
  }
  // When switching to a type with end C or D, seed missing ends from end A (or C for D).
  if (edits.pipeFittingType !== undefined && hasEndC) {
    if (merged.pipeFittingEndCConnection === undefined) merged.pipeFittingEndCConnection = shape.pipeFittingEndAConnection ?? DEFAULT_PIPE_FITTING_CONNECTION;
    if (merged.pipeFittingEndCDiameter === undefined) merged.pipeFittingEndCDiameter = shape.pipeFittingEndADiameter ?? DEFAULT_PIPE_FITTING_DIAMETER;
    if (merged.pipeFittingEndCLength === undefined) merged.pipeFittingEndCLength = shape.pipeFittingEndALength ?? DEFAULT_PIPE_FITTING_LENGTH;
  }
  if (edits.pipeFittingType !== undefined && hasEndD) {
    if (merged.pipeFittingEndDConnection === undefined) merged.pipeFittingEndDConnection = merged.pipeFittingEndCConnection ?? shape.pipeFittingEndAConnection ?? DEFAULT_PIPE_FITTING_CONNECTION;
    if (merged.pipeFittingEndDDiameter === undefined) merged.pipeFittingEndDDiameter = merged.pipeFittingEndCDiameter ?? shape.pipeFittingEndADiameter ?? DEFAULT_PIPE_FITTING_DIAMETER;
    if (merged.pipeFittingEndDLength === undefined) merged.pipeFittingEndDLength = merged.pipeFittingEndCLength ?? shape.pipeFittingEndALength ?? DEFAULT_PIPE_FITTING_LENGTH;
  }
  // Keep bend radius following 1 x body outer diameter while the user has not explicitly set a custom value.
  const hadCustomBendRadius =
    shape.pipeFittingBendRadius !== undefined
    && Math.abs(shape.pipeFittingBendRadius - oldPlan.limits.defaultBendRadius) > 1e-3;
  const keepBendRadius = edits.pipeFittingBendRadius !== undefined || hadCustomBendRadius;
  if (!keepBendRadius) {
    merged.pipeFittingBendRadius = undefined;
  }
  const plan = pipeFittingPlan(pipeFittingFieldsOf(merged));
  const anchorPatch = pipeFittingAnchorKeepPatch(shape, plan);
  if (edits.x !== undefined) delete anchorPatch.x;
  if (edits.z !== undefined) delete anchorPatch.z;
  if (edits.elevation !== undefined) delete anchorPatch.elevation;

  const resolved: Partial<WorkplaneShape> = {
    ...edits,
    ...anchorPatch,
    width: plan.width,
    depth: plan.depth,
    size: Math.max(plan.width, plan.depth),
    height: plan.height,
    pipeFittingType: plan.type,
    pipeFittingWall: plan.wall,
    pipeFittingClearance: plan.clearance,
    pipeFittingEndAConnection: plan.ends.a.connection,
    pipeFittingEndADiameter: plan.ends.a.diameter,
    pipeFittingEndALength: plan.ends.a.length,
    pipeFittingEndBConnection: plan.ends.b.connection,
    pipeFittingEndBDiameter: plan.ends.b.diameter,
    pipeFittingEndBLength: plan.ends.b.length,
  };
  if (pipeFittingHasAngle(plan.type)) {
    resolved.pipeFittingAngle = plan.angle;
  }
  if (pipeFittingHasBendRadius(plan.type, plan.curvedBranch)) {
    resolved.pipeFittingBendRadius = keepBendRadius ? plan.bendRadius : undefined;
  }
  if (plan.type === "elbow") Object.assign(resolved, elbowCentreFields(plan));
  if (plan.type === "coupler") {
    resolved.pipeFittingMiddleLength = plan.middleLength;
  }
  if (pipeFittingSupportsCurvedBranch(plan.type)) {
    resolved.pipeFittingCurvedBranch = plan.curvedBranch ? true : undefined;
  }
  if (pipeFittingHasEndC(plan.type)) {
    resolved.pipeFittingEndCConnection = plan.ends.c.connection;
    resolved.pipeFittingEndCDiameter = plan.ends.c.diameter;
    resolved.pipeFittingEndCLength = plan.ends.c.length;
  }
  if (pipeFittingHasEndD(plan.type)) {
    resolved.pipeFittingEndDConnection = plan.ends.d.connection;
    resolved.pipeFittingEndDDiameter = plan.ends.d.diameter;
    resolved.pipeFittingEndDLength = plan.ends.d.length;
  }
  return resolved;
}

/** The distances an elbow keeps: only where an end has a straight piece, so the others go on following the bend. */
export function elbowCentreFields(plan: PipeFittingPlan): Pick<PipeFittingFields, "pipeFittingEndACentre" | "pipeFittingEndBCentre"> {
  return {
    pipeFittingEndACentre: plan.type === "elbow" && plan.ends.a.straight > 0 ? plan.ends.a.centre : undefined,
    pipeFittingEndBCentre: plan.type === "elbow" && plan.ends.b.straight > 0 ? plan.ends.b.centre : undefined,
  };
}

/** The reach of an elbow's end that a handle can change: its straight piece and the end itself. */
const elbowReach = (end: PipeFittingEndPlan) => end.length + end.straight;
const elbowMaxReach = (end: PipeFittingEndPlan) => (end.straight > 0 ? end.length + PIPE_FITTING_MAX_STRAIGHT : PIPE_FITTING_MAX_LENGTH);

/** Sets an elbow end's reach: an end with a straight piece keeps its socket depth and lets the straight piece give first. */
function elbowReachEdits(end: PipeFittingEndPlan, id: "a" | "b", reach: number): Partial<WorkplaneShape> {
  const lengthKey = id === "a" ? "pipeFittingEndALength" : "pipeFittingEndBLength";
  const centreKey = id === "a" ? "pipeFittingEndACentre" : "pipeFittingEndBCentre";
  const next = clamp(reach, PIPE_FITTING_MIN_LENGTH, elbowMaxReach(end));
  if (end.straight <= 0) return { [lengthKey]: round4(next) };
  if (next > end.length) return { [centreKey]: round4(end.minCentre + next - end.length) };
  return { [lengthKey]: round4(next), [centreKey]: undefined };
}

/** Below this share of a leg's length going sideways, an elbow's width comes from its bend instead (from about 160 degrees). */
const ELBOW_MIN_SIDEWAYS = 0.35;

/** What of an elbow a size must leave as it is, because the same request names it itself. */
type ElbowNamed = { a: boolean; b: boolean; bend: boolean };

const elbowNamed = (named: Record<string, unknown>): ElbowNamed => ({
  a: named.pipeFittingEndALength !== undefined || named.pipeFittingEndACentre !== undefined,
  b: named.pipeFittingEndBLength !== undefined || named.pipeFittingEndBCentre !== undefined,
  bend: named.pipeFittingBendRadius !== undefined,
});

/** Whether an elbow's width comes from its bend: end B points almost straight down. */
const elbowWidthFromBend = (plan: PipeFittingPlan) => plan.angle > 90 && Math.sin(plan.angleRad) < ELBOW_MIN_SIDEWAYS;

/** The least value from `low` to `high` that gives the width asked for, where a larger value makes the elbow wider. */
function leastForWidth(widthAt: (value: number) => number, wanted: number, low: number, high: number): number {
  let short = low;
  let long = high;
  while (long - short > 0.0005) {
    const middle = (short + long) / 2;
    if (widthAt(middle) < wanted) short = middle;
    else long = middle;
  }
  return long;
}

/** The edits that give an elbow a width: end B, or the bend where end B points almost straight down. */
function elbowWidthEdits(shape: WorkplaneShape, current: PipeFittingPlan, wantedWidth: number, named: ElbowNamed): Partial<WorkplaneShape> {
  if (elbowWidthFromBend(current)) {
    if (named.bend) return {};
    // A straight piece gets shorter as the bend gets wider, so the width is measured, not worked out.
    const widthAt = (radius: number) => pipeFittingPlan(pipeFittingFieldsOf({ ...shape, pipeFittingBendRadius: radius })).width;
    return { pipeFittingBendRadius: round4(leastForWidth(widthAt, wantedWidth, current.limits.minBendRadius, current.limits.maxBendRadius)) };
  }
  if (named.b) return {};
  const end = current.ends.b;
  const widthAt = (reach: number) => pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...elbowReachEdits(end, "b", reach) })).width;
  let next = clamp(elbowReach(end) + (wantedWidth - current.width) / Math.sin(current.angleRad), PIPE_FITTING_MIN_LENGTH, elbowMaxReach(end));
  // A short end can lie behind the body or a wider end, which then sets the width: go on until it reaches out far enough.
  if (wantedWidth > current.width && widthAt(next) < wantedWidth - 0.005) next = leastForWidth(widthAt, wantedWidth, next, elbowMaxReach(end));
  return elbowReachEdits(end, "b", next);
}

/** The edits that give an elbow a height: end A, and past 90 degrees whichever end stands lower. */
function elbowHeightEdits(shape: WorkplaneShape, wantedHeight: number, named: ElbowNamed): Partial<WorkplaneShape> {
  let edits: Partial<WorkplaneShape> = {};
  // Two ends can take turns in standing lowest, and an end at its limit passes the rest on.
  for (let step = 0; step < 6; step += 1) {
    const plan = pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...edits }));
    const missing = wantedHeight - plan.height;
    if (Math.abs(missing) < 1e-4) break;
    const { a, b } = plan.ends;
    if (plan.angle <= 90) {
      if (!named.a) edits = { ...edits, ...elbowReachEdits(a, "a", elbowReach(a) + missing) };
      break;
    }
    const down = -Math.cos(plan.angleRad);
    // How far end B's lowest point lies above end A's rim (below it: negative).
    const lead = elbowEndBLead(plan);
    if (missing < 0) {
      // Lower: the foot it stands on gets shorter as far as the other one, then both together, as far as both can.
      const roomA = named.a ? 0 : elbowReach(a) - PIPE_FITTING_MIN_LENGTH;
      const roomB = named.b ? 0 : (elbowReach(b) - PIPE_FITTING_MIN_LENGTH) * down;
      const onA = lead >= -0.01;
      const onB = lead <= 0.01;
      const less = Math.min(-missing, onA ? roomA : Infinity, onB ? roomB : Infinity, onA && onB ? Infinity : Math.abs(lead));
      if (less < 1e-4) break;
      if (onA) edits = { ...edits, ...elbowReachEdits(a, "a", elbowReach(a) - less) };
      if (onB) edits = { ...edits, ...elbowReachEdits(b, "b", elbowReach(b) - less / down) };
      continue;
    }
    const freeA = !named.a && elbowReach(a) < elbowMaxReach(a) - 1e-4;
    const freeB = !named.b && elbowReach(b) < elbowMaxReach(b) - 1e-4;
    let moveA = freeA && lead >= -0.01;
    let moveB = freeB && lead <= 0.01;
    const goesPast = !moveA && !moveB;
    if (goesPast) {
      // Where the one it stands on cannot get longer, the other goes past it.
      moveA = freeA;
      moveB = freeB;
      if (!moveA && !moveB) break;
    }
    const before = edits;
    if (moveA) edits = { ...edits, ...elbowReachEdits(a, "a", elbowReach(a) + missing + Math.max(0, -lead)) };
    if (moveB) edits = { ...edits, ...elbowReachEdits(b, "b", elbowReach(b) + (missing + Math.max(0, lead)) / down) };
    // Too short to get past even at its limit: it stays as it was, instead of growing for nothing.
    if (goesPast && pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...edits })).height <= plan.height + 1e-4) return before;
  }
  return edits;
}

/** How far an elbow's end B stays above the level of end A's rim, in mm; negative where it reaches below it. */
function elbowEndBLead(plan: PipeFittingPlan): number {
  if (plan.yOffset > 0) return -plan.yOffset;
  const sin = Math.sin(plan.angleRad);
  const cos = Math.cos(plan.angleRad);
  const bendEndY = plan.ends.a.totalEndLength + plan.bendRadius * sin;
  return Math.min(...plan.ends.b.outerProfile.map((pt) => bendEndY + (plan.ends.b.totalEndLength - pt.s) * cos - pt.r * sin));
}

/**
 * Handles viewport handle drags and typed box dimensions:
 * - Pulling handles NEVER makes a pipe oval and NEVER changes diameter, wall, or clearance.
 * - Height changes the length of the ends along the upright axis (end A for elbow, past 90 degrees the end it stands on; ends A & B for tee/wye).
 * - Width changes the length of the end(s) that reach out (end B for elbow, near 180 degrees the bend radius; branch C for tee/wye).
 * - Depth has nothing to change and stays as it is.
 * - `named`: settings the same request gives an elbow itself; a size leaves those ends, or the bend, as they are.
 */
export function pipeFittingSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, named: Record<string, unknown> = {}): Partial<WorkplaneShape> {
  if (shape.kind !== "pipeFitting" || isBakedPipeFitting(shape)) return patch;
  const current = pipeFittingPlan(pipeFittingFieldsOf(shape));
  const edits: Partial<WorkplaneShape> = {};

  const wantedWidth = typeof patch.width === "number" && Number.isFinite(patch.width) && patch.width > 0 && Math.abs(patch.width - current.width) > 1e-6
    ? patch.width
    : undefined;
  const wantedHeight = typeof patch.height === "number" && Number.isFinite(patch.height) && patch.height > 0 && Math.abs(patch.height - current.height) > 1e-6
    ? patch.height
    : undefined;

  // Width: changes the reaching-out end(s) (B for elbow; B & C for doubleElbow; C & D for cross/doubleWye; C for tee/wye; nothing for coupler)
  if (wantedWidth !== undefined && current.type === "elbow") {
    Object.assign(edits, elbowWidthEdits(shape, current, wantedWidth, elbowNamed(named)));
  } else if (wantedWidth !== undefined && (current.type === "doubleElbow" || current.type === "cross" || current.type === "doubleWye")) {
    const rightKey = current.type === "doubleElbow" ? "pipeFittingEndBLength" : "pipeFittingEndCLength";
    const leftKey = current.type === "doubleElbow" ? "pipeFittingEndCLength" : "pipeFittingEndDLength";
    const rightLen = current.type === "doubleElbow" ? current.ends.b.length : current.ends.c.length;
    const leftLen = current.type === "doubleElbow" ? current.ends.c.length : current.ends.d.length;
    const lockRight = named[rightKey] !== undefined;
    const lockLeft = named[leftKey] !== undefined;
    const sinA = Math.sin(current.angleRad);
    const totalDelta = (wantedWidth - current.width) / sinA;
    if (!lockRight && !lockLeft) {
      const half = totalDelta / 2;
      let nextR = clamp(rightLen + half, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      let nextL = clamp(leftLen + half, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      const rem = totalDelta - ((nextR - rightLen) + (nextL - leftLen));
      if (Math.abs(rem) > 1e-6) {
        if (Math.abs((nextR - rightLen) - half) < 1e-6) nextR = clamp(nextR + rem, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
        else nextL = clamp(nextL + rem, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      }
      const widthAt = (extra: number) => pipeFittingPlan(pipeFittingFieldsOf({
        ...shape,
        [rightKey]: clamp(nextR + extra, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH),
        [leftKey]: clamp(nextL + extra, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH),
      })).width;
      if (wantedWidth > current.width && widthAt(0) < wantedWidth - 0.005) {
        const extra = leastForWidth(widthAt, wantedWidth, 0, PIPE_FITTING_MAX_LENGTH - Math.min(nextR, nextL));
        nextR = clamp(nextR + extra, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
        nextL = clamp(nextL + extra, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      }
      edits[rightKey] = round4(nextR);
      edits[leftKey] = round4(nextL);
    } else if (!lockRight || !lockLeft) {
      const freeKey = !lockRight ? rightKey : leftKey;
      const freeLen = !lockRight ? rightLen : leftLen;
      const widthAt = (value: number) => pipeFittingPlan(pipeFittingFieldsOf({ ...shape, [freeKey]: value })).width;
      let next = clamp(freeLen + totalDelta, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      if (wantedWidth > current.width && widthAt(next) < wantedWidth - 0.005) {
        next = leastForWidth(widthAt, wantedWidth, next, PIPE_FITTING_MAX_LENGTH);
      }
      edits[freeKey] = round4(next);
    }
  } else if (wantedWidth !== undefined && current.type !== "coupler") {
    const reachKey = "pipeFittingEndCLength";
    const length = current.ends.c.length;
    const widthAt = (value: number) => pipeFittingPlan(pipeFittingFieldsOf({ ...shape, [reachKey]: value })).width;
    let next = clamp(length + (wantedWidth - current.width) / Math.sin(current.angleRad), PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
    // A short end can lie behind the body or a wider end, which then sets the width: go on until it reaches out far enough.
    if (wantedWidth > current.width && widthAt(next) < wantedWidth - 0.005) {
      let short = next;
      let long = PIPE_FITTING_MAX_LENGTH;
      while (long - short > 0.001) {
        const middle = (short + long) / 2;
        if (widthAt(middle) < wantedWidth) short = middle;
        else long = middle;
      }
      next = long;
    }
    edits[reachKey] = round4(next);
  }

  // Height: changes upright end(s) (A for elbow & doubleElbow; A and B in proportion for coupler; A and B for tee/wye/cross/doubleWye)
  if (wantedHeight !== undefined) {
    // Re-measure height after any width edit (for elbow < 90, doubleElbow < 90, or wye/doubleWye where outlets also affect height).
    // Do not spread `patch` here because callers like scaleByPercent pass pre-scaled lengths alongside `height`.
    const afterW = pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...edits }));
    const deltaH = wantedHeight - afterW.height;
    if (current.type === "elbow") {
      const after = { ...shape, ...edits };
      const keep = elbowNamed(named);
      let heightEdits = elbowHeightEdits(after, wantedHeight, keep);
      if (wantedWidth !== undefined && !keep.b) {
        // End B reaches sideways too and would change the width again: end A alone makes the height, where it can.
        const aOnly = elbowHeightEdits(after, wantedHeight, { ...keep, b: true });
        if (Math.abs(pipeFittingPlan(pipeFittingFieldsOf({ ...after, ...aOnly })).height - wantedHeight) < 0.01) heightEdits = aOnly;
      }
      Object.assign(edits, heightEdits);
    } else if (current.type === "doubleElbow") {
      if (named.pipeFittingEndALength === undefined) {
        edits.pipeFittingEndALength = round4(clamp(current.ends.a.length + deltaH, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH));
      }
    } else if (current.type === "coupler") {
      // Scale end A and end B lengths in proportion to their current lengths (middleLength stays fixed).
      const totalLen = current.ends.a.length + current.ends.b.length;
      const shareA = deltaH * (current.ends.a.length / totalLen);
      const shareB = deltaH - shareA;
      let nextA = clamp(current.ends.a.length + shareA, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      let nextB = clamp(current.ends.b.length + shareB, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      const usedA = nextA - current.ends.a.length;
      const usedB = nextB - current.ends.b.length;
      const rem = deltaH - (usedA + usedB);
      if (Math.abs(rem) > 1e-6) {
        if (Math.abs(usedA - shareA) < 1e-6) nextA = clamp(nextA + rem, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
        else nextB = clamp(nextB + rem, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      }
      edits.pipeFittingEndALength = round4(nextA);
      edits.pipeFittingEndBLength = round4(nextB);
    } else {
      // Split deltaH across end A and end B; if one hits a limit, the other absorbs the remainder.
      const half = deltaH / 2;
      let nextA = clamp(current.ends.a.length + half, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      let nextB = clamp(current.ends.b.length + half, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      const usedA = nextA - current.ends.a.length;
      const usedB = nextB - current.ends.b.length;
      const rem = deltaH - (usedA + usedB);
      if (Math.abs(rem) > 1e-6) {
        if (Math.abs(usedA - half) < 1e-6) nextA = clamp(nextA + rem, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
        else nextB = clamp(nextB + rem, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      }
      // Where a branch stands higher than end B, only end A moves the top: it takes what is still missing.
      const reached = pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...edits, pipeFittingEndALength: nextA, pipeFittingEndBLength: nextB })).height;
      nextA = clamp(nextA + wantedHeight - reached, PIPE_FITTING_MIN_LENGTH, PIPE_FITTING_MAX_LENGTH);
      edits.pipeFittingEndALength = round4(nextA);
      edits.pipeFittingEndBLength = round4(nextB);
    }
  }

  const nextPlan = pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...patch, ...edits }));
  return {
    ...patch,
    ...edits,
    width: nextPlan.width,
    depth: nextPlan.depth,
    size: Math.max(nextPlan.width, nextPlan.depth),
    height: nextPlan.height,
    pipeFittingEndALength: nextPlan.ends.a.length,
    pipeFittingEndBLength: nextPlan.ends.b.length,
    ...(nextPlan.type === "elbow" ? elbowCentreFields(nextPlan) : {}),
    ...(pipeFittingHasEndC(nextPlan.type) ? { pipeFittingEndCLength: nextPlan.ends.c.length } : {}),
    ...(pipeFittingHasEndD(nextPlan.type) ? { pipeFittingEndDLength: nextPlan.ends.d.length } : {}),
  };
}

/**
 * Scales the pipe fitting by percent or inside a stretched group:
 * changes only end lengths (width -> reaching end, height -> upright ends);
 * diameters, wall, and clearance are never stretched.
 */
export function pipeFittingScaledPatch(
  shape: WorkplaneShape,
  scaleX: number,
  _scaleZ = scaleX,
  scaleHeight = scaleX,
): Partial<WorkplaneShape> {
  if (shape.kind !== "pipeFitting" || isBakedPipeFitting(shape)) return {};
  const current = pipeFittingPlan(pipeFittingFieldsOf(shape));
  const target: Partial<WorkplaneShape> = {};
  if (Math.abs(scaleX - 1) > 1e-6) target.width = round4(current.width * scaleX);
  if (Math.abs(scaleHeight - 1) > 1e-6) target.height = round4(current.height * scaleHeight);
  return pipeFittingSizedPatch(shape, target);
}

/**
 * Resolves an AI bridge (MCP) update on a pipe fitting: validates enums,
 * maps box width/height onto end lengths when explicit length params were omitted,
 * and resolves clamping and end-A anchor keeping.
 */
export function pipeFittingMcpUpdatePatch(
  target: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  params: Record<string, unknown>,
): Partial<WorkplaneShape> {
  if (isBakedPipeFitting(target)) return patch;
  validatePipeFittingMcpParams(params, {
    type: normalizePipeFittingType(target.pipeFittingType),
    curvedBranch: Boolean(target.pipeFittingCurvedBranch),
  });
  const basePatch: Partial<WorkplaneShape> = { ...patch };

  const hasBoxWidth = typeof patch.width === "number" && Number.isFinite(patch.width);
  const hasBoxHeight = typeof patch.height === "number" && Number.isFinite(patch.height);
  const nextType = normalizePipeFittingType(basePatch.pipeFittingType ?? target.pipeFittingType);

  const elbow = nextType === "elbow";
  const doubleElbow = nextType === "doubleElbow";
  const hasEndD = pipeFittingHasEndD(nextType);
  const wantWidthFromBox = nextType !== "coupler" && hasBoxWidth && (
    elbow
    || (doubleElbow && (params.pipeFittingEndBLength === undefined || params.pipeFittingEndCLength === undefined))
    || (hasEndD && (params.pipeFittingEndCLength === undefined || params.pipeFittingEndDLength === undefined))
    || (!doubleElbow && !hasEndD && params.pipeFittingEndCLength === undefined)
  );
  // On an elbow, pipeFittingSizedPatch leaves alone what the call names.
  const wantHeightFromBox = hasBoxHeight && (
    elbow
    || (doubleElbow && params.pipeFittingEndALength === undefined)
    || (!doubleElbow && params.pipeFittingEndALength === undefined && params.pipeFittingEndBLength === undefined)
  );

  if (wantWidthFromBox || wantHeightFromBox) {
    const intermediate: WorkplaneShape = { ...target, ...basePatch };
    const sized = pipeFittingSizedPatch(intermediate, {
      ...(wantWidthFromBox ? { width: patch.width } : {}),
      ...(wantHeightFromBox ? { height: patch.height } : {}),
    }, params);
    if (elbow) {
      // Box sizes go to the ends, or the bend of a U-bend; what the call names itself stays as it says.
      const own = (key: "pipeFittingBendRadius" | "pipeFittingEndALength" | "pipeFittingEndACentre" | "pipeFittingEndBLength" | "pipeFittingEndBCentre") => {
        if (params[key] === undefined && key in sized) (basePatch as Record<string, unknown>)[key] = sized[key];
      };
      own("pipeFittingBendRadius");
      own("pipeFittingEndALength");
      own("pipeFittingEndACentre");
      own("pipeFittingEndBLength");
      own("pipeFittingEndBCentre");
      return pipeFittingResolvedPatch(target, basePatch);
    }
    if (wantWidthFromBox) {
      if (doubleElbow) {
        if (params.pipeFittingEndBLength === undefined && sized.pipeFittingEndBLength !== undefined) basePatch.pipeFittingEndBLength = sized.pipeFittingEndBLength;
        if (params.pipeFittingEndCLength === undefined && sized.pipeFittingEndCLength !== undefined) basePatch.pipeFittingEndCLength = sized.pipeFittingEndCLength;
      } else if (hasEndD) {
        if (params.pipeFittingEndCLength === undefined && sized.pipeFittingEndCLength !== undefined) basePatch.pipeFittingEndCLength = sized.pipeFittingEndCLength;
        if (params.pipeFittingEndDLength === undefined && sized.pipeFittingEndDLength !== undefined) basePatch.pipeFittingEndDLength = sized.pipeFittingEndDLength;
      } else if (sized.pipeFittingEndCLength !== undefined) {
        basePatch.pipeFittingEndCLength = sized.pipeFittingEndCLength;
      }
    }
    if (wantHeightFromBox) {
      if (params.pipeFittingEndALength === undefined && sized.pipeFittingEndALength !== undefined) basePatch.pipeFittingEndALength = sized.pipeFittingEndALength;
      if (!doubleElbow && params.pipeFittingEndBLength === undefined && sized.pipeFittingEndBLength !== undefined) basePatch.pipeFittingEndBLength = sized.pipeFittingEndBLength;
    }
  }

  return pipeFittingResolvedPatch(target, basePatch);
}
