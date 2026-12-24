import * as THREE from "three";
import { cadBrepTransformForShape, cadTransformFromMatrix, cadTransformToMatrix } from "@/lib/cadBakeMetadata";
import { quaternionForShape } from "@/lib/geometryRotation";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import {
  placementPatchForNewShape,
  placementWorkplanePoint,
  type PlacementWorkplane,
} from "@/lib/placementWorkplane";
import { sketchBodyStretch } from "@/lib/sketchResize";
import { solidSketchProfile } from "@/lib/sketchConstruction";
import { cubicPoint } from "@/lib/sketchPaths";
import { canonicalizeShape, cleanRotationDegrees } from "@/lib/workplaneShapes";
import type { SketchPose, WorkplaneShape } from "@/types/layerling";

export function placeSketchShape(
  shape: WorkplaneShape,
  workplane: PlacementWorkplane,
  existing?: WorkplaneShape | null,
) {
  if (existing) return placedLikeExisting(shape, existing);

  const basePoint = placementWorkplanePoint(workplane, shape.x, shape.z);
  return canonicalizeShape({
    ...shape,
    ...placementPatchForNewShape(shape, workplane, basePoint),
  });
}

/**
 * Where a body rebuilt at another height stands so that its base stays where the old one's was. A body turns about its
 * middle, so on a tilted one (a sketch on a side wall) the same x, z and elevation would slide the base along the body's
 * own up axis by half the change (Antigravity round 27): the middle is moved along that axis instead, as the height
 * slider does (heightPatchKeepingBase). An upright body, one only turned about the vertical, and a revolve, whose edit
 * puts its axis back itself, keep x, z and elevation as they are.
 */
export function placeKeepingSketchBase(existing: WorkplaneShape, height: number): { x: number; z: number; elevation: number } {
  if (existing.sketchRevolve || existing.sketchOperation === "revolve") return { x: existing.x, z: existing.z, elevation: existing.elevation ?? 0 };
  return placeKeepingBase(existing, height);
}

/**
 * placeKeepingSketchBase for any body, a revolve included: the middle of its base - the foot its sketch's workplane lies
 * on, for an extrusion, a sweep and a revolve alike - stays where it was at the new height.
 */
export function placeKeepingBase(existing: WorkplaneShape, height: number): { x: number; z: number; elevation: number } {
  const kept = { x: existing.x, z: existing.z, elevation: existing.elevation ?? 0 };
  if (!Number.isFinite(height) || Math.abs(height - existing.height) < 1e-9) return kept;
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(existing));
  if (Math.abs(up.y - 1) < 1e-9) return kept;
  const patch = heightPatchKeepingBase(existing, { height });
  return typeof patch.x === "number" && typeof patch.z === "number" && typeof patch.elevation === "number"
    ? { x: patch.x, z: patch.z, elevation: patch.elevation }
    : kept;
}

/** A rebuilt sketch body put where the body it replaces stands, turned and mirrored as that one, its base kept. */
export function placedLikeExisting(shape: WorkplaneShape, existing: WorkplaneShape) {
  const revolve = shape.sketchRevolve || shape.sketchOperation === "revolve";
  return canonicalizeShape({
    ...shape,
    ...(revolve ? { x: existing.x, z: existing.z, elevation: existing.elevation ?? 0 } : placeKeepingSketchBase(existing, shape.height)),
    rotation: existing.rotation,
    rotationX: existing.rotationX ?? 0,
    rotationZ: existing.rotationZ ?? 0,
    mirrorX: existing.mirrorX,
    mirrorY: existing.mirrorY,
    mirrorZ: existing.mirrorZ,
    locked: existing.locked,
    hidden: existing.hidden,
    sketchPose: undefined,
  });
}

export const placeSketchExtrusion = placeSketchShape;

/** A point in a sketch's own coordinates. */
export type SketchAnchor = { x: number; z: number };

