import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import {
  bentTubeSegmentMinLength,
  bentTubeBellPlanFromSettings,
  cleanSocketProfile,
  evalAxialProfileRadius,
  MAX_BELL_CLEARANCE,
  MAX_BELL_DEPTH,
  MIN_BELL_CLEARANCE,
  MIN_BELL_DEPTH,
  normalizeBellEnd,
  type BellCutProfile,
  type BellEndMode,
  type SocketProfilePoint,
} from "@/lib/tubeBell";
import {
  CHANNEL_DOVETAIL_LENGTH,
  channelBranchPlan,
  channelDovetailPlan,
  channelEndFaces,
  normalizeChannelDovetail,
  normalizeChannelDovetailGap,
  type ChannelDovetailMode,
  type ChannelDovetailPlan,
  channelRidge,
  DEFAULT_CHANNEL_BRANCH_LENGTH,
  MAX_CHANNEL_BRANCH_LENGTH,
  normalizeChannelBranch,
  type ChannelBranchEnd,
} from "@/lib/uChannelDovetail";
import { reversedFace, teeArcPoint, teePolygons, teeShape, type TeePoint, type TeeShape } from "@/lib/uChannelTee";
import type { BentTubeInnerProfile, BentTubeLid, BentTubeProfile, BentTubeSegment, WorkplaneShape } from "@/types/layerling";

/*
 * Bent Tube: a pipe that follows a chain of segments. Every segment is a
 * straight run followed by a true circular-arc bend (constant centre-line
 * radius). The roll of a segment turns the plane of its bend about the
 * current running direction, relative to the previous bend.
 *
 * The body is built directly as an indexed triangle mesh: a ring of profile
 * points at every station along the path, consecutive rings stitched into
 * walls, and both ends closed with caps that share exactly the ring vertices.
 * Every edge is therefore used by exactly two triangles with opposite
 * direction, which is what grouping, hole subtraction and slicers need.
 *
 * Coordinate conventions match the other parametric shapes: the path starts at
 * the origin running along +X, the first bend (roll 0) turns within the
 * horizontal plane towards -Z, and roll +90 turns it upwards (+Y). The
 * profile's own axes are carried along the path, so a square tube keeps its
 * orientation relative to the material when the bend plane is rolled.
 *
 * The rectangle profile (a slot for a flat ribbon, Discussion #2525) is the
 * size high (along v, up at the start) and its own width wide (along u, the
 * first bend's side at the start); the other profiles are regular.
 *
 * The U channel profile (Discussion #2929) is open on top (+v): its size is the outer height, its own width the outer
 * width, and its wall the thickness of the floor and both sides. A 45-degree ridge runs along the outside of each
 * side near the top. Its snap-on lid (bentTubeLid) is a tube of its own with the same settings: a top plate with a
 * skirt down the outside of each side, whose 45-degree hook catches under the ridge. The lid is laid upside down for
 * printing, which is the same as rolling the whole path by 180 degrees about its start and turning the section round,
 * so it is built that way from the channel's own segments: both parts follow the same centre line, through any bend.
 * With dovetail ends (channelDovetail) the channel's first or last straight run ends in a piece of its own, given as
 * flat faces (uChannelDovetail.ts), and the section is swept between them.
 */

export const BENT_TUBE_PROFILES: readonly BentTubeProfile[] = ["round", "square", "hexagon", "octagon", "rectangle", "uChannel"];
// A rectangle has a width of its own, which an opening would need as well: openings keep the regular profiles.
export const BENT_TUBE_INNER_PROFILES: readonly BentTubeInnerProfile[] = ["none", "round", "square", "hexagon", "octagon"];

export const DEFAULT_BENT_TUBE_PROFILE: BentTubeProfile = "round";
export const DEFAULT_BENT_TUBE_INNER_PROFILE: BentTubeInnerProfile = "round";
export const DEFAULT_BENT_TUBE_SIZE = 10;
/** The rectangle profile's width when none is given: twice its height, a flat slot. */
export const DEFAULT_BENT_TUBE_PROFILE_WIDTH_FACTOR = 2;
export const DEFAULT_BENT_TUBE_WALL = 1.5;
export const DEFAULT_BENT_TUBE_QUALITY = 32;

export const MIN_BENT_TUBE_SIZE = 1;
export const MAX_BENT_TUBE_SIZE = 500;
export const MIN_BENT_TUBE_WALL = 0.2;
export const MIN_BENT_TUBE_QUALITY = 12;
export const MAX_BENT_TUBE_QUALITY = 96;
export const MAX_BENT_TUBE_SEGMENTS = 12;
export const MAX_BENT_TUBE_SEGMENT_LENGTH = 1000;
export const MAX_BENT_TUBE_BEND_ANGLE = 180;
export const MAX_BENT_TUBE_ROLL = 180;
export const MAX_BENT_TUBE_BEND_RADIUS = 1000;
/**
 * Clearance between the bend axis and the innermost profile point. At zero the
 * inner side of the bend would collapse onto one line and the body would stop
 * being a closed solid.
 */
export const BENT_TUBE_BEND_RADIUS_CLEARANCE = 0.1;
/** Smallest inner opening left when a wall is as thick as it may get. */
const MIN_BENT_TUBE_INNER_RADIUS = 0.1;
/** A path that is shorter than this in total gets its first straight run lengthened. */
const MIN_BENT_TUBE_PATH_LENGTH = 1;

/** The U channel's lid: the gap between its hooks and the channel's ridges, when the printer gives none, and the most it may be. */
export const DEFAULT_U_CHANNEL_LID_PLAY = 0.2;
export const MAX_U_CHANNEL_LID_PLAY = 0.5;

export const DEFAULT_BENT_TUBE_SEGMENTS: readonly BentTubeSegment[] = [
  { length: 25, bendAngle: 90, bendRadius: 15, roll: 0 },
  { length: 25, bendAngle: 0, bendRadius: 15, roll: 0 },
];

export type BentTubeShapeFields = {
  bentTubeProfile?: BentTubeProfile;
  bentTubeInnerProfile?: BentTubeInnerProfile;
  bentTubeSize?: number;
  /** The rectangle profile's width in mm (its height is the size); the other profiles have none. */
  bentTubeProfileWidth?: number;
  bentTubeWall?: number;
  bentTubeQuality?: number;
  bentTubeSegments?: BentTubeSegment[];
  /** U channel only: this tube is the channel's snap-on lid, laid upside down for printing. */
  bentTubeLid?: BentTubeLid;
  /** Widened bell end on round/round bent tubes (Discussion #3229). */
  bellEnd?: BellEndMode;
  bellDepth?: number;
  bellClearance?: number;
  /** U channel only: a dovetail socket at the start, a tail at the end, or both (Discussion #3236). */
  channelDovetail?: ChannelDovetailMode;
  channelDovetailGap?: number;
  /** U channel only, a straight one: a side branch from its middle, by what the branch's end is, and how far it reaches from there. */
  channelBranch?: ChannelBranchEnd;
  channelBranchLength?: number;
  /** Internal explicit bell profile for splitBentTubeBore / cutLoosePieces (never saved). */
  bellCut?: BellCutProfile;
};

