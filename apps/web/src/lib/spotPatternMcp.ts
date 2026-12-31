import {
  DEFAULT_SPOT_PATTERN,
  MAX_EDGE_SPOTS,
  MAX_OTHER_FACES,
  SPOT_ARRANGEMENTS,
  SPOT_CIRCLE_CENTERS,
  SPOT_PATTERN_LIMITS,
  type SpotArrangement,
  type SpotPattern,
  type SpotTrouble,
} from "@/lib/spotPattern";
import type { SpotPatternState } from "@/lib/spotReport";
import { SPOT_CORNERS, type SpotCorner } from "@/lib/threadInsertGeometry";

/*
 * Several spots at once over the AI bridge (Discussion #3241): the `spots` of thread_insert, magnet_pocket and
 * drilling_jig, in words that fit the arrangement asked for ("spacing" for a row or an edge), read into the settings the
 * windows use. What is out of its range or does not belong to the arrangement is refused with the reason, not bent.
 */

const FIELDS: Record<SpotArrangement, readonly string[]> = {
  single: [],
  corners: [],
  row: ["count", "angle", "margin", "spacing", "from"],
  circle: ["count", "diameter", "start", "span", "center"],
  edge: ["count", "spacing", "distance", "corners", "start"],
};
const COMMON = ["arrangement", "side", "faces", "measureFrom", "leaveOut"];
const SIDES = ["none", "opposite", "faces"] as const;

export type McpSpots = { pattern: SpotPattern; corner: SpotCorner; faces: unknown[] };

/** The `spots` a command was given, or null for none; throws with the reason where they make no sense. */
export function readMcpSpots(value: unknown, action: string): McpSpots | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error(`${action} spots must be an object, such as { "arrangement": "row", "count": 3 }`);
  const given = value as Record<string, unknown>;
  const has = (name: string) => given[name] !== undefined && given[name] !== null;
  const choice = <T extends string>(name: string, among: readonly T[], fallback: T): T => {
    if (!has(name)) return fallback;
    if (!among.includes(given[name] as T)) throw new Error(`${action} spots.${name} must be one of ${among.join(", ")}`);
    return given[name] as T;
  };
  const arrangement = choice("arrangement", SPOT_ARRANGEMENTS, "single");
  const allowed = [...COMMON, ...FIELDS[arrangement]];
  for (const name of Object.keys(given)) {
    if (has(name) && !allowed.includes(name)) throw new Error(`${action} spots.${name} does not go with arrangement ${arrangement}; it takes ${allowed.join(", ")}`);
  }
  const number = (name: string, field: keyof typeof SPOT_PATTERN_LIMITS, whole = false): number | null => {
    if (!has(name)) return null;
    const { min, max } = SPOT_PATTERN_LIMITS[field];
    const entry = given[name];
    if (typeof entry !== "number" || !Number.isFinite(entry) || entry < min || entry > max || (whole && !Number.isInteger(entry))) {
      throw new Error(`${action} spots.${name} must be a ${whole ? "whole number" : "number"} from ${min} to ${max}`);
    }
    return entry;
  };
  const flag = (name: string, fallback: boolean) => {
    if (!has(name)) return fallback;
    if (typeof given[name] !== "boolean") throw new Error(`${action} spots.${name} must be true or false`);
    return given[name] as boolean;
  };
  if (has("faces") && !Array.isArray(given.faces)) throw new Error(`${action} spots.faces must be a list of sides ("left") or of { point, normal }`);
  const faces = has("faces") ? given.faces as unknown[] : [];
  if (faces.length > MAX_OTHER_FACES) throw new Error(`${action} spots.faces takes at most ${MAX_OTHER_FACES} other faces`);
  const isVec3 = (entry: unknown): entry is [number, number, number] => Array.isArray(entry) && entry.length === 3 && entry.every((n) => typeof n === "number" && Number.isFinite(n));
  const FACE_SIDES = ["bottom", "top", "left", "right", "front", "back"] as const;
  for (const entry of faces) {
    if (typeof entry === "string") {
      if (!FACE_SIDES.includes(entry as (typeof FACE_SIDES)[number])) {
        throw new Error(`${action} spots.faces side must be one of ${FACE_SIDES.join(", ")}`);
      }
      continue;
    }
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`${action} spots.faces entries must be a side ("left") or { point, normal }`);
    }
    const { point, normal } = entry as Record<string, unknown>;
    if (!isVec3(point) || !isVec3(normal) || Math.hypot(normal[0], normal[1], normal[2]) < 1e-6) {
      throw new Error(`${action} spots.faces object entries must have point [x, y, z] and non-zero normal [x, y, z]`);
    }
  }
  const side = choice("side", SIDES, faces.length ? "faces" : "none");
  if (side === "faces" && !faces.length) throw new Error(`${action} spots.side faces needs faces: the other faces, as sides ("left") or as { point, normal }`);
  if (side !== "faces" && faces.length) throw new Error(`${action} spots.faces goes with side faces only`);

  const pattern: SpotPattern = { ...DEFAULT_SPOT_PATTERN, arrangement, side, leaveOut: flag("leaveOut", false) };
  if (arrangement === "row") {
    if (has("margin") && has("spacing")) throw new Error(`${action} spots takes margin (spread between the edges) or spacing (a set distance), not both`);
    if (has("from") && !has("spacing")) throw new Error(`${action} spots.from goes with spacing: spread between the edges a row has its place`);
    pattern.rowCount = number("count", "rowCount", true) ?? pattern.rowCount;
    pattern.rowAngle = number("angle", "rowAngle");
    pattern.rowMargin = number("margin", "rowMargin");
    pattern.rowSpacing = number("spacing", "rowSpacing");
    pattern.rowBy = has("spacing") ? "spacing" : "edges";
    pattern.rowFrom = choice("from", ["middle", "start"] as const, "middle");
  } else if (arrangement === "circle") {
    pattern.circleCount = number("count", "circleCount", true) ?? pattern.circleCount;
    pattern.circleDiameter = number("diameter", "circleDiameter");
    pattern.circleStart = number("start", "circleStart") ?? 0;
    pattern.circleSpan = number("span", "circleSpan") ?? 360;
    pattern.circleCenter = has("center") ? choice("center", SPOT_CIRCLE_CENTERS, "spot") : null;
  } else if (arrangement === "edge") {
    if (has("count") && has("spacing")) throw new Error(`${action} spots takes count or spacing along the edge, not both`);
    pattern.edgeCount = number("count", "edgeCount", true) ?? pattern.edgeCount;
    pattern.edgeSpacing = number("spacing", "edgeSpacing") ?? pattern.edgeSpacing;
    pattern.edgeBy = has("spacing") ? "spacing" : "count";
    pattern.edgeDistance = number("distance", "edgeDistance");
    pattern.edgeCorners = flag("corners", true);
    pattern.edgeStart = number("start", "edgeStart") ?? 0;
  }
  return { pattern, corner: choice("measureFrom", SPOT_CORNERS, "bottomLeft"), faces };
}

