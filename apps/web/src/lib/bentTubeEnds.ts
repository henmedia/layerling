import * as THREE from "three";
import {
  bentTubeBranchOpening,
  bentTubeLocalPlacement,
  bentTubeParameterPatch,
  bentTubeSegmentLeastLength,
  bentTubeSettings,
  bentTubeStations,
  MAX_BENT_TUBE_SEGMENT_LENGTH,
  MAX_BENT_TUBE_SEGMENTS,
} from "@/lib/bentTubeGeometry";
import { lidFollows } from "@/lib/bentTubeLid";
import { channelBranchPlan, MAX_CHANNEL_BRANCH_LENGTH } from "@/lib/uChannelDovetail";
import { mirrorSign } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A bent tube's open ends, pulled on the workplane (Discussion #2929): only the straight piece at that end gets longer
 * or shorter, along its own direction. The bends and the section stay as they are, and so does where the rest of the
 * tube stands. The size handles round it stretch the whole body instead.
 */

export type BentTubeEndKey = "tube-start" | "tube-end" | "tube-branch";

export type BentTubeEnd = {
  key: BentTubeEndKey;
  /** The middle of the opening in the scene, and the way out of it, one long. */
  point: THREE.Vector3;
  way: THREE.Vector3;
  /** How far the opening goes in the scene for a millimetre of the setting: 1 unless the tube is stretched. */
  factor: number;
  /** The setting it pulls, and the least and most it can be. */
  length: number;
  min: number;
  max: number;
  /** The segment it belongs to, null for the side branch. An end right after a bend gets a straight segment of its own. */
  segment: number | null;
};

export function isBentTubeEndKey(key: string): key is BentTubeEndKey {
  return key === "tube-start" || key === "tube-end" || key === "tube-branch";
}

/** The existing segment an open end belongs to, or null for the side branch or an end right after a bend. */
export function bentTubeEndSegment(shape: WorkplaneShape, key: BentTubeEndKey, shapes?: readonly WorkplaneShape[]): number | null {
  const segment = bentTubeEnds(shape, shapes).find((entry) => entry.key === key)?.segment ?? null;
  return segment !== null && segment < bentTubeSettings(shape).segments.length ? segment : null;
}

/** The ends of a bent tube that can be pulled; none of a lid that follows its channel among these shapes. */
export function bentTubeEnds(shape: WorkplaneShape, shapes?: readonly WorkplaneShape[]): BentTubeEnd[] {
  return lidFollows(shape, shapes) ? [] : endsOf(shape);
}

function endsOf(shape: WorkplaneShape): BentTubeEnd[] {
  if (shape.kind !== "bentTube" || shape.edgeTreatments?.length || shape.parametricSource) return [];
  const settings = bentTubeSettings(shape);
  const { centre, factor } = bentTubeLocalPlacement({ ...shape, width: shape.width, depth: shape.depth, height: shape.height });
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0), THREE.MathUtils.degToRad(shape.rotation ?? 0), THREE.MathUtils.degToRad(shape.rotationZ ?? 0), "XYZ",
  ));
  const mirror = new THREE.Vector3(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
  const middle = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const sceneWay = (way: readonly number[]) => new THREE.Vector3(way[0] * factor[0], way[1] * factor[1], way[2] * factor[2]).multiply(mirror).applyQuaternion(turn);
  const scenePoint = (point: readonly number[]) => {
    const local = new THREE.Vector3((point[0] - centre[0]) * factor[0], (point[1] - centre[1]) * factor[1] - shape.height / 2, (point[2] - centre[2]) * factor[2]);
    return local.multiply(mirror).applyQuaternion(turn).add(middle);
  };
  const end = (key: BentTubeEndKey, point: readonly number[], way: readonly number[], rest: Pick<BentTubeEnd, "length" | "min" | "max" | "segment">): BentTubeEnd => {
    const out = sceneWay(way);
    const along = out.length() || 1;
    return { key, point: scenePoint(point), way: out.divideScalar(along), factor: along, ...rest };
  };
  const { segments } = settings;
  const stations = bentTubeStations(settings);
  const first = stations[0];
  const last = stations[stations.length - 1];
  // A tube of one straight piece alone has to keep some length.
  const something = (index: number) => segments.some((segment, other) => Math.abs(segment.bendAngle) > 1e-9 || (other !== index && segment.length > 0));
  const least = (index: number) => Math.max(bentTubeSegmentLeastLength(shape, index), something(index) ? 0 : 1);
  const ends = [end("tube-start", first.point, first.tangent.map((value) => -value), { length: segments[0].length, min: least(0), max: MAX_BENT_TUBE_SEGMENT_LENGTH, segment: 0 })];
  const lastIndex = segments.length - 1;
  if (Math.abs(segments[lastIndex].bendAngle) <= 1e-9) {
    ends.push(end("tube-end", last.point, last.tangent, { length: segments[lastIndex].length, min: least(lastIndex), max: MAX_BENT_TUBE_SEGMENT_LENGTH, segment: lastIndex }));
  } else if (segments.length < MAX_BENT_TUBE_SEGMENTS) {
    ends.push(end("tube-end", last.point, last.tangent, { length: 0, min: 0, max: MAX_BENT_TUBE_SEGMENT_LENGTH, segment: lastIndex + 1 }));
  }
  const branch = bentTubeBranchOpening(settings);
  if (branch) {
    const plan = channelBranchPlan(settings);
    ends.push(end("tube-branch", branch.point, branch.way, { length: plan.branchLength, min: plan.minBranchLength, max: MAX_CHANNEL_BRANCH_LENGTH, segment: null }));
  }
  return ends;
}

/**
 * The tube with one end pulled to this length of its setting, held within what it can be; `length` is the one it got.
 * Everything but the piece at that end stays where it stands, except the side branch, which is always in the middle.
 */
export function bentTubeEndPatch(shape: WorkplaneShape, key: BentTubeEndKey, asked: number): { patch: Partial<WorkplaneShape>; length: number } | null {
  const end = endsOf(shape).find((entry) => entry.key === key);
  if (!end) return null;
  const length = Math.round(Math.min(end.max, Math.max(end.min, asked)) * 1e4) / 1e4;
  if (end.segment === null) return { patch: bentTubeParameterPatch(shape, { channelBranchLength: length }), length };
  const { segments } = bentTubeSettings(shape);
  const added = end.segment >= segments.length;
  const next = !added ? segments.map((segment, index) => (index === end.segment ? { ...segment, length } : segment))
    : length > 0 ? [...segments, { length, bendAngle: 0, bendRadius: segments[segments.length - 1].bendRadius, roll: 0 }] : segments;
  const patch = bentTubeParameterPatch(shape, { bentTubeSegments: next });
  if (key === "tube-end") return { patch, length };
  // The patch keeps the start where it was; here the rest stays, so the start goes out by what was added.
  const shift = end.way.clone().multiplyScalar((length - end.length) * end.factor);
  return {
    patch: { ...patch, x: (patch.x ?? shape.x) + shift.x, z: (patch.z ?? shape.z) + shift.z, elevation: (patch.elevation ?? shape.elevation ?? 0) + shift.y },
    length,
  };
}