export type BentTubeSettings = {
  profile: BentTubeProfile;
  innerProfile: BentTubeInnerProfile;
  size: number;
  /** The rectangle profile's width; the size for the other profiles, which have no width of their own. */
  width: number;
  wall: number;
  quality: number;
  segments: BentTubeSegment[];
  /** U channel only: the lid's play, when this tube is the lid; null for the channel and every other tube. */
  lidPlay: number | null;
  bellEnd?: BellEndMode;
  bellDepth?: number;
  bellClearance?: number;
  channelDovetail?: ChannelDovetailMode;
  channelDovetailGap?: number;
  /** U channel only, a straight one: a side branch from its middle, by what the branch's end is, and how far it reaches from there. */
  channelBranch?: ChannelBranchEnd;
  channelBranchLength?: number;
  bellCut?: BellCutProfile;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finite(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function normalizeBentTubeProfile(value: unknown): BentTubeProfile {
  return BENT_TUBE_PROFILES.includes(value as BentTubeProfile) ? value as BentTubeProfile : DEFAULT_BENT_TUBE_PROFILE;
}

export function normalizeBentTubeInnerProfile(value: unknown): BentTubeInnerProfile {
  return BENT_TUBE_INNER_PROFILES.includes(value as BentTubeInnerProfile) ? value as BentTubeInnerProfile : DEFAULT_BENT_TUBE_INNER_PROFILE;
}

export function normalizeBentTubeSize(value: unknown) {
  return clamp(finite(value, DEFAULT_BENT_TUBE_SIZE), MIN_BENT_TUBE_SIZE, MAX_BENT_TUBE_SIZE);
}

/** The rectangle profile's width: as the size allows, twice the size when none is given. */
export function normalizeBentTubeProfileWidth(value: unknown, size: number) {
  return clamp(finite(value, size * DEFAULT_BENT_TUBE_PROFILE_WIDTH_FACTOR), MIN_BENT_TUBE_SIZE, MAX_BENT_TUBE_SIZE);
}

export function normalizeBentTubeQuality(value: unknown) {
  const rounded = Math.round(clamp(finite(value, DEFAULT_BENT_TUBE_QUALITY), MIN_BENT_TUBE_QUALITY, MAX_BENT_TUBE_QUALITY) / 4) * 4;
  return clamp(rounded, MIN_BENT_TUBE_QUALITY, MAX_BENT_TUBE_QUALITY);
}

function profileSides(profile: BentTubeProfile, quality: number) {
  if (profile === "square" || profile === "rectangle") return 4;
  if (profile === "uChannel") return 4;
  if (profile === "hexagon") return 6;
  if (profile === "octagon") return 8;
  return quality;
}

/**
 * The profile size is the diameter of a round tube and the width across flats
 * of a polygonal one. A round tube is drawn with its corners on that circle,
 * so its flats lie slightly inside it.
 */
function outerInradius(profile: BentTubeProfile, size: number, quality: number, width = size) {
  const half = size / 2;
  if (profile === "rectangle") return Math.min(size, width) / 2;
  return profile === "round" ? half * Math.cos(Math.PI / quality) : half;
}

/** The U channel's ridge: how far it stands out from the side, as the wall and the height allow. */
export function uChannelRidge(size: number, wall: number) {
  return channelRidge(size, wall);
}

/** The play the lid's hooks really keep: never more than half the ridge, so the hook still catches under it. */
export function uChannelLidHookPlay(size: number, wall: number, play: number) {
  return Math.min(Math.max(0, play), uChannelRidge(size, wall) / 2);
}

/** The most gap the lid's hooks can have on this channel, in whole hundredths: more would change nothing. */
export function uChannelLidMaxPlay(size: number, wall: number) {
  return Math.min(MAX_U_CHANNEL_LID_PLAY, Math.floor(uChannelRidge(size, wall) * 50 + 1e-6) / 100);
}

/**
 * The U channel's section, counter-clockwise in (u, v) round the centre line (the middle of its box): floor and two
 * sides `wall` thick, open on top, a 45-degree ridge `ridge` deep on the outside of each side just below the top.
 */
export function uChannelProfilePoints(width: number, size: number, wall: number): Profile2D {
  const w = width / 2, top = size / 2, r = uChannelRidge(size, wall);
  return [
    [-w, -top], [w, -top],
    [w, top - 3 * r], [w + r, top - 2 * r], [w, top - r],
    [w, top], [w - wall, top], [w - wall, -top + wall], [-w + wall, -top + wall], [-w + wall, top], [-w, top],
    [-w, top - r], [-w - r, top - 2 * r], [-w, top - 3 * r],
  ];
}

/**
 * The U channel's snap-on lid in the channel's (u, v): a plate `wall` thick lying on the sides' tops, and a skirt
 * `wall` thick down the outside of each side, `play` clear of the ridge, with a hook under it whose top face is
 * 45 degrees and `play` from the ridge's lower face. `printed` turns the section round (the plate at the bottom),
 * as the lid is printed. Counter-clockwise either way.
 */
export function uChannelLidProfilePoints(width: number, size: number, wall: number, play: number, printed = true): Profile2D {
  const w = width / 2, top = size / 2, r = uChannelRidge(size, wall);
  play = uChannelLidHookPlay(size, wall, play);
  const inner = w + r + play;
  const outer = inner + wall;
  const tip = w + play;
  const hookBottom = top - 3 * r + play - play * Math.SQRT2;
  const hookTop = top - 2 * r + play - play * Math.SQRT2;
  const points: Profile2D = [
    [outer, hookBottom], [outer, top + wall], [-outer, top + wall], [-outer, hookBottom],
    [-inner, hookBottom], [-tip, hookBottom], [-inner, hookTop], [-inner, top],
    [inner, top], [inner, hookTop], [tip, hookBottom], [inner, hookBottom],
  ];
  return printed ? points.map(([a, b]) => [-a, -b] as [number, number]) : points;
}

/** The farthest any point of the U channel or of its lid (at the most play) lies from the centre line. */
function uChannelCircumradius(width: number, size: number, wall: number) {
  const points = [...uChannelProfilePoints(width, size, wall), ...uChannelLidProfilePoints(width, size, wall, MAX_U_CHANNEL_LID_PLAY)];
  return Math.max(...points.map(([a, b]) => Math.hypot(a, b)));
}

/** Distance from the centre line to the outermost profile corner. `width` is the rectangle's, ignored otherwise. */
export function bentTubeOuterCircumradius(profile: BentTubeProfile, size: number, quality = DEFAULT_BENT_TUBE_QUALITY, width = size, wall = DEFAULT_BENT_TUBE_WALL) {
  const half = size / 2;
  // The channel and its lid share one centre line and one set of bends: both are measured by the larger, the lid.
  if (profile === "uChannel") return uChannelCircumradius(width, size, wall);
  if (profile === "rectangle") return Math.hypot(size, width) / 2;
  return profile === "round" ? half : half / Math.cos(Math.PI / profileSides(profile, normalizeBentTubeQuality(quality)));
}

/**
 * The thickest wall that still leaves an opening. With the same profile inside
 * and out the wall is uniform. With different profiles the value is the
 * thinnest point of the wall: the inner profile's corners stay that far inside
 * the outer profile's flats, so the inner profile can never break through.
 */
export function bentTubeWallLimits(profile: BentTubeProfile, innerProfile: BentTubeInnerProfile, size: number, quality = DEFAULT_BENT_TUBE_QUALITY, width = size) {
  // The U channel: a floor and two sides, leaving at least a millimetre of opening each way.
  if (profile === "uChannel") return { min: MIN_BENT_TUBE_WALL, max: Math.max(MIN_BENT_TUBE_WALL, Math.min(width / 2 - 0.5, size - 1)) };
  const q = normalizeBentTubeQuality(quality);
  const available = innerProfile === profile
    ? (profile === "round" ? size / 2 : outerInradius(profile, size, q))
    : outerInradius(profile, size, q, width);
  const max = Math.max(MIN_BENT_TUBE_WALL, available - MIN_BENT_TUBE_INNER_RADIUS);
  return { min: MIN_BENT_TUBE_WALL, max };
}

export function normalizeBentTubeWall(value: unknown, profile: BentTubeProfile, innerProfile: BentTubeInnerProfile, size: number, quality = DEFAULT_BENT_TUBE_QUALITY, width = size) {
  const limits = bentTubeWallLimits(profile, innerProfile, size, quality, width);
  return clamp(finite(value, DEFAULT_BENT_TUBE_WALL), limits.min, limits.max);
}

/** The tightest bend the outer profile allows without folding into itself. */
export function minBentTubeBendRadius(profile: BentTubeProfile, size: number, quality = DEFAULT_BENT_TUBE_QUALITY, width = size, wall = DEFAULT_BENT_TUBE_WALL) {
  return bentTubeOuterCircumradius(profile, size, quality, width, wall) + BENT_TUBE_BEND_RADIUS_CLEARANCE;
}

/** Wraps an angle into [-180, 180] so a typed 270 means the same as -90. */
function wrapDegrees(value: number) {
  const wrapped = ((((value + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 && value > 0 ? 180 : wrapped;
}

export function normalizeBentTubeSegment(segment: Partial<BentTubeSegment> | undefined, minBendRadius: number): BentTubeSegment {
  const source = segment ?? {};
  return {
    length: clamp(finite(source.length, 0), 0, MAX_BENT_TUBE_SEGMENT_LENGTH),
    bendAngle: clamp(finite(source.bendAngle, 0), -MAX_BENT_TUBE_BEND_ANGLE, MAX_BENT_TUBE_BEND_ANGLE),
    bendRadius: clamp(finite(source.bendRadius, minBendRadius), minBendRadius, Math.max(minBendRadius, MAX_BENT_TUBE_BEND_RADIUS)),
    roll: wrapDegrees(finite(source.roll, 0)),
  };
}

export function normalizeBentTubeSegments(value: unknown, profile: BentTubeProfile, size: number, quality = DEFAULT_BENT_TUBE_QUALITY, width = size, wall = DEFAULT_BENT_TUBE_WALL): BentTubeSegment[] {
  const minRadius = minBentTubeBendRadius(profile, size, quality, width, wall);
  const source = Array.isArray(value) && value.length > 0 ? value : DEFAULT_BENT_TUBE_SEGMENTS;
  const segments = source
    .slice(0, MAX_BENT_TUBE_SEGMENTS)
    .map((segment) => normalizeBentTubeSegment(segment && typeof segment === "object" ? segment as Partial<BentTubeSegment> : undefined, minRadius));
  const pathLength = segments.reduce((total, segment) => total + segment.length + (Math.abs(segment.bendAngle) * Math.PI / 180) * segment.bendRadius, 0);
  if (pathLength < MIN_BENT_TUBE_PATH_LENGTH) {
    segments[0] = { ...segments[0], length: segments[0].length + (MIN_BENT_TUBE_PATH_LENGTH - pathLength) };
  }
  return segments;
}

export function bentTubeSettings(shape: BentTubeShapeFields): BentTubeSettings {
  const profile = normalizeBentTubeProfile(shape.bentTubeProfile);
  const uChannel = profile === "uChannel";
  // The U channel is its own opening: it has no inner profile.
  const innerProfile = uChannel ? "none" : normalizeBentTubeInnerProfile(shape.bentTubeInnerProfile);
  const size = normalizeBentTubeSize(shape.bentTubeSize);
  const quality = normalizeBentTubeQuality(shape.bentTubeQuality);
  const width = profile === "rectangle" || uChannel ? normalizeBentTubeProfileWidth(shape.bentTubeProfileWidth, size) : size;
  const wall = normalizeBentTubeWall(shape.bentTubeWall, profile, innerProfile, size, quality, width);
  const bellEnd = normalizeBellEnd(shape.bellEnd);
  const channelDovetail = normalizeChannelDovetail(shape.channelDovetail);
  const channelBranch = normalizeChannelBranch(shape.channelBranch);
  return {
    profile,
    innerProfile,
    size,
    width,
    quality,
    wall,
    segments: normalizeBentTubeSegments(shape.bentTubeSegments, profile, size, quality, width, wall),
    lidPlay: uChannel && shape.bentTubeLid ? clamp(finite(shape.bentTubeLid.play, DEFAULT_U_CHANNEL_LID_PLAY), 0, MAX_U_CHANNEL_LID_PLAY) : null,
    ...(bellEnd !== "none" ? { bellEnd } : {}),
    ...(typeof shape.bellDepth === "number" && Number.isFinite(shape.bellDepth) ? { bellDepth: clamp(shape.bellDepth, MIN_BELL_DEPTH, MAX_BELL_DEPTH) } : {}),
    ...(typeof shape.bellClearance === "number" && Number.isFinite(shape.bellClearance) ? { bellClearance: clamp(shape.bellClearance, MIN_BELL_CLEARANCE, MAX_BELL_CLEARANCE) } : {}),
    // The gap goes with every socket, the branch's too.
    ...(channelDovetail !== "none" ? { channelDovetail } : {}),
    ...(channelDovetail !== "none" || channelBranch === "socket" ? { channelDovetailGap: normalizeChannelDovetailGap(shape.channelDovetailGap) } : {}),
    ...(channelBranch ? { channelBranch, channelBranchLength: clamp(finite(shape.channelBranchLength, DEFAULT_CHANNEL_BRANCH_LENGTH), 0, MAX_CHANNEL_BRANCH_LENGTH) } : {}),
    ...(shape.bellCut ? { bellCut: shape.bellCut } : {}),
  };
}

/**
 * The stored fields exactly as the geometry will read them. The rectangle's width only for a rectangle, so the other
 * tubes are stored as before; a width kept from a rectangle stays, should the profile become a rectangle again.
 */
export function normalizedBentTubeFields(shape: BentTubeShapeFields): Required<Omit<BentTubeShapeFields, "bentTubeProfileWidth" | "bentTubeLid" | "bellEnd" | "bellDepth" | "bellClearance" | "channelDovetail" | "channelDovetailGap" | "channelBranch" | "channelBranchLength" | "bellCut">> & Pick<BentTubeShapeFields, "bentTubeProfileWidth" | "bellEnd" | "bellDepth" | "bellClearance" | "channelDovetail" | "channelDovetailGap" | "channelBranch" | "channelBranchLength" | "bellCut"> {
  const settings = bentTubeSettings(shape);
  const bellFields: Pick<BentTubeShapeFields, "bellEnd" | "bellDepth" | "bellClearance" | "bellCut"> = {};
  if (settings.bellEnd && settings.bellEnd !== "none") {
    const plan = bentTubeBellPlanFromSettings(settings);
    bellFields.bellEnd = settings.bellEnd;
    bellFields.bellDepth = plan.active ? plan.depth : settings.bellDepth;
    bellFields.bellClearance = plan.active ? plan.clearance : settings.bellClearance;
  }
  if (settings.bellCut) bellFields.bellCut = settings.bellCut;
  return {
    bentTubeProfile: settings.profile,
    // The U channel draws no opening of its own, but keeps the one chosen before, for when the profile is changed back.
    bentTubeInnerProfile: settings.profile === "uChannel" ? normalizeBentTubeInnerProfile(shape.bentTubeInnerProfile) : settings.innerProfile,
    bentTubeSize: settings.size,
    ...(settings.profile === "rectangle" || settings.profile === "uChannel" ? { bentTubeProfileWidth: settings.width } : shape.bentTubeProfileWidth !== undefined ? { bentTubeProfileWidth: shape.bentTubeProfileWidth } : {}),
    bentTubeWall: settings.wall,
    bentTubeQuality: settings.quality,
    bentTubeSegments: settings.segments,
    ...bellFields,
    ...(settings.channelDovetail ? { channelDovetail: settings.channelDovetail } : {}),
    ...(settings.channelDovetailGap !== undefined ? { channelDovetailGap: settings.channelDovetailGap } : {}),
    ...(settings.channelBranch ? { channelBranch: settings.channelBranch, channelBranchLength: settings.channelBranchLength } : {}),
  };
}

export function bentTubeSegmentsEqual(a: readonly BentTubeSegment[] | undefined, b: readonly BentTubeSegment[] | undefined) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((segment, index) => {
    const other = b[index];
    return segment.length === other.length
      && segment.bendAngle === other.bendAngle
      && segment.bendRadius === other.bendRadius
      && segment.roll === other.roll;
  });
}

type Vec3 = [number, number, number];

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}

/** Rodrigues rotation of a vector about a unit axis. */
function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const k = cross(axis, v);
  const d = dot(axis, v) * (1 - c);
  return [
    v[0] * c + k[0] * s + axis[0] * d,
    v[1] * c + k[1] * s + axis[1] * d,
    v[2] * c + k[2] * s + axis[2] * d,
  ];
}

/** One cross-section along the path: position, running direction and the profile's own axes. */
export type BentTubeStation = {
  point: Vec3;
  tangent: Vec3;
  u: Vec3;
  v: Vec3;
  /** Distance along the centre line from the start. */
  distance: number;
};

const STATION_EPSILON = 1e-6;

function arcSteps(angleDegrees: number, quality: number) {
  return Math.max(1, Math.ceil((Math.abs(angleDegrees) * quality) / 240));
}

/**
 * Walks the segment chain and returns every cross-section the mesh needs.
 * `straightSpacing` additionally subdivides straight runs, which only the
 * self-intersection check uses; the mesh itself never needs it.
 */
export function bentTubeStations(settings: BentTubeSettings, straightSpacing = Number.POSITIVE_INFINITY): BentTubeStation[] {
  let point: Vec3 = [0, 0, 0];
  let tangent: Vec3 = [1, 0, 0];
  let bendDirection: Vec3 = [0, 0, -1];
  let u: Vec3 = [0, 0, -1];
  let v: Vec3 = [0, 1, 0];
  let distance = 0;
  const stations: BentTubeStation[] = [{ point, tangent, u, v, distance }];
  const push = () => {
    const last = stations[stations.length - 1];
    const gap = sub(point, last.point);
    if (Math.hypot(gap[0], gap[1], gap[2]) <= STATION_EPSILON) return;
    stations.push({ point, tangent, u, v, distance });
  };

  settings.segments.forEach((segment) => {
    bendDirection = normalize(rotate(bendDirection, tangent, (segment.roll * Math.PI) / 180));
    if (segment.length > STATION_EPSILON) {
      const pieces = Number.isFinite(straightSpacing) ? Math.max(1, Math.ceil(segment.length / straightSpacing)) : 1;
      const start = point;
      const startDistance = distance;
      for (let piece = 1; piece <= pieces; piece += 1) {
        const along = (segment.length * piece) / pieces;
        point = add(start, scale(tangent, along));
        distance = startDistance + along;
        push();
      }
    }
    if (Math.abs(segment.bendAngle) > 1e-9) {
      const toward = segment.bendAngle < 0 ? scale(bendDirection, -1) : bendDirection;
      const axis = normalize(cross(tangent, toward));
      const centre = add(point, scale(toward, segment.bendRadius));
      const total = (Math.abs(segment.bendAngle) * Math.PI) / 180;
      const steps = arcSteps(segment.bendAngle, settings.quality);
      const start = { point, tangent, u, v, bendDirection, distance };
      for (let step = 1; step <= steps; step += 1) {
        const angle = (total * step) / steps;
        point = add(centre, rotate(sub(start.point, centre), axis, angle));
        tangent = normalize(rotate(start.tangent, axis, angle));
        u = normalize(rotate(start.u, axis, angle));
        v = normalize(rotate(start.v, axis, angle));
        distance = start.distance + angle * segment.bendRadius;
        push();
      }
      bendDirection = normalize(rotate(start.bendDirection, axis, total));
    }
  });
  return stations;
}

type Profile2D = Array<[number, number]>;

/**
 * Regular polygon with a flat on top (+v) and, for the round profile, a
 * vertex count that follows the quality. Points run counter-clockwise in
 * (u, v), whose normal is the running direction.
 */
export function profilePoints(profile: BentTubeProfile, circumradius: number, quality: number): Profile2D {
  const sides = profileSides(profile, quality);
  const step = (Math.PI * 2) / sides;
  const offset = ((Math.PI / 2 - Math.PI / sides) % step + step) % step;
  const points: Profile2D = [];
  for (let index = 0; index < sides; index += 1) {
    const angle = offset + index * step;
    points.push([Math.cos(angle) * circumradius, Math.sin(angle) * circumradius]);
  }
  return points;
}

/**
 * The outer profile, `margin` mm larger all round: a regular polygon (or the round one) on its corner circle, or the
 * rectangle, its width along u and its size along v, counter-clockwise like profilePoints.
 */
export function bentTubeOuterProfilePoints(settings: BentTubeSettings, margin = 0): Profile2D {
  if (settings.profile === "uChannel") {
    const points = settings.lidPlay === null
      ? uChannelProfilePoints(settings.width, settings.size, settings.wall)
      : uChannelLidProfilePoints(settings.width, settings.size, settings.wall, settings.lidPlay);
    if (margin <= 0) return points;
    // A hair larger all round (the segment's highlight): its box, which holds it.
    const us = points.map(([a]) => a), vs = points.map(([, b]) => b);
    const [a0, a1, b0, b1] = [Math.min(...us) - margin, Math.max(...us) + margin, Math.min(...vs) - margin, Math.max(...vs) + margin];
    return [[a1, b1], [a0, b1], [a0, b0], [a1, b0]];
  }
  if (settings.profile !== "rectangle") return profilePoints(settings.profile, bentTubeProfileRadii(settings).outer + margin, settings.quality);
  const a = settings.width / 2 + margin, b = settings.size / 2 + margin;
  return [[a, b], [-a, b], [-a, -b], [a, -b]];
}

export type BentTubeProfiles = { outer: Profile2D; inner: Profile2D | null };

export function bentTubeProfiles(settings: BentTubeSettings): BentTubeProfiles {
  const { innerProfile, quality } = settings;
  const radii = bentTubeProfileRadii(settings);
  const outer = bentTubeOuterProfilePoints(settings);
  if (innerProfile === "none" || radii.inner === null) return { outer, inner: null };
  return { outer, inner: profilePoints(innerProfile, radii.inner, quality) };
}

/**
 * Circumradius of the outer profile and of the opening (null when solid): the
 * corners of a polygonal profile lie on that circle, and a round profile is
 * that circle - the display draws it with `quality` corners on it.
 */
export function bentTubeProfileRadii(settings: BentTubeSettings): { outer: number; inner: number | null } {
  const { profile, innerProfile, size, width, wall, quality } = settings;
  const outer = profile === "uChannel"
    ? Math.max(...bentTubeOuterProfilePoints(settings).map(([a, b]) => Math.hypot(a, b)))
    : bentTubeOuterCircumradius(profile, size, quality, width);
  if (innerProfile === "none") return { outer, inner: null };
  let innerCircumradius: number;
  if (innerProfile === profile) {
    // Same profile: a uniformly offset copy. A round tube is measured at its
    // corners, a polygonal one across its flats - both give a wall of `wall`.
    innerCircumradius = profile === "round"
      ? size / 2 - wall
      : (size / 2 - wall) / Math.cos(Math.PI / profileSides(profile, quality));
  } else {
    // Different profiles: the wall is its thinnest point, at the inner corners.
    innerCircumradius = outerInradius(profile, size, quality, width) - wall;
  }
  return { outer, inner: Math.max(MIN_BENT_TUBE_INNER_RADIUS, innerCircumradius) };
}

/**
 * One piece of the centre line for the exact body: a straight run or a bend.
 * `frame` is a 3x4 matrix, row by row, that sets a section drawn in the X/Z
 * plane at the start of the piece: local X runs along the profile's v axis,
 * local Y along the running direction and local Z along u, so a profile point
 * (a, b) in (u, v) is drawn at x = b, z = a. The matrix keeps handedness
 * (det +1). A bend turns the section about `axis` through `center` by
 * `angle` radians, right-handed - the same rotation bentTubeStations applies.
 */
export type BentTubePathPiece =
  | { kind: "straight"; frame: number[]; length: number }
  | { kind: "bend"; frame: number[]; center: Vec3; axis: Vec3; angle: number };

export type BentTubeCadSweepPiece =
  | BentTubePathPiece
  | { kind: "revolved"; frame: number[]; length: number; outer: SocketProfilePoint[]; inner?: SocketProfilePoint[] }
  /** An end of the U channel with a dovetail: its flat faces in the tube's frame, without the section it goes on from. */
  | {
    kind: "faces"; frame: number[]; length: number; faces: Vec3[][];
    /** For each face, for each of its edges, a point half way along it where the edge is part of a circle. */
    arcs?: Array<Array<Vec3 | null>>;
    /** Walls made by turning the line from `a` to `b` round an axis. */
    turned?: Array<{ a: Vec3; b: Vec3; center: Vec3; axis: Vec3; angle: number }>;
  };

type BentTubeBellEvaluator = {
  hasStart: boolean;
  hasEnd: boolean;
  totalPathLength: number;
  pipeOuterRadius: number;
  pipeInnerRadius: number | null;
  maxOuterRadius: number;
  outerEndProfile: SocketProfilePoint[];
  innerEndProfile: SocketProfilePoint[] | null;
  outerRadiusAt: (distance: number) => number;
  innerRadiusAt: (distance: number) => number | null;
  extraDistances: () => number[];
};

function bentTubeBellEvaluator(settings: BentTubeSettings): BentTubeBellEvaluator | null {
  if (settings.bellCut) {
    const cut = settings.bellCut;
    const totalPathLength = settings.segments.reduce(
      (total, seg) => total + seg.length + (Math.abs(seg.bendAngle) * Math.PI / 180) * seg.bendRadius,
      0,
    );
    const hasStart = cut.end === "start" || cut.end === "both";
    const hasEnd = cut.end === "end" || cut.end === "both";
    const outerEndProfile = cleanSocketProfile([
      { s: 0, r: cut.bellRadius },
      { s: cut.coneStart, r: cut.bellRadius },
      { s: cut.coneEnd, r: cut.pipeRadius },
    ]);
    const outerRadiusAt = (distance: number): number => {
      if (hasStart && distance < cut.coneEnd - STATION_EPSILON) {
        return evalAxialProfileRadius(outerEndProfile, distance);
      }
      if (hasEnd && totalPathLength - distance < cut.coneEnd - STATION_EPSILON) {
        return evalAxialProfileRadius(outerEndProfile, totalPathLength - distance);
      }
      return cut.pipeRadius;
    };
    const extraDistances = () => {
      const ds: number[] = [];
      if (hasStart) {
        for (const pt of outerEndProfile) {
          if (pt.s > STATION_EPSILON && pt.s < totalPathLength - STATION_EPSILON) ds.push(pt.s);
        }
      }
      if (hasEnd) {
        for (const pt of outerEndProfile) {
          const d = totalPathLength - pt.s;
          if (d > STATION_EPSILON && d < totalPathLength - STATION_EPSILON) ds.push(d);
        }
      }
      return ds.sort((a, b) => a - b);
    };
    return {
      hasStart,
      hasEnd,
      totalPathLength,
      pipeOuterRadius: cut.pipeRadius,
      pipeInnerRadius: null,
      maxOuterRadius: Math.max(cut.pipeRadius, cut.bellRadius),
      outerEndProfile,
      innerEndProfile: null,
      outerRadiusAt,
      innerRadiusAt: () => null,
      extraDistances,
    };
  }

  if (!settings.bellEnd || settings.bellEnd === "none") return null;
  const plan = bentTubeBellPlanFromSettings(settings);
  if (!plan.active || plan.effectiveBellEnd === "none") return null;
  const totalPathLength = settings.segments.reduce(
    (total, seg) => total + seg.length + (Math.abs(seg.bendAngle) * Math.PI / 180) * seg.bendRadius,
    0,
  );
  const hasStart = plan.effectiveBellEnd === "start" || plan.effectiveBellEnd === "both";
  const hasEnd = plan.effectiveBellEnd === "end" || plan.effectiveBellEnd === "both";
  const pipeOuterRadius = plan.pipeOuterDiameter / 2;
  const pipeInnerRadius = plan.pipeInnerDiameter / 2;
  const bellLen = plan.oneBellLength;

  const outerRadiusAt = (distance: number): number => {
    if (hasStart && distance < bellLen - STATION_EPSILON) {
      return evalAxialProfileRadius(plan.outerProfile, distance);
    }
    if (hasEnd && totalPathLength - distance < bellLen - STATION_EPSILON) {
      return evalAxialProfileRadius(plan.outerProfile, totalPathLength - distance);
    }
    return pipeOuterRadius;
  };
  const innerRadiusAt = (distance: number): number => {
    if (hasStart && distance < bellLen - STATION_EPSILON) {
      return evalAxialProfileRadius(plan.innerProfile, distance);
    }
    if (hasEnd && totalPathLength - distance < bellLen - STATION_EPSILON) {
      return evalAxialProfileRadius(plan.innerProfile, totalPathLength - distance);
    }
    return pipeInnerRadius;
  };
  const extraDistances = () => {
    const raw: number[] = [];
    const addFrom = (profile: readonly SocketProfilePoint[]) => {
      if (hasStart) {
        for (const pt of profile) {
          if (pt.s > STATION_EPSILON && pt.s < totalPathLength - STATION_EPSILON) raw.push(pt.s);
        }
      }
      if (hasEnd) {
        for (const pt of profile) {
          const d = totalPathLength - pt.s;
          if (d > STATION_EPSILON && d < totalPathLength - STATION_EPSILON) raw.push(d);
        }
      }
    };
    addFrom(plan.outerProfile);
    addFrom(plan.innerProfile);
    raw.sort((a, b) => a - b);
    const unique: number[] = [];
    for (const d of raw) {
      if (unique.length === 0 || d - unique[unique.length - 1] > STATION_EPSILON) unique.push(d);
    }
    return unique;
  };
  return {
    hasStart,
    hasEnd,
    totalPathLength,
    pipeOuterRadius,
    pipeInnerRadius,
    maxOuterRadius: plan.bellOuterDiameter / 2,
    outerEndProfile: plan.outerProfile,
    innerEndProfile: plan.innerProfile,
    outerRadiusAt,
    innerRadiusAt,
    extraDistances,
  };
}

function insertBellStations(stations: BentTubeStation[], extraDistances: readonly number[]): BentTubeStation[] {
  if (extraDistances.length === 0 || stations.length < 2) return stations;
  const out: BentTubeStation[] = [stations[0]];
  let ei = 0;
  for (let i = 0; i + 1 < stations.length; i += 1) {
    const a = stations[i];
    const b = stations[i + 1];
    while (ei < extraDistances.length && extraDistances[ei] <= a.distance + STATION_EPSILON) ei += 1;
    // Only subdivide straight spans (identical tangent)
    const isStraight = dot(a.tangent, b.tangent) > 1 - 1e-9;
    while (ei < extraDistances.length && extraDistances[ei] < b.distance - STATION_EPSILON) {
      const d = extraDistances[ei];
      if (isStraight) {
        const along = d - a.distance;
        out.push({
          point: add(a.point, scale(a.tangent, along)),
          tangent: a.tangent,
          u: a.u,
          v: a.v,
          distance: d,
        });
      }
      ei += 1;
    }
    out.push(b);
  }
  return out;
}

/**
 * The centre line as straight runs and true circular bends, walked exactly as
 * bentTubeStations walks it; the exact body is the section pushed along each
 * run and turned through each bend.
 */
export function bentTubePathPieces(settings: BentTubeSettings): BentTubePathPiece[] {
  let point: Vec3 = [0, 0, 0];
  let tangent: Vec3 = [1, 0, 0];
  let bendDirection: Vec3 = [0, 0, -1];
  let u: Vec3 = [0, 0, -1];
  let v: Vec3 = [0, 1, 0];
  const pieces: BentTubePathPiece[] = [];
  const frame = () => [
    v[0], tangent[0], u[0], point[0],
    v[1], tangent[1], u[1], point[1],
    v[2], tangent[2], u[2], point[2],
  ];
  settings.segments.forEach((segment) => {
    bendDirection = normalize(rotate(bendDirection, tangent, (segment.roll * Math.PI) / 180));
    if (segment.length > STATION_EPSILON) {
      pieces.push({ kind: "straight", frame: frame(), length: segment.length });
      point = add(point, scale(tangent, segment.length));
    }
    if (Math.abs(segment.bendAngle) > 1e-9) {
      const toward = segment.bendAngle < 0 ? scale(bendDirection, -1) : bendDirection;
      const axis = normalize(cross(tangent, toward));
      const center = add(point, scale(toward, segment.bendRadius));
      const total = (Math.abs(segment.bendAngle) * Math.PI) / 180;
      pieces.push({ kind: "bend", frame: frame(), center, axis, angle: total });
      point = add(center, rotate(sub(point, center), axis, total));
      tangent = normalize(rotate(tangent, axis, total));
      u = normalize(rotate(u, axis, total));
      v = normalize(rotate(v, axis, total));
      bendDirection = normalize(rotate(bendDirection, axis, total));
    }
  });
  return pieces;
}

/** Straight runs that go on from each other as one. */
function mergedStraightPieces(raw: readonly BentTubePathPiece[]): BentTubePathPiece[] {
  const merged: BentTubePathPiece[] = [];
  for (const piece of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === "straight" && piece.kind === "straight") {
      const dotT = prev.frame[1] * piece.frame[1] + prev.frame[5] * piece.frame[5] + prev.frame[9] * piece.frame[9];
      if (dotT > 1 - 1e-9) {
        merged[merged.length - 1] = { kind: "straight", frame: prev.frame, length: prev.length + piece.length };
        continue;
      }
    }
    merged.push(piece);
  }
  return merged;
}

/** How thick a U channel's floor is along its middle: a T piece with a joint has the joint's floor all over. */
export function uChannelFloor(settings: BentTubeSettings) {
  const branch = channelBranchPlan(settings);
  const dovetail = channelDovetailPlan(settings);
  const joined = settings.lidPlay === null && branch.end !== null && (dovetail.mode !== "none" || branch.end !== "plain");
  return joined ? dovetail.floor : settings.wall;
}

/** The T piece in the tube's own frame: the shape and how a point of it is set there. Null without a branch. */
function channelTee(settings: BentTubeSettings): { shape: TeeShape; place: (point: TeePoint) => Vec3; frame: number[]; length: number } | null {
  if (!settings.channelBranch) return null;
  const plan = channelBranchPlan(settings);
  if (!plan.end) return null;
  const { size, width, wall } = settings;
  const lid = settings.lidPlay !== null;
  const dovetail = channelDovetailPlan(settings);
  const floor = uChannelFloor(settings);
  const ridge = uChannelRidge(size, wall);
  const w = width / 2, top = size, inner = w - wall;
  const half: Array<[number, number]> = lid
    // From the underside of the lid's plate down the skirt, round the hook and back over the plate.
    ? lidHalf(uChannelLidProfilePoints(width, size, wall, settings.lidPlay!, false).map(([a, b]) => [a, b + size / 2]))
    : [[0, 0], [w, 0], [w, top - 3 * ridge], [w + ridge, top - 2 * ridge], [w, top - ridge], [w, top], [inner, top], [inner, floor], [0, floor]];
  const shape = teeShape({
    half, side: w, radius: plan.radius, length: plan.length, branch: plan.branchLength, floor, gap: dovetail.gap,
    start: !lid && (dovetail.mode === "start" || dovetail.mode === "both") ? "socket" : "plain",
    end: !lid && (dovetail.mode === "end" || dovetail.mode === "both") ? "tail" : "plain",
    branchEnd: plan.end,
    ...(lid ? {} : { section: { size, width, wall, ridge } }),
  });
  const [run] = mergedStraightPieces(bentTubePathPieces(settings));
  const { frame } = run;
  // The branch leaves on the side a first bend turns to when it is not rolled. The lid is drawn turned over, as it is printed.
  const place = ([s, u, z]: TeePoint): Vec3 => {
    const [a, b] = lid ? [u, size / 2 - z] : [-u, z - size / 2];
    return [0, 4, 8].map((row) => frame[row] * b + frame[row + 1] * s + frame[row + 2] * a + frame[row + 3]) as Vec3;
  };
  return { shape, place, frame, length: plan.length };
}

/** The half of the lid's section on its +u side, from the middle of its plate's underside to the middle of its top. */
function lidHalf(points: Profile2D): Array<[number, number]> {
  const from = points.findIndex(([a], index) => a > 0 && points[(index + points.length - 1) % points.length][0] < 0);
  const side: Profile2D = [];
  for (let index = 0; points[(from + index) % points.length][0] > 0; index += 1) side.push(points[(from + index) % points.length]);
  return [[0, side[0][1]], ...side, [0, side[side.length - 1][1]]];
}

/** The T piece as one piece of flat faces and turned walls for the exact body. */
function channelTeePiece(settings: BentTubeSettings): FacesPiece | null {
  const tee = channelTee(settings);
  if (!tee) return null;
  const { shape, place } = tee;
  // Set in place every face is mirrored, so it is run the other way round.
  const faces = shape.faces.map(reversedFace);
  const up = sub(place([0, 0, 1]), place([0, 0, 0]));
  return {
    kind: "faces", frame: tee.frame, length: tee.length,
    faces: faces.map((face) => face.map(({ at }) => place(at))),
    arcs: faces.map((face) => face.map(({ at, arc }) => (arc ? place(teeArcPoint(arc, 0.5, at[2])) : null))),
    turned: shape.turns.map(({ a, b, arcs: [arc] }) => ({
      // Mirrored too: the turn from the first angle to the second runs the other way about the way up.
      a: place(a), b: place(b), center: place([arc.center[0], arc.center[1], 0]), axis: up, angle: arc.from - arc.to,
    })),
  };
}

type FacesPiece = Extract<BentTubeCadSweepPiece, { kind: "faces" }>;
type ChannelDovetailPath = {
  plan: ChannelDovetailPlan;
  start: FacesPiece | null;
  end: FacesPiece | null;
  /** The triangles of each face of the two end pieces, as indices into its corners. */
  triangles: Array<Array<[number, number, number]>>;
  /** The path between the two end pieces; empty when they meet. */
  between: BentTubePathPiece[];
  /** Where on the path the part between them starts, and how far before its end it stops. */
  from: number;
  before: number;
};

/** The U channel's path with its dovetail ends taken out of the first and last straight run; null without a dovetail. */
function channelDovetailPath(settings: BentTubeSettings): ChannelDovetailPath | null {
  if (!settings.channelDovetail) return null;
  const plan = channelDovetailPlan(settings);
  // A T piece brings its ends along.
  if (channelBranchPlan(settings).end) return null;
  if (plan.mode === "none") return null;
  const between = mergedStraightPieces(bentTubePathPieces(settings));
  const section = { size: settings.size, width: settings.width, wall: settings.wall, ridge: uChannelRidge(settings.size, settings.wall) };
  // A frame's columns: the profile's v axis, the running direction, the profile's u axis and the start.
  const along = (frame: number[], distance: number) => frame.map((value, index) => (index % 4 === 3 ? value + frame[index - 2] * distance : value));
  const triangles: ChannelDovetailPath["triangles"] = [];
  const faces = (kind: "socket" | "tail", frame: number[], length: number, ramp: number, closed: boolean): Vec3[][] => channelEndFaces(kind, section, plan, ramp, closed).map((drawn) => {
    // The tail end is drawn from the far end backwards, which turns every face round.
    const face = kind === "socket" ? drawn : [...drawn].reverse();
    // Cut into triangles as drawn, before it is turned into place: the rounding of a turn would decide how corners in
    // one line are cut.
    triangles.push(faceTriangles(face));
    return face.map(([s, u, z]): Vec3 => {
      const run = kind === "socket" ? s : length - s;
      const v = z - settings.size / 2;
      return [0, 4, 8].map((row) => frame[row] * v + frame[row + 1] * run + frame[row + 2] * u + frame[row + 3]) as Vec3;
    });
  });
  let start: FacesPiece | null = null;
  let end: FacesPiece | null = null;
  let from = plan.startLength;
  let before = plan.endLength;
  if (plan.startLength > 0) {
    const run = between[0] as Extract<BentTubePathPiece, { kind: "straight" }>;
    const rest = run.length - plan.startLength;
    // A straight channel no longer than its socket end has no plain part left: the end piece closes the other end too.
    const whole = between.length === 1 && rest <= 1e-4 && plan.endLength === 0;
    // A remainder too short for a piece of its own would be a slit: the end piece moves up to what follows it.
    const frame = rest > 1e-4 ? run.frame : along(run.frame, rest);
    if (rest <= 1e-4) from += rest;
    start = { kind: "faces", frame, length: plan.startLength, faces: faces("socket", frame, plan.startLength, plan.startRamp, whole) };
    if (rest > 1e-4) between[0] = { kind: "straight", frame: along(run.frame, plan.startLength), length: rest };
    else between.shift();
  }
  if (plan.endLength > 0) {
    // With both ends on one straight run the two may leave nothing between them.
    const run = between[between.length - 1] as Extract<BentTubePathPiece, { kind: "straight" }>;
    const rest = run.length - plan.endLength;
    const frame = rest > 1e-4 ? along(run.frame, rest) : run.frame;
    if (rest <= 1e-4) before += rest;
    const whole = !start && between.length === 1 && rest <= 1e-4;
    end = { kind: "faces", frame, length: plan.endLength, faces: faces("tail", frame, plan.endLength, plan.endRamp, whole) };
    if (rest > 1e-4) between[between.length - 1] = { kind: "straight", frame: run.frame, length: rest };
    else between.pop();
  }
  return { plan, start, end, triangles, between, from, before };
}

/**
 * Path pieces for the exact CAD solid: identical to `bentTubePathPieces` when there is no bell,
 * and replaces straight end runs carrying a bell with analytic `"revolved"` pieces (cylinders + 45-deg cones)
 * that `sweptSolid` sews seamlessly to the bends. A U channel's dovetail ends are pieces given as flat faces.
 */
export function bentTubeCadSweepPieces(settings: BentTubeSettings): BentTubeCadSweepPiece[] {
  const tee = channelTeePiece(settings);
  if (tee) return [tee];
  const dovetail = channelDovetailPath(settings);
  if (dovetail) return [...(dovetail.start ? [dovetail.start] : []), ...dovetail.between, ...(dovetail.end ? [dovetail.end] : [])];
  const raw = bentTubePathPieces(settings);
  const bell = bentTubeBellEvaluator(settings);
  if (!bell) return raw;

  // Merge consecutive collinear straight pieces so a bell on a split straight run becomes one revolved piece.
  const merged = mergedStraightPieces(raw);

  const out: BentTubeCadSweepPiece[] = [];
  for (let i = 0; i < merged.length; i += 1) {
    const piece = merged[i];
    if (piece.kind !== "straight") {
      out.push(piece);
      continue;
    }
    const atStart = i === 0 && bell.hasStart;
    const atEnd = i === merged.length - 1 && bell.hasEnd;
    if (!atStart && !atEnd) {
      out.push(piece);
      continue;
    }
    const combine = (endProfile: SocketProfilePoint[], pipeR: number): SocketProfilePoint[] => {
      const pts: SocketProfilePoint[] = [];
      if (atStart) {
        for (const pt of endProfile) pts.push({ s: pt.s, r: pt.r });
      } else {
        pts.push({ s: 0, r: pipeR });
      }
      if (atEnd) {
        for (let k = endProfile.length - 1; k >= 0; k -= 1) {
          pts.push({ s: piece.length - endProfile[k].s, r: endProfile[k].r });
        }
      } else {
        pts.push({ s: piece.length, r: pipeR });
      }
      return cleanSocketProfile(pts);
    };
    const outer = combine(bell.outerEndProfile, bell.pipeOuterRadius);
    const inner = bell.innerEndProfile !== null && bell.pipeInnerRadius !== null
      ? combine(bell.innerEndProfile, bell.pipeInnerRadius)
      : undefined;
    out.push({ kind: "revolved", frame: piece.frame, length: piece.length, outer, inner });
  }
  return out;
}

/**
 * Outer bounding box in the tube's own frame, computed from outer rings only
 * (skipping inner wall rings, indices and cap triangulation).
 */
export function bentTubeOuterBounds(settings: BentTubeSettings): BentTubeBounds {
  const bell = bentTubeBellEvaluator(settings);
  if (bell) {
    const stations = insertBellStations(bentTubeStations(settings), bell.extraDistances());
    const unit = profilePoints("round", 1, settings.quality);
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let s = 0; s < stations.length; s += 1) {
      const { point, u, v, distance } = stations[s];
      const r = bell.outerRadiusAt(distance);
      const px = point[0], py = point[1], pz = point[2];
      const ux = u[0] * r, uy = u[1] * r, uz = u[2] * r;
      const vx = v[0] * r, vy = v[1] * r, vz = v[2] * r;
      for (let i = 0; i < unit.length; i += 1) {
        const a = unit[i][0], b = unit[i][1];
        const x = px + ux * a + vx * b;
        const y = py + uy * a + vy * b;
        const z = pz + uz * a + vz * b;
        if (x < min[0]) min[0] = x;
        if (x > max[0]) max[0] = x;
        if (y < min[1]) min[1] = y;
        if (y > max[1]) max[1] = y;
        if (z < min[2]) min[2] = z;
        if (z > max[2]) max[2] = z;
      }
    }
    return { min, max };
  }
  const dovetailed = buildDovetailedChannelMesh(settings);
  if (dovetailed) return boundsOf(dovetailed.positions, dovetailed.outerVertexCount);
  const stations = bentTubeStations(settings);
  const outer = bentTubeOuterProfilePoints(settings);
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let s = 0; s < stations.length; s += 1) {
    const { point, u, v } = stations[s];
    const px = point[0], py = point[1], pz = point[2];
    const ux = u[0], uy = u[1], uz = u[2];
    const vx = v[0], vy = v[1], vz = v[2];
    for (let i = 0; i < outer.length; i += 1) {
      const a = outer[i][0], b = outer[i][1];
      const x = px + ux * a + vx * b;
      const y = py + uy * a + vy * b;
      const z = pz + uz * a + vz * b;
      if (x < min[0]) min[0] = x;
      if (x > max[0]) max[0] = x;
      if (y < min[1]) min[1] = y;
      if (y > max[1]) max[1] = y;
      if (z < min[2]) min[2] = z;
      if (z > max[2]) max[2] = z;
    }
  }
  return { min, max };
}

