/*
 * Shared coaxial pipe socket geometry math (ZERO three.js imports).
 * Used by pipeFittingPlan.ts (#3212) and by the bell end of Tube and Bent Tube (#3229),
 * so a pipe of a given outside diameter fits a fitting's socket and a tube's bell alike.
 */

export const SOCKET_SQRT2_MINUS_1 = Math.SQRT2 - 1;
const EPS = 1e-6;

/** A station `(s along the end axis inward from the rim, radius r)`. */
export type SocketProfilePoint = {
  s: number;
  r: number;
};

/** Bell end choice shared by Tube (Bottom/Top/Both) and Bent Tube (Start/End/Both). */
export type BellEndMode = "none" | "start" | "end" | "both";
export const BELL_END_MODES: readonly BellEndMode[] = ["none", "start", "end", "both"];

/**
 * Internal explicit bell profile used when splitting a tube or bent tube into
 * solid outer body + bore hole cutter (`splitBoreTubeParts`, `splitBentTubeBore`,
 * `cutLoosePieces`). Never stored as a user setting.
 */
export type BellCutProfile = {
  end: "start" | "end" | "both";
  /** Radius of the straight pipe section (pipe outer radius for solid outer; pipe inner radius for bore). */
  pipeRadius: number;
  /** Radius at the bell rim (bell outer radius for solid outer; bell inner radius for bore). */
  bellRadius: number;
  /** Distance from the rim along the axis where the straight bell cylinder ends and the 45-deg cone begins. */
  coneStart: number;
  /** Distance from the rim along the axis where the 45-deg cone reaches `pipeRadius`. */
  coneEnd: number;
};

export type BellEndFields = {
  bellEnd?: BellEndMode;
  bellDepth?: number;
  bellClearance?: number;
};

export const BELL_END_KEYS: readonly (keyof BellEndFields)[] = [
  "bellEnd",
  "bellDepth",
  "bellClearance",
] as const;

export const MIN_BELL_DEPTH = 2;
export const MAX_BELL_DEPTH = 200;
export const MIN_BELL_CLEARANCE = 0;
export const MAX_BELL_CLEARANCE = 2;
export const DEFAULT_BELL_CLEARANCE = 0.2;
/** Minimum straight pipe collar kept past the bell cone(s) so cones never touch at a knife edge or swallow the whole pipe. */
export const MIN_BELL_STRAIGHT_RUN = 0.5;

export function isBellEndMode(value: unknown): value is BellEndMode {
  return value === "none" || value === "start" || value === "end" || value === "both";
}

export function normalizeBellEnd(value: unknown): BellEndMode {
  return isBellEndMode(value) ? value : "none";
}

/** Socket inside radius for a pipe of outside diameter `pipeOuterDiameter` with `clearance` per side. */
export function socketInnerRadius(pipeOuterDiameter: number, clearance: number): number {
  return pipeOuterDiameter / 2 + clearance;
}

/** Socket outside radius for a pipe of outside diameter `pipeOuterDiameter`, `clearance` per side, and `wall`. */
export function socketOuterRadius(pipeOuterDiameter: number, clearance: number, wall: number): number {
  return socketInnerRadius(pipeOuterDiameter, clearance) + wall;
}

/** Socket inside diameter (= pipe OD + 2 x clearance). */
export function socketInnerDiameter(pipeOuterDiameter: number, clearance: number): number {
  return pipeOuterDiameter + 2 * clearance;
}

/** Socket outside diameter (= pipe OD + 2 x clearance + 2 x wall). */
export function socketOuterDiameter(pipeOuterDiameter: number, clearance: number, wall: number): number {
  return pipeOuterDiameter + 2 * clearance + 2 * wall;
}

/** Inverse of `socketOuterDiameter`: pipe outside diameter from bell outside width/depth. */
export function pipeOuterDiameterFromBellWidth(bellWidth: number, wall: number, clearance: number): number {
  return bellWidth - 2 * wall - 2 * clearance;
}

/**
 * Axial length of a bell end's 45-deg transition cone beyond the straight socket depth:
 * outer cone starts at `depth + wall * (sqrt(2) - 1)` so the wall measured square to the 45-deg cone
 * equals `wall`, then drops by `wall + clearance`, ending at `depth + wall * sqrt(2) + clearance`.
 */
export function bellConeAxialLength(wall: number, clearance: number): number {
  return wall * Math.SQRT2 + clearance;
}

/** Total axial length occupied by one bell from its open rim until both outer and inner reach the pipe radii. */
export function bellTotalLength(depth: number, wall: number, clearance: number): number {
  return depth + bellConeAxialLength(wall, clearance);
}

