import * as THREE from "three";
import { MIN_TUBE_WALL } from "@/lib/tubeDiameters";
import {
  bentTubeProfileRadii,
  capTriangles,
  MIN_BENT_TUBE_QUALITY,
  MIN_BENT_TUBE_WALL,
  normalizeBentTubeInnerProfile,
  normalizeBentTubeProfile,
  profilePoints,
} from "@/lib/bentTubeGeometry";
import { toCreasedNormals } from "@/lib/creasedNormals";
import type { BentTubeInnerProfile, BentTubeProfile } from "@/types/layerling";

export type TubeProfileFields = {
  bentTubeProfile?: BentTubeProfile;
  bentTubeInnerProfile?: BentTubeInnerProfile;
};

/** Normalized outer and inner profiles for a straight tube; defaults to round/round. */
export function tubeProfilesOf(shape: TubeProfileFields): { profile: BentTubeProfile; innerProfile: BentTubeInnerProfile } {
  return {
    // The flat rectangle belongs to the bent tube; a straight tube stretched by its width and depth is a square one.
    profile: shape.bentTubeProfile === "rectangle" || shape.bentTubeProfile === "uChannel" ? "square" : normalizeBentTubeProfile(shape.bentTubeProfile),
    innerProfile: normalizeBentTubeInnerProfile(shape.bentTubeInnerProfile),
  };
}

/** Whether a straight tube uses a non-default profile (anything other than round outer + round inner). */
export function tubeUsesProfiledGeometry(shape: TubeProfileFields): boolean {
  const { profile, innerProfile } = tubeProfilesOf(shape);
  return profile !== "round" || innerProfile !== "round";
}

/** Whether at least one of the tube's profiles is round (so the side count applies). */
export function tubeProfileHasRoundCurve(profile: BentTubeProfile, innerProfile: BentTubeInnerProfile): boolean {
  return profile === "round" || innerProfile === "round";
}

function polygonSides(profile: BentTubeProfile): number {
  if (profile === "square") return 4;
  if (profile === "hexagon") return 6;
  if (profile === "octagon") return 8;
  return 0;
}

/**
 * Footprint aspect ratio (width / across-flats, depth / across-flats) of a profile
 * laid out with `profilePoints`: square and octagon touch all four sides of a square,
 * while a hexagon has flats on front/back (depth) and corners on left/right (width).
 */
export function tubeProfileAspect(profile: BentTubeProfile): { width: number; depth: number } {
  if (profile === "hexagon") return { width: 1 / Math.cos(Math.PI / 6), depth: 1 };
  return { width: 1, depth: 1 };
}

/** Natural bounding box (width, depth) for a regular tube of across-flats / diameter `size`. */
export function tubeProfileFootprint(profile: BentTubeProfile, size: number): { width: number; depth: number } {
  const aspect = tubeProfileAspect(profile);
  return { width: size * aspect.width, depth: size * aspect.depth };
}

/** Whether (width, depth) matches the profile's regular aspect ratio (not stretched into an oval/rectangle). */
export function tubeProfileIsRegular(profile: BentTubeProfile, width: number, depth: number): boolean {
  const aspect = tubeProfileAspect(profile);
  return Math.abs(width / aspect.width - depth / aspect.depth) < 0.01;
}

/** Effective across-flats (or outer diameter for round) from the tube's bounding box. */
export function tubeProfileSize(profile: BentTubeProfile, width: number, depth: number): number {
  const aspect = tubeProfileAspect(profile);
  const safeW = Number.isFinite(width) ? width : 0.2 * aspect.width;
  const safeD = Number.isFinite(depth) ? depth : 0.2 * aspect.depth;
  return Math.max(0.2, Math.min(safeW / aspect.width, safeD / aspect.depth));
}

/**
 * The number of corners a round profile is drawn with: the tube's own side
 * count (never fewer than 12), as createProfiledTubeGeometry and the exact
 * profile draw it. The Bent Tube rounds its quality to a multiple of 4 up to
 * 96; a straight tube is drawn with its exact count, so the walls are measured
 * on that count too - a 14-sided outline measured as 16 let an inner
 * polygon's corners poke through its flats (report round 34, 2.1).
 */
function profileQuality(sides: number): number {
  return Number.isFinite(sides) ? Math.max(MIN_BENT_TUBE_QUALITY, Math.round(sides)) : 64;
}

/** Bent Tube's least opening radius (not exported there). */
const MIN_TUBE_INNER_RADIUS = 0.1;