/**
 * How the body built in its own frame (path from the origin) is placed in the
 * shape's local frame: moved so the box is centred in X and Z and rests on
 * y = 0, and stretched to the shape's width, height and depth - exactly what
 * createBentTubeGeometry does to the display mesh.
 */
export function bentTubeLocalPlacement(options: BentTubeGeometryOptions) {
  const { min, max } = bentTubeOuterBounds(bentTubeSettings(options));
  const natural: Vec3 = [Math.max(1e-6, max[0] - min[0]), Math.max(1e-6, max[1] - min[1]), Math.max(1e-6, max[2] - min[2])];
  return {
    centre: [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2] as Vec3,
    factor: [Math.max(0.01, options.width) / natural[0], Math.max(0.01, options.height) / natural[1], Math.max(0.01, options.depth) / natural[2]] as Vec3,
  };
}

function signedArea(points: Profile2D) {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const [ax, ay] = points[index];
    const [bx, by] = points[(index + 1) % points.length];
    area += ax * by - bx * ay;
  }
  return area / 2;
}

/**
 * Triangulates the end face between the outer profile and the optional inner
 * one, using only the ring points themselves so the cap shares every edge
 * with the walls. Returns index pairs into the outer ring (>= 0) and the inner
 * ring (encoded as -1 - index), each triangle counter-clockwise in (u, v).
 */
