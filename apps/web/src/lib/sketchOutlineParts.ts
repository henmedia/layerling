import * as THREE from "three";
import { quaternionForShape } from "@/lib/geometryRotation";
import { cadSketchRegions, silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { isConstructionSegment } from "@/lib/sketchConstruction";
import { sketchBodyAnchor, type SketchAnchor } from "@/lib/sketchPlacement";
import { sketchBodyStretch, stretchedSketchPoint, stretchedSketchProfile } from "@/lib/sketchResize";
import { mirrorSign } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/**
 * A sketch taken apart by its outlines (#669): one sketch for every outer outline, with the holes
 * that lie in it, largest first. Outlines that only overlap become parts of their own, which the
 * extrusion would have joined. Every part keeps the construction lines, so each can still be lined
 * up when its sketch is edited; the template pictures go with the first part only. A sketch built
 * as a line, with a key ring hole or set in by the face tool is one piece and gives no parts, nor
 * does a sketch with a single outline.
 */
export function sketchOutlineParts(profile: SketchProfile): SketchProfile[] {
  if (profile.stroke || profile.keyring || profile.inset) return [];
  let regions;
  try {
    regions = cadSketchRegions(profile.silhouette ? silhouetteSketchProfile(profile) : profile);
  } catch {
    return [];
  }
  if (regions.length < 2) return [];
  const construction = profile.segments.filter(isConstructionSegment);
  return regions.map((region, index) => {
    const own = new Set([region.outer, ...region.holes].flatMap((path) => path.steps.map((step) => step.segment.id)));
    const segments = [...profile.segments.filter((segment) => own.has(segment.id)), ...construction];
    const used = new Set(segments.flatMap((segment) => [segment.startId, segment.endId]));
    const part: SketchProfile = {
      ...profile,
      points: profile.points.filter((point) => used.has(point.id)),
      segments,
    };
    if (index > 0 || !profile.images?.length) delete part.images;
    return part;
  });
}

/**
 * The outlines and sketch-space anchor for taking an extruded sketch body apart (#669, Discussion #2521).
 * If the body was resized since its exact body was built, the sketch and its anchor are stretched by the
 * same stretch before splitting so every part comes out at the body's current size and place.
 */
export function sketchPartsForBody(shape: WorkplaneShape): { profiles: SketchProfile[]; anchor: SketchAnchor } | null {
  if (!shape.sketchProfile) return null;
  const stretch = sketchBodyStretch(shape);
  const source = stretch ? stretchedSketchProfile(shape.sketchProfile, stretch.x, stretch.z) : shape.sketchProfile;
  const profiles = sketchOutlineParts(source);
  if (profiles.length < 2) return null;
  const anchor = stretch && shape.cadBrepFrame
    ? stretchedSketchPoint(shape.sketchProfile, { x: shape.cadBrepFrame.x, z: shape.cadBrepFrame.z }, stretch.x, stretch.z)
    : sketchBodyAnchor(shape);
  return { profiles, anchor };
}

/** Where a sketch body's sketch X and Z axes point in the world, mirrors included. */
export function sketchPartAxes(shape: WorkplaneShape) {
  const quaternion = quaternionForShape(shape);
  const xAxis = new THREE.Vector3(mirrorSign(shape.mirrorX), 0, 0).applyQuaternion(quaternion);
  const zAxis = new THREE.Vector3(0, 0, mirrorSign(shape.mirrorZ)).applyQuaternion(quaternion);
  return { x: [xAxis.x, xAxis.y, xAxis.z] as const, z: [zAxis.x, zAxis.y, zAxis.z] as const };
}

/**
 * Whether an extruded sketch body has several outlines that Ungroup / Separate Parts can take apart,
 * disregarding whether the body is locked (so locked bodies still know why the action is refused).
 */
export function hasSeparableSketchOutlines(shape: WorkplaneShape) {
  if (!shape.sketchProfile || (shape.sketchOperation ?? (shape.sketchRevolve ? "revolve" : "extrude")) !== "extrude") return false;
  if (shape.groupedShapes?.length || shape.edgeTreatments?.length) return false;
  return sketchOutlineParts(shape.sketchProfile).length > 1;
}

/**
 * Whether an extruded sketch body comes apart by its sketch rather than by its triangles: its
 * outlines are rebuilt one by one, so every part stays an exact body with its own sketch. A body
 * with rounded or chamfered edges would lose those in the rebuild and is taken apart as a mesh.
 */
export function separatesBySketch(shape: WorkplaneShape) {
  if (shape.locked) return false;
  return hasSeparableSketchOutlines(shape);
}
