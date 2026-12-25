import * as THREE from "three";
import { isSameSize, SAME_SIZE, shapeSize, sizeFactorsBetween, type ShapeSize, type SizeFactors } from "@/lib/duplicateResize";
import { quaternionForShape, turnsAtAll } from "@/lib/geometryRotation";
import type { WorkplaneShape } from "@/types/layerling";

export type ShapeTransformSnapshot = {
  x: number;
  z: number;
  elevation: number;
  rotationQuaternion: THREE.Quaternion;
  size: ShapeSize;
};

/**
 * Die Drehung backt bei fast jeder Form sofort ins Netz - danach steht
 * `shape.rotation` wieder auf 0, obwohl sich der Koerper sichtbar gedreht
 * hat. Die tatsaechlich seit der Entstehung aufgelaufene Drehung steckt dann
 * in `parametricSource` (`quaternionForShape`/`rotationFromQuaternion`, siehe
 * [[layerling-drehen-backt]]) - nur Text und Gruppen fuehren sie weiter im
 * eigenen Feld. Diese Quelle liefert in beiden Faellen dieselbe, vergleichbare
 * Drehung.
 */
export function shapeTransformSnapshot(shape: WorkplaneShape): ShapeTransformSnapshot {
  return {
    x: shape.x,
    z: shape.z,
    elevation: shape.elevation ?? 0,
    rotationQuaternion: quaternionForShape(shape.parametricSource ?? shape),
    size: shapeSize(shape),
  };
}

export type ShapeMoveDelta = {
  dx: number;
  dz: number;
  delevation: number;
  rotationDelta: THREE.Quaternion;
  /** A resize of the copy, repeated like the move (Discussion #1072). */
  sizeFactors: SizeFactors;
};

export const ZERO_MOVE_DELTA: ShapeMoveDelta = { dx: 0, dz: 0, delevation: 0, rotationDelta: new THREE.Quaternion(), sizeFactors: SAME_SIZE };

/** The part of a turn that goes about the vertical axis, in radians (the twist of the quaternion about Y). */
function twistAboutVertical(quaternion: THREE.Quaternion) {
  return Math.hypot(quaternion.y, quaternion.w) < 1e-9 ? 0 : 2 * Math.atan2(quaternion.y, quaternion.w);
}

/** A plane move turned about the vertical axis by `angle`. */
function turnedOnPlane(dx: number, dz: number, angle: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { dx: dx * cos + dz * sin, dz: -dx * sin + dz * cos };
}

/**
 * The move a new copy gets: the move of the step before, turned about the vertical axis by that step's turn, as
 * Tinkercad repeats a duplicate. A move and a turn repeated this way lay the copies on a circle, not on a straight
 * line (Discussion #2822). Without a turn the move stays as it is.
 */
function moveDeltaForNextCopy(delta: ShapeMoveDelta): ShapeMoveDelta {
  return { ...delta, ...turnedOnPlane(delta.dx, delta.dz, twistAboutVertical(delta.rotationDelta)) };
}

function shapeMoveDeltaBetween(from: ShapeTransformSnapshot, to: ShapeTransformSnapshot): ShapeMoveDelta {
  return {
    dx: to.x - from.x,
    dz: to.z - from.z,
    delevation: to.elevation - from.elevation,
    rotationDelta: to.rotationQuaternion.clone().multiply(from.rotationQuaternion.clone().invert()),
    sizeFactors: sizeFactorsBetween(from.size, to.size),
  };
}

function isZeroMoveDelta(delta: ShapeMoveDelta) {
  const epsilon = 1e-6;
  return Math.abs(delta.dx) < epsilon && Math.abs(delta.dz) < epsilon && Math.abs(delta.delevation) < epsilon
    && !turnsAtAll(delta.rotationDelta) && isSameSize(delta.sizeFactors);
}

/** The copies made last: each with where it counts from and the move it got, for the next Duplicate to repeat. */
export type DuplicateChain = { id: string; baseline: ShapeTransformSnapshot; delta: ShapeMoveDelta }[];

/** The chain after Duplicate: the copies count from where they were made. */
export function chainOfDuplicates(duplicates: readonly WorkplaneShape[], deltas: readonly ShapeMoveDelta[]): DuplicateChain {
  return duplicates.map((duplicate, index) => ({ id: duplicate.id, baseline: shapeTransformSnapshot(duplicate), delta: deltas[index] ?? ZERO_MOVE_DELTA }));
}

/**
 * The chain after a drag with Alt (Discussion #3038): each copy counts from where its original stands, so the next
 * Duplicate repeats the way or the turn it was dragged. A drag resizes nothing, so the size counts from the copy.
 */
export function chainOfDraggedCopies(duplicates: readonly WorkplaneShape[], originals: readonly WorkplaneShape[]): DuplicateChain {
  return duplicates.map((duplicate, index) => ({
    id: duplicate.id,
    baseline: { ...shapeTransformSnapshot(originals[index] ?? duplicate), size: shapeSize(duplicate) },
    delta: ZERO_MOVE_DELTA,
  }));
}

/** The move of every new copy of `selected`: the last one repeated while exactly the copies made last are selected, else none. */
export function nextDuplicateDeltas(chain: DuplicateChain | null, selected: readonly WorkplaneShape[]): ShapeMoveDelta[] {
  const links = new Map((chain ?? []).map((link) => [link.id, link]));
  const continuing = chain !== null && chain.length === selected.length && selected.every((shape) => links.has(shape.id));
  const moved = selected.map((shape) => {
    const link = continuing ? links.get(shape.id) : undefined;
    return link ? shapeMoveDeltaBetween(link.baseline, shapeTransformSnapshot(shape)) : ZERO_MOVE_DELTA;
  });
  const repeatLast = continuing && moved.every(isZeroMoveDelta);
  return selected.map((shape, index) => moveDeltaForNextCopy(repeatLast ? links.get(shape.id)?.delta ?? ZERO_MOVE_DELTA : moved[index]));
}