export function capTriangles(profiles: BentTubeProfiles): Array<[number, number, number]> {
  const outer = profiles.outer.map(([x, y]) => new THREE.Vector2(x, y));
  const refs: number[] = profiles.outer.map((_point, index) => index);
  const holes: THREE.Vector2[][] = [];
  if (profiles.inner) {
    // Holes are expected clockwise; feeding them that way keeps ShapeUtils
    // from reversing anything, so the indices map back without guessing.
    const reversed = profiles.inner.map((_point, index) => profiles.inner!.length - 1 - index);
    holes.push(reversed.map((index) => new THREE.Vector2(profiles.inner![index][0], profiles.inner![index][1])));
    reversed.forEach((index) => refs.push(-1 - index));
  }
  const all: Profile2D = [...profiles.outer, ...(profiles.inner ? [...profiles.inner].reverse() : [])];
  const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
  return faces.map(([a, b, c]) => {
    const area = signedArea([all[a], all[b], all[c]]);
    return area >= 0 ? [refs[a], refs[b], refs[c]] : [refs[a], refs[c], refs[b]];
  });
}

export type BentTubeMesh = {
  positions: number[];
  indices: number[];
  /** Number of vertices that belong to outer rings; they alone decide the bounds. */
  outerVertexCount: number;
};