const TROUBLES: Record<SpotTrouble, string> = {
  off: "beside the part or over an opening",
  wall: "too thin a wall beside the hole",
  depth: "not deep enough",
  close: "too close to another spot",
  meets: "its hole would run into one from another side",
  unread: "the part could not be measured there",
};
const PROBLEMS = {
  noEnds: "the wall goes all the way round, so a row round it has no edges to spread between: give spacing, or arrangement circle",
  noRoom: "there is no room for the arrangement on this face: a smaller margin or distance",
  tooMany: `that is more than ${MAX_EDGE_SPOTS} spots: a larger spacing`,
  waiting: "the geometry kernel is still loading: run the command again",
} as const;
const round = (value: number) => Number(value.toFixed(3)) + 0;
const triple = ({ x, y, z }: { x: number; y: number; z: number }) => [round(x), round(y), round(z)];

/** The spots as the answer gives them: each with its place, whether it fits and what is wrong with it. */
export function mcpSpotsReport(state: SpotPatternState) {
  const { resolved, arrangement } = state;
  return {
    arrangement,
    ...(arrangement === "row" ? { angle: resolved.rowAngle, ...(state.pattern.rowBy === "edges" ? { margin: resolved.rowMargin } : { spacing: resolved.rowSpacing }) } : {}),
    ...(arrangement === "circle" && !state.wall ? { diameter: resolved.circleDiameter, center: resolved.circleCenter } : {}),
    ...(arrangement === "edge" ? { distance: resolved.edgeDistance } : {}),
    count: state.report.count,
    fit: state.report.fit,
    ...(state.report.problem ? { problem: PROBLEMS[state.report.problem] } : {}),
    ...(state.noOpposite ? { note: "the part has no flat face straight behind this one" } : {}),
    places: state.spots.map((spot, index) => ({
      number: index + 1,
      side: spot.side,
      point: triple(spot.workplane.origin),
      normal: triple(spot.workplane.normal),
      wall: round(spot.result.wall),
      materialDepth: round(spot.result.materialDepth),
      allowed: !spot.trouble,
      ...(spot.trouble ? { trouble: TROUBLES[spot.trouble] } : {}),
    })),
  };
}

/** Why no hole is made: the arrangement has no room, or which spots do not fit and why. */
export function mcpSpotsRefusal(state: SpotPatternState) {
  const { report } = state;
  if (report.problem) return PROBLEMS[report.problem];
  if (state.noOpposite) return "the part has no flat face straight behind this one";
  const reasons = Object.entries(report.troubles).map(([name, group]) => `spot ${group.spots}: ${TROUBLES[name as SpotTrouble]}`);
  return `${report.count - report.fit} of ${report.count} spots do not fit (${reasons.join("; ")})${report.fit > 0 && !state.pattern.leaveOut ? "; leaveOut makes the others" : ""}`;
}