/** Default bell depth when turning a bell on: about 0.5 x pipe OD, at least 10 mm, clamped to `[MIN_BELL_DEPTH, maxDepth]`. */
export function defaultBellDepth(pipeOuterDiameter: number, maxDepth: number): number {
  const desired = Math.max(10, Math.round(pipeOuterDiameter * 0.5 * 2) / 2);
  const ceiling = Math.min(MAX_BELL_DEPTH, maxDepth);
  return Math.max(MIN_BELL_DEPTH, Math.min(ceiling, desired));
}

/** Deduplicates nearly identical consecutive `(s, r)` profile points. */
export function cleanSocketProfile(points: SocketProfilePoint[]): SocketProfilePoint[] {
  const out: SocketProfilePoint[] = [];
  for (const pt of points) {
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev.s - pt.s) < EPS && Math.abs(prev.r - pt.r) < EPS) continue;
    out.push({ s: pt.s, r: pt.r });
  }
  return out;
}

export type SocketProfilesResult = {
  rimInnerRadius: number;
  rimOuterRadius: number;
  passageRadius: number;
  stopLedge: number;
  totalEndLength: number;
  outerProfile: SocketProfilePoint[];
  innerProfile: SocketProfilePoint[];
};

/**
 * Shared coaxial socket profile calculation (rim at `s = 0`, inward along `+s`).
 * - Pipe fitting passes its `stopLedge` (capped at 2 mm / 60 % open) and `bodyInnerRadius`.
 * - Bell end on Tube/Bent Tube passes `bodyInnerRadius = pipeOD / 2 - wall` and
 *   `stopLedge = rimInnerRadius - bodyInnerRadius = wall + clearance`, so the 45-deg inner cone
 *   goes straight down to the pipe's bore and the parallel 45-deg outer cone keeps full `wall` thickness.
 */
export function buildSocketProfiles(options: {
  pipeOuterDiameter: number;
  depth: number;
  wall: number;
  clearance: number;
  bodyInnerRadius: number;
  stopLedge: number;
}): SocketProfilesResult {
  const { pipeOuterDiameter, depth, wall, clearance, bodyInnerRadius, stopLedge } = options;
  const bodyOuterRadius = bodyInnerRadius + wall;

  const rSockIn = socketInnerRadius(pipeOuterDiameter, clearance);
  const rSockOut = rSockIn + wall;
  const rPass = rSockIn - stopLedge;

  const sLedgeEnd = depth + stopLedge;
  const widenDelta = Math.max(0, bodyInnerRadius - rPass);
  const sInEnd = sLedgeEnd + widenDelta;

  let outerProfile: SocketProfilePoint[];
  let totalEndLength: number;

  if (bodyOuterRadius <= rSockOut + EPS) {
    // Outer narrows (or stays equal) from rSockOut down to bodyOuterRadius along a 45-deg cone.
    const drop = Math.max(0, rSockOut - bodyOuterRadius);
    const sOutStart = depth + wall * SOCKET_SQRT2_MINUS_1;
    const sOutEnd = sOutStart + drop;
    totalEndLength = Math.max(sInEnd, sOutEnd);
    outerProfile = cleanSocketProfile([
      { s: 0, r: rSockOut },
      { s: sOutStart, r: rSockOut },
      { s: sOutEnd, r: bodyOuterRadius },
      { s: totalEndLength, r: bodyOuterRadius },
    ]);
  } else {
    // Outer widens from rSockOut up to bodyOuterRadius along a 45-deg cone parallel to the inner widening cone.
    const rise = bodyOuterRadius - rSockOut;
    const sOutStart = Math.max(0, depth + 2 * stopLedge - wall * SOCKET_SQRT2_MINUS_1);
    const sOutEnd = sOutStart + rise;
    totalEndLength = Math.max(sInEnd, sOutEnd);
    outerProfile = cleanSocketProfile([
      { s: 0, r: rSockOut },
      { s: sOutStart, r: rSockOut },
      { s: sOutEnd, r: bodyOuterRadius },
      { s: totalEndLength, r: bodyOuterRadius },
    ]);
  }

  const innerProfile = cleanSocketProfile([
    { s: 0, r: rSockIn },
    { s: depth, r: rSockIn },
    { s: sLedgeEnd, r: rPass },
    { s: sInEnd, r: bodyInnerRadius },
    { s: totalEndLength, r: bodyInnerRadius },
  ]);

  return {
    rimInnerRadius: rSockIn,
    rimOuterRadius: rSockOut,
    passageRadius: rPass,
    stopLedge,
    totalEndLength,
    outerProfile,
    innerProfile,
  };
}