/**
 * A flat face's triangles, as indices into its corners, turned the way the face is. ShapeUtils draws in the plane, so
 * the face is laid into the one of the three it lies most square to.
 */
function faceTriangles(face: readonly Vec3[]): Array<[number, number, number]> {
  const normal: Vec3 = [0, 0, 0];
  face.forEach((a, index) => {
    const b = face[(index + 1) % face.length];
    normal[0] += (a[1] - b[1]) * (a[2] + b[2]);
    normal[1] += (a[2] - b[2]) * (a[0] + b[0]);
    normal[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  const size = normal.map(Math.abs);
  const drop = size[0] >= size[1] && size[0] >= size[2] ? 0 : size[1] >= size[2] ? 1 : 2;
  // The two axes left, in the order that keeps a face counter-clockwise in the plane when its normal points up it.
  const [a, b] = normal[drop] > 0 ? [(drop + 1) % 3, (drop + 2) % 3] : [(drop + 2) % 3, (drop + 1) % 3];
  const flat: Profile2D = face.map((point) => [point[a], point[b]]);
  const cut = THREE.ShapeUtils.triangulateShape(flat.map(([x, y]) => new THREE.Vector2(x, y)), []);
  // All of them turn one way, told by their whole area: that of a triangle on corners in one line is only rounding.
  const turned = cut.reduce((sum, [i, j, k]) => sum + signedArea([flat[i], flat[j], flat[k]]), 0) < 0;
  return cut.map(([i, j, k]) => (turned ? [i, k, j] : [i, j, k]));
}

/** The U channel with dovetail ends: the same flat faces as the exact body's, the section swept between them. Null without a dovetail. */
function buildDovetailedChannelMesh(settings: BentTubeSettings): BentTubeMesh | null {
  const tee = channelTee(settings);
  const path = tee ? null : channelDovetailPath(settings);
  if (!tee && !path) return null;
  const positions: number[] = [];
  const indices: number[] = [];
  // The end pieces and the swept part share the corners of the sections they meet in.
  const placed = new Map<string, number>();
  const vertex = (point: Vec3) => {
    const key = point.map((value) => Math.round(value * 1e5) + 0).join(",");
    let index = placed.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      positions.push(point[0], point[1], point[2]);
      placed.set(key, index);
    }
    return index;
  };
  if (tee) {
    teePolygons(tee.shape, arcSteps(90, settings.quality)).forEach((drawn) => {
      const face = [...drawn].reverse();
      const corners = face.map((point) => vertex(tee.place(point)));
      faceTriangles(face).forEach((triangle) => indices.push(...triangle.map((corner) => corners[corner])));
    });
  }
  if (!path) return { positions, indices, outerVertexCount: positions.length / 3 };
  const { start, end, triangles, from } = path;
  const outline = bentTubeOuterProfilePoints(settings);
  if (path.between.length) {
    const walked = bentTubeStations(settings);
    const to = walked[walked.length - 1].distance - path.before;
    const stations = insertBellStations(walked, [from, to].filter((distance) => distance > STATION_EPSILON))
      .filter((station) => station.distance >= from - STATION_EPSILON && station.distance <= to + STATION_EPSILON);
    const rings = stations.map((station) => outline.map(([a, b]) => vertex([
      station.point[0] + station.u[0] * a + station.v[0] * b,
      station.point[1] + station.u[1] * a + station.v[1] * b,
      station.point[2] + station.u[2] * a + station.v[2] * b,
    ])));
    for (let ring = 0; ring + 1 < rings.length; ring += 1) {
      for (let corner = 0; corner < outline.length; corner += 1) {
        const next = (corner + 1) % outline.length;
        const [a, b, c, d] = [rings[ring][corner], rings[ring][next], rings[ring + 1][next], rings[ring + 1][corner]];
        indices.push(a, b, c, a, c, d);
      }
    }
    const [first, last] = [rings[0], rings[rings.length - 1]];
    capTriangles({ outer: outline, inner: null }).forEach(([a, b, c]) => {
      if (!start) indices.push(first[a], first[c], first[b]);
      if (!end) indices.push(last[a], last[b], last[c]);
    });
  }
  [...(start?.faces ?? []), ...(end?.faces ?? [])].forEach((face, index) => {
    const corners = face.map(vertex);
    triangles[index].forEach((triangle) => indices.push(...triangle.map((corner) => corners[corner])));
  });
  return { positions, indices, outerVertexCount: positions.length / 3 };
}

/** The body in its own frame, before it is centred and fitted to a size. */
export function buildBentTubeMesh(settings: BentTubeSettings): BentTubeMesh {
  const bell = bentTubeBellEvaluator(settings);
  if (bell) {
    const stations = insertBellStations(bentTubeStations(settings), bell.extraDistances());
    const unit = profilePoints("round", 1, settings.quality);
    const ringCount = unit.length;
    const hollow = bell.innerRadiusAt(0) !== null;
    const positions: number[] = [];
    const indices: number[] = [];
    const placeScaled = (station: BentTubeStation, radius: number) => {
      for (let i = 0; i < ringCount; i += 1) {
        const a = unit[i][0] * radius;
        const b = unit[i][1] * radius;
        positions.push(
          station.point[0] + station.u[0] * a + station.v[0] * b,
          station.point[1] + station.u[1] * a + station.v[1] * b,
          station.point[2] + station.u[2] * a + station.v[2] * b,
        );
      }
    };
    stations.forEach((station) => placeScaled(station, bell.outerRadiusAt(station.distance)));
    const outerVertexCount = positions.length / 3;
    if (hollow) stations.forEach((station) => placeScaled(station, bell.innerRadiusAt(station.distance)!));

    const outerIndex = (station: number, corner: number) => station * ringCount + (corner % ringCount);
    const innerIndex = (station: number, corner: number) => outerVertexCount + station * ringCount + (corner % ringCount);

    for (let station = 0; station + 1 < stations.length; station += 1) {
      for (let corner = 0; corner < ringCount; corner += 1) {
        const a = outerIndex(station, corner);
        const b = outerIndex(station, corner + 1);
        const c = outerIndex(station + 1, corner + 1);
        const d = outerIndex(station + 1, corner);
        indices.push(a, b, c, a, c, d);
      }
      if (hollow) {
        for (let corner = 0; corner < ringCount; corner += 1) {
          const a = innerIndex(station, corner);
          const b = innerIndex(station, corner + 1);
          const c = innerIndex(station + 1, corner + 1);
          const d = innerIndex(station + 1, corner);
          indices.push(a, c, b, a, d, c);
        }
      }
    }

    const last = stations.length - 1;
    if (hollow) {
      // Annulus caps: CCW in (u, v) faces +tangent (outward at last, inward at 0).
      for (let corner = 0; corner < ringCount; corner += 1) {
        const o0Start = outerIndex(0, corner);
        const o1Start = outerIndex(0, corner + 1);
        const i0Start = innerIndex(0, corner);
        const i1Start = innerIndex(0, corner + 1);
        indices.push(o0Start, i1Start, o1Start, o0Start, i0Start, i1Start);

        const o0End = outerIndex(last, corner);
        const o1End = outerIndex(last, corner + 1);
        const i0End = innerIndex(last, corner);
        const i1End = innerIndex(last, corner + 1);
        indices.push(o0End, o1End, i1End, o0End, i1End, i0End);
      }
    } else {
      const caps = capTriangles({ outer: unit, inner: null });
      caps.forEach(([a, b, c]) => {
        indices.push(outerIndex(0, a), outerIndex(0, c), outerIndex(0, b));
        indices.push(outerIndex(last, a), outerIndex(last, b), outerIndex(last, c));
      });
    }
    return { positions, indices, outerVertexCount };
  }
  const dovetailed = buildDovetailedChannelMesh(settings);
  if (dovetailed) return dovetailed;
  const stations = bentTubeStations(settings);
  const profiles = bentTubeProfiles(settings);
  const outerCount = profiles.outer.length;
  const innerCount = profiles.inner?.length ?? 0;
  const positions: number[] = [];
  const indices: number[] = [];
  const place = (station: BentTubeStation, [a, b]: [number, number]) => {
    positions.push(
      station.point[0] + station.u[0] * a + station.v[0] * b,
      station.point[1] + station.u[1] * a + station.v[1] * b,
      station.point[2] + station.u[2] * a + station.v[2] * b,
    );
  };
  stations.forEach((station) => profiles.outer.forEach((point) => place(station, point)));
  const outerVertexCount = positions.length / 3;
  if (profiles.inner) stations.forEach((station) => profiles.inner!.forEach((point) => place(station, point)));

  const outerIndex = (station: number, corner: number) => station * outerCount + (corner % outerCount);
  const innerIndex = (station: number, corner: number) => outerVertexCount + station * innerCount + (corner % innerCount);

  for (let station = 0; station + 1 < stations.length; station += 1) {
    for (let corner = 0; corner < outerCount; corner += 1) {
      const a = outerIndex(station, corner);
      const b = outerIndex(station, corner + 1);
      const c = outerIndex(station + 1, corner + 1);
      const d = outerIndex(station + 1, corner);
      indices.push(a, b, c, a, c, d);
    }
    for (let corner = 0; corner < innerCount; corner += 1) {
      const a = innerIndex(station, corner);
      const b = innerIndex(station, corner + 1);
      const c = innerIndex(station + 1, corner + 1);
      const d = innerIndex(station + 1, corner);
      // Facing the axis: the opposite winding of the outer wall.
      indices.push(a, c, b, a, d, c);
    }
  }

  const caps = capTriangles(profiles);
  const last = stations.length - 1;
  const resolve = (station: number, ref: number) => (ref >= 0 ? outerIndex(station, ref) : innerIndex(station, -1 - ref));
  caps.forEach(([a, b, c]) => {
    // Counter-clockwise in (u, v) faces along the running direction: that is
    // outwards at the end and inwards at the start.
    indices.push(resolve(0, a), resolve(0, c), resolve(0, b));
    indices.push(resolve(last, a), resolve(last, b), resolve(last, c));
  });
  return { positions, indices, outerVertexCount };
}

export type BentTubeBounds = { min: Vec3; max: Vec3 };

function boundsOf(positions: number[], count: number, transform?: (point: Vec3) => Vec3): BentTubeBounds {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < count; index += 1) {
    const raw: Vec3 = [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
    const point = transform ? transform(raw) : raw;
    for (let axis = 0; axis < 3; axis += 1) {
      if (point[axis] < min[axis]) min[axis] = point[axis];
      if (point[axis] > max[axis]) max[axis] = point[axis];
    }
  }
  return { min, max };
}

/**
 * Size of the body exactly as the parameters describe it. These become the
 * shape's width, depth and height when it is made; a changed parameter keeps a stretch the handles gave it.
 */
export function bentTubeNaturalDimensions(shape: BentTubeShapeFields) {
  return naturalDimensionsFromBounds(bentTubeOuterBounds(bentTubeSettings(shape)));
}

function naturalDimensionsFromBounds({ min, max }: BentTubeBounds) {
  const width = max[0] - min[0];
  const height = max[1] - min[1];
  const depth = max[2] - min[2];
  return { width, depth, height, size: Math.max(width, depth) };
}

function naturalDimensionsOf(mesh: BentTubeMesh) {
  return naturalDimensionsFromBounds(boundsOf(mesh.positions, mesh.outerVertexCount));
}

export type BentTubeGeometryOptions = BentTubeShapeFields & {
  width: number;
  depth: number;
  height: number;
};

/**
 * Local frame of the finished geometry: centred in X and Z, resting on Y = 0
 * and stretched to the shape's box (1:1 as long as the box is the natural size).
 */
function localFrameFromBounds({ min, max }: BentTubeBounds, width: number, depth: number, height: number) {
  // bentTubeLocalPlacement computes the same centre and factor for the exact body.
  const natural: Vec3 = [Math.max(1e-6, max[0] - min[0]), Math.max(1e-6, max[1] - min[1]), Math.max(1e-6, max[2] - min[2])];
  const factor: Vec3 = [
    Math.max(0.01, finite(width, natural[0])) / natural[0],
    Math.max(0.01, finite(height, natural[1])) / natural[1],
    Math.max(0.01, finite(depth, natural[2])) / natural[2],
  ];
  const centre: Vec3 = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  return (point: Vec3): Vec3 => [
    (point[0] - centre[0]) * factor[0],
    (point[1] - centre[1]) * factor[1],
    (point[2] - centre[2]) * factor[2],
  ];
}

function localFrame(mesh: BentTubeMesh, width: number, depth: number, height: number) {
  return localFrameFromBounds(boundsOf(mesh.positions, mesh.outerVertexCount), width, depth, height);
}

export function createBentTubeGeometry(options: BentTubeGeometryOptions) {
  const mesh = buildBentTubeMesh(bentTubeSettings(options));
  const toLocal = localFrame(mesh, options.width, options.depth, options.height);
  const positions = new Float32Array(mesh.positions.length);
  for (let index = 0; index < mesh.positions.length; index += 3) {
    const local = toLocal([mesh.positions[index], mesh.positions[index + 1], mesh.positions[index + 2]]);
    positions[index] = local[0];
    positions[index + 1] = local[1];
    positions[index + 2] = local[2];
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  indexed.setIndex(mesh.indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(35));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Just the walls of one segment, a hair wider than the tube, in the same local
 * frame as the tube's own geometry. The editor draws it over the tube to show
 * which segment the settings are about. Null for a segment that has no length
 * and no bend.
 */
export function createBentTubeSegmentGeometry(options: BentTubeGeometryOptions, segmentIndex: number, margin = 0.4) {
  const settings = bentTubeSettings(options);
  if (!Number.isInteger(segmentIndex) || segmentIndex < 0 || segmentIndex >= settings.segments.length) return null;
  const toLocal = localFrameFromBounds(bentTubeOuterBounds(settings), options.width, options.depth, options.height);
  const before = bentTubeStations({ ...settings, segments: settings.segments.slice(0, segmentIndex) });
  const through = bentTubeStations({ ...settings, segments: settings.segments.slice(0, segmentIndex + 1) });
  // The stations of a shorter chain are the first stations of a longer one.
  const baseStations = through.slice(before.length - 1);
  if (baseStations.length < 2) return null;
  const bell = bentTubeBellEvaluator(settings);
  const stations = bell ? insertBellStations(baseStations, bell.extraDistances()) : baseStations;
  const unit = bell ? profilePoints("round", 1, settings.quality) : null;
  const ring = bell ? null : bentTubeOuterProfilePoints(settings, margin);
  const ringLength = unit ? unit.length : ring!.length;
  const positions: number[] = [];
  stations.forEach((station) => {
    const r = bell ? bell.outerRadiusAt(station.distance) + margin : 1;
    const pts = unit ?? ring!;
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i][0] * r;
      const b = pts[i][1] * r;
      const local = toLocal([
        station.point[0] + station.u[0] * a + station.v[0] * b,
        station.point[1] + station.u[1] * a + station.v[1] * b,
        station.point[2] + station.u[2] * a + station.v[2] * b,
      ]);
      positions.push(local[0], local[1], local[2]);
    }
  });
  const indices: number[] = [];
  for (let station = 0; station + 1 < stations.length; station += 1) {
    for (let corner = 0; corner < ringLength; corner += 1) {
      const a = station * ringLength + corner;
      const b = station * ringLength + ((corner + 1) % ringLength);
      const c = (station + 1) * ringLength + ((corner + 1) % ringLength);
      const d = (station + 1) * ringLength + corner;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The segment a spot on the tube belongs to, given in the same local frame as the tube's own geometry: the one whose
 * piece of the centre line runs nearest to it. What stands out past an end or to the side (a dovetail, a side branch)
 * counts to the piece it stands on.
 */
export function bentTubeSegmentAt(options: BentTubeGeometryOptions, spot: readonly [number, number, number]) {
  const settings = bentTubeSettings(options);
  const { centre, factor } = bentTubeLocalPlacement(options);
  const point: Vec3 = [spot[0] / factor[0] + centre[0], spot[1] / factor[1] + centre[1], spot[2] / factor[2] + centre[2]];
  const stations = bentTubeStations(settings);
  let nearest = Number.POSITIVE_INFINITY;
  let along = 0;
  for (let index = 0; index + 1 < stations.length; index += 1) {
    const run = sub(stations[index + 1].point, stations[index].point);
    const toSpot = sub(point, stations[index].point);
    const squared = dot(run, run);
    const share = squared > 0 ? Math.min(1, Math.max(0, dot(toSpot, run) / squared)) : 0;
    const gap = sub(toSpot, scale(run, share));
    const distance = dot(gap, gap);
    if (distance >= nearest - 1e-9) continue;
    nearest = distance;
    along = stations[index].distance + (stations[index + 1].distance - stations[index].distance) * share;
  }
  let end = 0;
  const last = settings.segments.length - 1;
  for (let index = 0; index < last; index += 1) {
    const { length, bendAngle, bendRadius } = settings.segments[index];
    end += length + (Math.abs(bendAngle) * Math.PI / 180) * bendRadius;
    if (along < end - STATION_EPSILON) return index;
  }
  return last;
}

/**
 * True when two cross-sections that are not neighbours on the path overlap,
 * i.e. the chain of segments runs back into itself. Local folding at a bend is
 * already excluded by the minimum bend radius; this catches the global case.
 * The check uses the outer corner circle of every section, so it errs on the
 * side of reporting.
 */
export function bentTubeSelfIntersects(shape: BentTubeShapeFields) {
  const asked = bentTubeSettings(shape);
  // A dovetail tail stands out past the end: the path is as long as the body.
  if (asked.channelBranch && channelBranchPlan(asked).end) return false;
  const tail = asked.channelDovetail && channelDovetailPlan(asked).endLength > 0;
  const settings = tail ? { ...asked, segments: [...asked.segments, { length: CHANNEL_DOVETAIL_LENGTH, bendAngle: 0, bendRadius: 0, roll: 0 }] } : asked;
  const bell = bentTubeBellEvaluator(settings);
  const baseRadius = bentTubeOuterCircumradius(settings.profile, settings.size, settings.quality, settings.width, settings.wall);
  const maxRadius = bell ? Math.max(baseRadius, bell.maxOuterRadius) : baseRadius;
  const rawStations = bentTubeStations(settings, baseRadius);
  const stations = bell ? insertBellStations(rawStations, bell.extraDistances()) : rawStations;
  const radii = bell ? stations.map((station) => bell.outerRadiusAt(station.distance)) : null;
  // Two sections only overlap when their centres are closer than two radii, so the centres go in
  // cubes of that size and each section is held only against those in its own cube and the 26
  // round it. Every section is checked: only the first 800 were before, which let a long tube
  // cross its own start unreported.
  const size = maxRadius * 2;
  // A cube is a number within the stations' box and one cube round it, not a text: 27 texts per section before
  // (Antigravity, 04.12.2026; the same answer).
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const station of stations) {
    for (let axis = 0; axis < 3; axis += 1) {
      const at = Math.floor(station.point[axis] / size);
      if (at < low[axis]) low[axis] = at;
      if (at > high[axis]) high[axis] = at;
    }
  }
  const spanY = high[1] - low[1] + 3, spanZ = high[2] - low[2] + 3;
  const cubeKey = (x: number, y: number, z: number) => ((x - low[0] + 1) * spanY + (y - low[1] + 1)) * spanZ + (z - low[2] + 1);
  const cubes = new Map<number, number[]>();
  for (let index = 0; index < stations.length; index += 1) {
    const [x, y, z] = stations[index].point.map((value) => Math.floor(value / size));
    const rIndex = radii ? radii[index] : baseRadius;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          for (const other of cubes.get(cubeKey(x + dx, y + dy, z + dz)) ?? []) {
            if (sectionsOverlap(stations[other], stations[index], radii ? radii[other] : baseRadius, rIndex)) return true;
          }
        }
      }
    }
    const key = cubeKey(x, y, z);
    const cube = cubes.get(key);
    if (cube) cube.push(index);
    else cubes.set(key, [index]);
  }
  return false;
}

function sectionsOverlap(a: BentTubeStation, b: BentTubeStation, radiusA: number, radiusB = radiusA) {
  const n1 = a.tangent;
  const n2 = b.tangent;
  const direction = cross(n1, n2);
  const sine = Math.hypot(direction[0], direction[1], direction[2]);
  const between = sub(b.point, a.point);
  if (sine < 1e-9) {
    // Parallel sections only touch when they lie in the same plane.
    if (Math.abs(dot(n1, between)) > 1e-6) return false;
    return Math.hypot(between[0], between[1], between[2]) < radiusA + radiusB - 1e-6;
  }
  const lineDirection = scale(direction, 1 / sine);
  const k = dot(n1, n2);
  const h1 = dot(n1, a.point);
  const h2 = dot(n2, b.point);
  const denominator = 1 - k * k;
  const onLine = add(scale(n1, (h1 - h2 * k) / denominator), scale(n2, (h2 - h1 * k) / denominator));
  const chord = (centre: Vec3, radius: number) => {
    const along = dot(sub(centre, onLine), lineDirection);
    const nearest = add(onLine, scale(lineDirection, along));
    const offset = sub(centre, nearest);
    const gap = Math.hypot(offset[0], offset[1], offset[2]);
    if (gap >= radius) return null;
    const half = Math.sqrt(radius * radius - gap * gap);
    return [along - half, along + half] as const;
  };
  const first = chord(a.point, radiusA);
  const second = chord(b.point, radiusB);
  if (!first || !second) return false;
  return Math.min(first[1], second[1]) - Math.max(first[0], second[0]) > 1e-6;
}

type Placement = Pick<WorkplaneShape, "x" | "z" | "elevation" | "width" | "depth" | "height" | "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorY" | "mirrorZ" | "parametricSource">;

/**
 * Offset from the shape's stored position to the start of the tube, in world
 * units, and the height of the body that position is the centre of. For a
 * plain shape the position is the centre of its box. A rotated shape is stored
 * baked, and then the position is the centre of the rotated body's bounds -
 * that case is measured the same way here.
 */
function startOffset(shape: Placement & BentTubeShapeFields, fitted: { width: number; depth: number; height: number }, meshFor: (fields: BentTubeShapeFields) => BentTubeMesh = (fields) => buildBentTubeMesh(bentTubeSettings(fields))) {
  const mesh = meshFor(shape);
  const toLocal = localFrame(mesh, fitted.width, fitted.depth, fitted.height);
  const source = shape.parametricSource;
  const baked = Boolean(source);
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad((baked ? source!.rotationX : shape.rotationX) ?? 0),
    THREE.MathUtils.degToRad((baked ? source!.rotation : shape.rotation) ?? 0),
    THREE.MathUtils.degToRad((baked ? source!.rotationZ : shape.rotationZ) ?? 0),
    "XYZ",
  ));
  const mirror: Vec3 = baked ? [1, 1, 1] : [shape.mirrorX ? -1 : 1, shape.mirrorY ? -1 : 1, shape.mirrorZ ? -1 : 1];
  const halfHeight = fitted.height / 2;
  const toObject = (point: Vec3): Vec3 => {
    const local = toLocal(point);
    const vector = new THREE.Vector3(local[0] * mirror[0], (local[1] - halfHeight) * mirror[1], local[2] * mirror[2]).applyQuaternion(rotation);
    return [vector.x, vector.y, vector.z];
  };
  const start = toObject([0, 0, 0]);
  // Height is how tall the body is that the position is the centre of: the shape's own box, or the rotated body's bounds.
  if (!baked) return { offset: start, height: fitted.height };
  const { min, max } = boundsOf(mesh.positions, mesh.outerVertexCount, toObject);
  return { offset: sub(start, [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]), height: max[1] - min[1] };
}