/**
 * Where the middle of an extruded sketch body sits in its sketch's own coordinates. The body stands at
 * its x and z with that point under its middle, so the sketch is drawn over the body by putting this
 * point there (#291). The exact body remembers it: its frame is the middle of the outline as it was
 * built, curves included. Without it - or while the body is stretched - the middle of the points
 * stands in, which is the same for an outline of straight lines.
 */
export function sketchBodyAnchor(shape: WorkplaneShape): SketchAnchor {
  if (shape.sketchPose) return { ...shape.sketchPose.anchor };
  const frame = shape.cadBrepFrame;
  if (shape.cadBrep && frame && !sketchBodyStretch(shape)) return { x: frame.x, z: frame.z };
  if (!shape.sketchProfile?.points.length) return { x: 0, z: 0 };
  // The outline the body was built from: without construction lines (#229) and with its curves, 16 steps a curve, as the
  // body's own middle is (Antigravity, round 34). A construction line off to one side or a bulging curve put the sketch
  // beside the body. A loop, not Math.min(...list): an imported outline can have more points than a call takes (round 31).
  const profile = solidSketchProfile(shape.sketchProfile);
  const points = profile.points.length ? profile.points : shape.sketchProfile.points;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const take = (point: { x: number; z: number }) => {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.z < minZ) minZ = point.z;
    if (point.z > maxZ) maxZ = point.z;
  };
  points.forEach(take);
  if (profile.points.length) {
    const byId = new Map(profile.points.map((point) => [point.id, point]));
    profile.segments.forEach((segment) => {
      const start = byId.get(segment.startId);
      const end = byId.get(segment.endId);
      if (!start || !end || (segment.kind ?? "line") === "line" || !start.handleOut || !end.handleIn) return;
      for (let index = 1; index < 16; index += 1) take(cubicPoint(start, start.handleOut, end.handleIn, end, index / 16));
    });
  }
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
}

/**
 * An edited sketch body, put where its outline is: the rebuilt body is centred on its new outline, so
 * it moves by as much as that middle moved in the sketch - turned into the body's own directions
 * (`xAxis`, `zAxis`: where its sketch axes point in the world). What the edit left alone stays where it
 * was; before, the body kept its middle and a corner pulled out moved everything else (#291).
 */
export function movedWithEditedOutline(
  placed: WorkplaneShape,
  _existing: WorkplaneShape,
  before: SketchAnchor,
  after: SketchAnchor,
  axes: { x: readonly [number, number, number]; z: readonly [number, number, number] },
) {
  const dx = after.x - before.x;
  const dz = after.z - before.z;
  if (Math.abs(dx) < 1e-9 && Math.abs(dz) < 1e-9) return placed;
  // From where `placed` stands, not `existing`: placedLikeExisting put it there with the base kept when the height
  // changed (Antigravity round 27); at the same height the two stand alike.
  return canonicalizeShape({
    ...placed,
    x: placed.x + axes.x[0] * dx + axes.z[0] * dz,
    z: placed.z + axes.x[2] * dx + axes.z[2] * dz,
    elevation: (placed.elevation ?? 0) + axes.x[1] * dx + axes.z[1] * dz,
  });
}

/** Where a sketch body's sketch lies in the world: sketch points (y up from the sketch) taken to where they stand. */
export function sketchToWorldMatrix(shape: WorkplaneShape) {
  const anchor = sketchBodyAnchor(shape);
  const quaternion = quaternionForShape(shape);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
  const bottom = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).addScaledVector(up, -shape.height / 2);
  return new THREE.Matrix4()
    .compose(bottom, quaternion, new THREE.Vector3(1, 1, 1))
    .multiply(new THREE.Matrix4().makeTranslation(-anchor.x, 0, -anchor.z));
}

/**
 * A sketch body whose turn and place an edge treatment or hollowing baked into its exact body (#1006), as it stood before:
 * turned and placed so that its sketch lies where it was drawn, at its extrusion's height. Edit sketch opens it there
 * and the body built from it again stands there. Any other body, or one stretched or mirrored since, as it is; two mirrors
 * since are a half turn, which the exact body's transform holds.
 */
