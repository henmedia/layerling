import * as THREE from "three";
import {
  bentTubeProfileRadii,
  bentTubeWallLimits,
  capTriangles,
  normalizeBentTubeInnerProfile,
  normalizeBentTubeProfile,
  normalizeBentTubeQuality,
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
    profile: normalizeBentTubeProfile(shape.bentTubeProfile),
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
  return Math.max(0.2, Math.min(width / aspect.width, depth / aspect.depth));
}

function profileQuality(sides: number): number {
  return normalizeBentTubeQuality(Math.min(96, Math.max(12, Math.round(sides))));
}

/** Wall limits reused directly from the Bent Tube. */
export function tubeProfileWallLimits(profile: BentTubeProfile, innerProfile: BentTubeInnerProfile, size: number, sides = 64) {
  return bentTubeWallLimits(profile, innerProfile, size, profileQuality(sides));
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
  const limits = bentTubeWallLimits(profile, innerProfile, size, quality);
  const clampedWall = Math.min(limits.max, Math.max(limits.min, wall));
  const radii = bentTubeProfileRadii({
    profile,
    innerProfile,
    size,
    wall: clampedWall,
    quality,
    segments: [],
  });
  return { outer: radii.outer, inner: radii.inner, wall: clampedWall };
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
  const limits = bentTubeWallLimits(profile, innerProfile, size, quality);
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

/** X/Z scale factors mapping the regular profile onto (width, depth); (1, 1) when regular. */
export function tubeProfileScale(profile: BentTubeProfile, width: number, depth: number): { size: number; scaleX: number; scaleZ: number } {
  const size = tubeProfileSize(profile, width, depth);
  const natural = tubeProfileFootprint(profile, size);
  return {
    size,
    scaleX: natural.width > 1e-6 ? width / natural.width : 1,
    scaleZ: natural.depth > 1e-6 ? depth / natural.depth : 1,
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
  const count = Math.max(12, Math.round(sides));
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
  for (const [x, z] of outer) positions.push(x, height, z);
  const innerBase = outerCount * 2;
  if (inner) {
    for (const [x, z] of inner) positions.push(x, 0, z);
    for (const [x, z] of inner) positions.push(x, height, z);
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
  return toCreasedNormals(geometry, Math.PI / 6);
}