/** The middle of the side branch's opening and the way out of it, in the frame of the path; null without a branch. */
export function bentTubeBranchOpening(settings: BentTubeSettings): { point: Vec3; way: Vec3 } | null {
  const tee = channelTee(settings);
  if (!tee) return null;
  const { branchLength } = channelBranchPlan(settings);
  const at = (out: number) => tee.place([tee.length / 2, -out, settings.size / 2]);
  return { point: at(branchLength), way: sub(at(branchLength + 1), at(branchLength)) };
}

/** The least a segment's straight length can be: a bell end, a dovetail end and a side branch each keep their straight run. */
export function bentTubeSegmentLeastLength(shape: BentTubeShapeFields, index: number) {
  const settings = bentTubeSettings(shape);
  const { segments } = settings;
  // Bell ends and dovetail ends never come together (a round tube, a U channel).
  const dovetail = channelDovetailPlan(settings);
  const branch = channelBranchPlan(settings);
  return Math.max(
    bentTubeSegmentMinLength(segments, bentTubeBellPlanFromSettings(settings), index),
    bentTubeSegmentMinLength(segments, { active: dovetail.mode !== "none", effectiveBellEnd: dovetail.mode, limits: dovetail }, index),
    // The three ends of a T piece need the channel's whole length, whichever piece of it is shortened.
    branch.end ? Math.ceil((branch.minLength - branch.length + segments[index].length) * 100 - 1e-9) / 100 : 0,
  );
}