export function sketchPoseOf(shape: WorkplaneShape): WorkplaneShape {
  const pose = shape.sketchPose;
  if (!pose || !shape.sketchProfile || !shape.cadBrep || !shape.cadBrepFrame) return shape;
  const matrix = cadTransformToMatrix(cadBrepTransformForShape(shape)).multiply(cadTransformToMatrix(pose.transform));
  if (matrix.determinant() < 0) return shape;
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  matrix.decompose(position, quaternion, scale);
  if ([scale.x, scale.y, scale.z].some((value) => Math.abs(value - 1) > 1e-3)) return shape;
  const middle = new THREE.Vector3(pose.anchor.x, pose.height / 2, pose.anchor.z).applyMatrix4(matrix);
  const turn = new THREE.Euler().setFromQuaternion(quaternion, "XYZ");
  let rotation = THREE.MathUtils.radToDeg(turn.y);
  let rotationX = THREE.MathUtils.radToDeg(turn.x);
  let rotationZ = THREE.MathUtils.radToDeg(turn.z);
  // "XYZ" keeps the turn about Y within ±90°: a body standing upright, turned 120° about the vertical, came back as
  // 60° with half turns about X and Z (Antigravity round 31). The same turn, but no longer upright to Edit sketch,
  // which then opened it in its own frame instead of on the plate. (180°, y, 180°) is the turn (0, 180° - y, 0).
  // Within the 0.05° cleanRotationDegrees drops as noise near 0.
  if (Math.abs(Math.abs(rotationX) - 180) < 0.05 && Math.abs(Math.abs(rotationZ) - 180) < 0.05) {
    rotation = 180 - rotation;
    rotationX = 0;
    rotationZ = 0;
  }
  return {
    ...shape,
    x: middle.x,
    z: middle.z,
    elevation: middle.y - pose.height / 2,
    height: pose.height,
    rotation: cleanRotationDegrees(rotation, 6),
    rotationX: cleanRotationDegrees(rotationX, 6),
    rotationZ: cleanRotationDegrees(rotationZ, 6),
    mirrorX: pose.mirrorX,
    mirrorY: pose.mirrorY,
    mirrorZ: pose.mirrorZ,
  };
}

/**
 * What a sketch body keeps of its sketch's place when its exact body is baked where it stands, turned and placed (see
 * SketchPose): the baked body's coordinates are the world's at that moment. Undefined for a body stretched, whose sketch
 * no longer lies as drawn, and for a sweep or a revolve treated by a version that kept no pose for them: where their
 * sketch lay is not known any more (GP34).
 */
export function bakedSketchPose(source: WorkplaneShape): SketchPose | undefined {
  if (!source.sketchProfile) return undefined;
  const posed = sketchPoseOf(source);
  if (source.sketchPose && posed === source) return undefined;
  const extruded = !source.sketchRevolve && (!source.sketchOperation || source.sketchOperation === "extrude");
  if (!posed.sketchPose && (extruded ? sketchBodyStretch(posed) : !standsAsBuilt(posed))) return undefined;
  return {
    transform: cadTransformFromMatrix(sketchToWorldMatrix(posed)),
    height: posed.height,
    anchor: sketchBodyAnchor(posed),
    ...(posed.mirrorX ? { mirrorX: true } : {}),
    ...(posed.mirrorY ? { mirrorY: true } : {}),
    ...(posed.mirrorZ ? { mirrorZ: true } : {}),
  };
}

/** Whether a sweep or a revolve still is the exact body its sketch gave, at its size. */
function standsAsBuilt(shape: WorkplaneShape) {
  const frame = shape.cadBrepFrame;
  if (!shape.cadBrep || !frame || shape.edgeTreatments?.length) return false;
  return Math.abs(shape.width - frame.width) <= 0.005 && Math.abs(shape.depth - frame.depth) <= 0.005 && Math.abs(shape.height - frame.height) <= 0.005;
}