/**
 * Wall limits as the Bent Tube's (bentTubeWallLimits), but on the tube's own
 * corner count: the round outline's flats lie at cos(pi / count) of its radius.
 */
export function tubeProfileWallLimits(profile: BentTubeProfile, innerProfile: BentTubeInnerProfile, size: number, sides = 64) {
  const count = profileQuality(sides);
  const half = (Number.isFinite(size) ? Math.max(0.2, size) : 0.2) / 2;
  const available = profile === "round" && innerProfile !== "round" ? half * Math.cos(Math.PI / count) : half;
  // The plain round tube goes thinner than the profiled ones (Discussion #3142).
  const min = profile === "round" && innerProfile === "round" ? MIN_TUBE_WALL : MIN_BENT_TUBE_WALL;
  return { min, max: Math.max(min, available - MIN_TUBE_INNER_RADIUS) };
}

/** Outer and inner circumradii reused directly from the Bent Tube. */
export function tubeProfileRadii(
  profile: BentTubeProfile,
  innerProfile: BentTubeInnerProfile,
  size: number,
  wall: number,
  sides = 64,
): { outer: number; inner: number | null; wall: number } {
  const quality = profileQuality(sides);
  const safeSize = Number.isFinite(size) ? Math.max(0.2, size) : 0.2;
  const limits = tubeProfileWallLimits(profile, innerProfile, safeSize, quality);
  const clampedWall = Math.min(limits.max, Math.max(limits.min, Number.isFinite(wall) ? wall : limits.min));
  const radii = bentTubeProfileRadii({
    profile,
    innerProfile,
    size: safeSize,
    width: safeSize,
    wall: clampedWall,
    quality,
    segments: [],
    lidPlay: null,
  });
  return { outer: radii.outer, inner: innerInsideOuter(profile, innerProfile, safeSize, quality, radii.outer, radii.inner), wall: clampedWall };
}

/**
 * The Bent Tube keeps an opening of at least 0.1 mm radius; on a tube only about 0.2 mm across that
 * opening reached the outer wall or through it (a square hole's corners out of a 12-sided round, report
 * round 37, 19), a self-cutting body. There the opening is halved to what fits; wider tubes are unchanged.
 */
function innerInsideOuter(profile: BentTubeProfile, innerProfile: BentTubeInnerProfile, size: number, quality: number, outer: number, inner: number | null) {
  if (inner === null) return null;
  // The same profile inside is a smaller copy: it fits while its corners stay inside the outer ones.
  // Another profile fits while its corners stay inside the outer profile's flats.
  const room = innerProfile === profile ? outer : profile === "round" ? (size / 2) * Math.cos(Math.PI / quality) : size / 2;
  return inner < room - 1e-6 ? inner : room / 2;
}

/** Inner diameter (when inner is round) or inner across-flats (when polygonal), or null when solid. */
export function tubeProfileInnerSize(
  profile: BentTubeProfile,
  innerProfile: BentTubeInnerProfile,
  size: number,
  wall: number,
  sides = 64,
): number | null {
  if (innerProfile === "none") return null;
  const radii = tubeProfileRadii(profile, innerProfile, size, wall, sides);
  if (radii.inner === null) return null;
  const n = polygonSides(innerProfile);
  return n === 0 ? 2 * radii.inner : 2 * radii.inner * Math.cos(Math.PI / n);
}

/** Wall thickness corresponding to a requested inner diameter / across-flats, clamped to valid limits. */
export function tubeProfileWallForInnerSize(
  profile: BentTubeProfile,
  innerProfile: BentTubeInnerProfile,
  size: number,
  innerSize: number,
  sides = 64,
): number {
  const quality = profileQuality(sides);
  const limits = tubeProfileWallLimits(profile, innerProfile, size, quality);
  let wall: number;
  if (innerProfile === profile) {
    wall = (size - innerSize) / 2;
  } else {
    const outerInradius = profile === "round" ? (size / 2) * Math.cos(Math.PI / quality) : size / 2;
    const n = polygonSides(innerProfile as BentTubeProfile);
    const innerCircumradius = n === 0 ? innerSize / 2 : (innerSize / 2) / Math.cos(Math.PI / n);
    wall = outerInradius - innerCircumradius;
  }
  return Math.min(limits.max, Math.max(limits.min, wall));
}

/**
 * The outer size that leaves this inner size inside this wall: tubeProfileInnerSize turned round. `sidesAt` gives the
 * corner count of a round outline at a size, since a wider one may be drawn with more.
 */