/** Whether a bent tube was pulled from its own size, by its handles or by typing a size: its ends are stretched with it. */
export function bentTubeStretched(shape: { width: number; depth: number; height: number } & BentTubeShapeFields) {
  const natural = bentTubeNaturalDimensions(shape);
  const off = (now: number, own: number) => Math.abs(now - own) > Math.max(0.02, own * 1e-4);
  return off(shape.width, natural.width) || off(shape.depth, natural.depth) || off(shape.height, natural.height);
}

/**
 * The patch for a changed bent-tube parameter: the normalised fields, the new
 * natural size, and a position that keeps the start of the tube where it was,
 * whether or not the shape has been moved or rotated.
 *
 * A change to the segments (length, bend angle, bend radius, roll, adding or
 * removing one) keeps the start in all three directions, so only the far end
 * moves (#1422). Without that, a tube tilted off the plate had its start
 * carried up or down, because the body was kept standing on the same floor.
 * It may then reach below the plate; lifting it would move the start again.
 * A dovetail tail put on or taken off changes the far end likewise, so it keeps
 * the start in the same way.
 * Any other change (size, wall, profile, quality) leaves the height to the
 * caller, which keeps the body standing on the same floor as before.
 */
export function bentTubeParameterPatch(
  shape: Placement & BentTubeShapeFields,
  changes: BentTubeShapeFields,
  /** When the caller sets the new size itself (a lid taking its channel's stretch), the start is held at that size. */
  targetSize?: { width: number; depth: number; height: number },
): Partial<WorkplaneShape> {
  const current = normalizedBentTubeFields(shape);
  const nextFields = normalizedBentTubeFields({ ...current, ...changes });
  // Turning bellEnd off omits bell fields from normalizedBentTubeFields; emit explicit undefined so callers clear them
  // on the shape and startOffset measures the non-bell body.
  const clearedBell: Partial<BentTubeShapeFields> = current.bellEnd !== undefined && nextFields.bellEnd === undefined
    ? { bellEnd: undefined, bellDepth: undefined, bellClearance: undefined }
    : {};
  if (current.channelBranch !== undefined && nextFields.channelBranch === undefined) {
    Object.assign(clearedBell, { channelBranch: undefined, channelBranchLength: undefined });
  }
  if (current.channelDovetailGap !== undefined && nextFields.channelDovetailGap === undefined) {
    Object.assign(clearedBell, { channelDovetailGap: undefined });
  }
  if (current.channelDovetail !== undefined && nextFields.channelDovetail === undefined) {
    Object.assign(clearedBell, { channelDovetail: undefined });
  }
  // Each tube built once: its size and where it starts were worked out from two builds of the same settings each.
  const built = new Map<string, BentTubeMesh>();
  const meshFor = (fields: BentTubeShapeFields) => {
    const settings = bentTubeSettings(fields);
    const key = JSON.stringify(settings);
    let mesh = built.get(key);
    if (!mesh) {
      mesh = buildBentTubeMesh(settings);
      built.set(key, mesh);
    }
    return mesh;
  };
  const stretched = targetSize ?? (() => {
    const nextLid = "bentTubeLid" in changes ? changes.bentTubeLid : shape.bentTubeLid;
    const naturalNow = naturalDimensionsOf(meshFor(shape.bentTubeLid ? { ...current, bentTubeLid: shape.bentTubeLid } : current));
    const natural = naturalDimensionsOf(meshFor(nextLid ? { ...nextFields, bentTubeLid: nextLid } : nextFields));
    // A tube pulled larger or smaller by its handles keeps that stretch: the new size is the new natural size by the
    // factor it had before, so changing the inner profile or the wall does not put it back to its natural size (#737).
    const stretch = (now: number, natural0: number) => (now > 0 && natural0 > 0 && Number.isFinite(now / natural0) ? now / natural0 : 1);
    return {
      width: natural.width * stretch(shape.width, naturalNow.width),
      depth: natural.depth * stretch(shape.depth, naturalNow.depth),
      height: natural.height * stretch(shape.height, naturalNow.height),
    };
  })();
  const changedLid = "bentTubeLid" in changes ? { bentTubeLid: changes.bentTubeLid } : {};
  const beforeStart = startOffset(shape, { width: shape.width, depth: shape.depth, height: shape.height }, meshFor);
  const afterStart = startOffset({ ...shape, ...clearedBell, ...nextFields, ...changedLid }, stretched, meshFor);
  const before = beforeStart.offset;
  const after = afterStart.offset;
  // The start's height: the body's floor, half its height up to its centre, and the start's offset from that centre.
  const elevation = changes.bentTubeSegments !== undefined || "channelDovetail" in changes || "channelBranch" in changes || "channelBranchLength" in changes
    ? { elevation: (shape.elevation ?? 0) + beforeStart.height / 2 + before[1] - after[1] - afterStart.height / 2 }
    : {};
  return {
    ...clearedBell,
    ...nextFields,
    ...changedLid,
    width: stretched.width,
    depth: stretched.depth,
    height: stretched.height,
    size: Math.max(stretched.width, stretched.depth),
    x: shape.x + before[0] - after[0],
    z: shape.z + before[2] - after[2],
    ...elevation,
  };
}

/**
 * The patch for a new width, height or wall from the panel. A T piece stays one: where its three ends need more room
 * than the channel is long, the last segment grows by what is missing.
 */
export function bentTubeSectionPatch(
  shape: Placement & BentTubeShapeFields,
  changes: Pick<BentTubeShapeFields, "bentTubeSize" | "bentTubeProfileWidth" | "bentTubeWall">,
): Partial<WorkplaneShape> {
  if (channelBranchPlan(bentTubeSettings(shape)).end === null) return bentTubeParameterPatch(shape, changes);
  const next = normalizedBentTubeFields({ ...normalizedBentTubeFields(shape), ...changes });
  const { length, minLength } = channelBranchPlan(bentTubeSettings(next));
  if (length >= minLength) return bentTubeParameterPatch(shape, changes);
  const segments = next.bentTubeSegments;
  const last = segments[segments.length - 1];
  const grown = Math.ceil((last.length + minLength - length) * 100 - 1e-9) / 100;
  // As any new width, height or wall it leaves the floor where it is; a new path alone would keep the start's height.
  const { elevation: _startHeight, ...patch } = bentTubeParameterPatch(shape, { ...changes, bentTubeSegments: [...segments.slice(0, -1), { ...last, length: grown }] });
  return patch;
}