export function tubeProfileSizeForInnerSize(
  profile: BentTubeProfile,
  innerProfile: BentTubeInnerProfile,
  innerSize: number,
  wall: number,
  sidesAt: (size: number) => number,
): number {
  if (innerProfile === profile) return innerSize + 2 * wall;
  const n = polygonSides(innerProfile as BentTubeProfile);
  const innerCircumradius = n === 0 ? innerSize / 2 : (innerSize / 2) / Math.cos(Math.PI / n);
  const acrossFlats = 2 * (innerCircumradius + wall);
  if (profile !== "round") return acrossFlats;
  let size = acrossFlats;
  for (let round = 0; round < 3; round += 1) size = acrossFlats / Math.cos(Math.PI / profileQuality(sidesAt(size)));
  return size;
}

/** X/Z scale factors mapping the regular profile onto (width, depth); (1, 1) when regular. */
export function tubeProfileScale(profile: BentTubeProfile, width: number, depth: number): { size: number; scaleX: number; scaleZ: number } {
  const size = tubeProfileSize(profile, width, depth);
  const natural = tubeProfileFootprint(profile, size);
  const safeW = Number.isFinite(width) && width > 0 ? width : natural.width;
  const safeD = Number.isFinite(depth) && depth > 0 ? depth : natural.depth;
  return {
    size,
    scaleX: natural.width > 1e-6 ? safeW / natural.width : 1,
    scaleZ: natural.depth > 1e-6 ? safeD / natural.depth : 1,
  };
}

/**
 * Watertight indexed mesh for a straight tube with arbitrary outer and inner profiles,
 * reusing Bent Tube's `profilePoints` and `capTriangles`. Stands on y = 0..height.
 */
export function createProfiledTubeGeometry(
  width: number,
  height: number,
  depth: number,
  wall: number,
  sides: number,
  profile: BentTubeProfile,
  innerProfile: BentTubeInnerProfile,
): THREE.BufferGeometry {
  const count = profileQuality(sides);
  const safeHeight = Math.max(0.01, Number.isFinite(height) ? height : 0.01);
  const { size, scaleX, scaleZ } = tubeProfileScale(profile, width, depth);
  const radii = tubeProfileRadii(profile, innerProfile, size, wall, count);
  const outer: Array<[number, number]> = profilePoints(profile, radii.outer, count).map(([x, z]) => [x * scaleX, z * scaleZ]);
  const inner: Array<[number, number]> | null = innerProfile !== "none" && radii.inner !== null
    ? profilePoints(innerProfile, radii.inner, count).map(([x, z]) => [x * scaleX, z * scaleZ])
    : null;

  const outerCount = outer.length;
  const innerCount = inner?.length ?? 0;
  const positions: number[] = [];
  const indices: number[] = [];

  // Ring layout: outer bottom (0..outerCount-1), outer top (outerCount..2*outerCount-1),
  // then inner bottom & inner top if hollow.
  for (const [x, z] of outer) positions.push(x, 0, z);
  for (const [x, z] of outer) positions.push(x, safeHeight, z);
  const innerBase = outerCount * 2;
  if (inner) {
    for (const [x, z] of inner) positions.push(x, 0, z);
    for (const [x, z] of inner) positions.push(x, safeHeight, z);
  }

  for (let i = 0; i < outerCount; i += 1) {
    const next = (i + 1) % outerCount;
    const ob0 = i;
    const ob1 = next;
    const ot0 = outerCount + i;
    const ot1 = outerCount + next;
    indices.push(ob0, ot0, ot1, ob0, ot1, ob1);
  }
  if (inner) {
    for (let i = 0; i < innerCount; i += 1) {
      const next = (i + 1) % innerCount;
      const ib0 = innerBase + i;
      const ib1 = innerBase + next;
      const it0 = innerBase + innerCount + i;
      const it1 = innerBase + innerCount + next;
      indices.push(ib1, it1, it0, ib1, it0, ib0);
    }
  }

  const caps = capTriangles({ outer, inner });
  const resolveBottom = (ref: number) => (ref >= 0 ? ref : innerBase + (-1 - ref));
  const resolveTop = (ref: number) => (ref >= 0 ? outerCount + ref : innerBase + innerCount + (-1 - ref));
  for (const [a, b, c] of caps) {
    // Bottom cap faces -Y, top cap faces +Y.
    indices.push(resolveBottom(a), resolveBottom(b), resolveBottom(c));
    indices.push(resolveTop(a), resolveTop(c), resolveTop(b));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const creased = toCreasedNormals(geometry, Math.PI / 6);
  geometry.dispose();
  return creased;
}
