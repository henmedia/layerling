import { scaledSlopePatch } from "@/lib/edgeTreatmentHistory";
import { eggScaledPatch, isParametricEgg } from "@/lib/eggPlan";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { cagedLadderScaledPatch, innerMeasuresScaledPatch, pipeClampScaledPatch, scaledHorizontalShapePatch } from "@/lib/scaleByPercent";
import { withTaperAngles } from "@/lib/taperAngle";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** By how much a copy was made wider, deeper and taller than its original, each as a factor. */
export type SizeFactors = { width: number; depth: number; height: number };

export const SAME_SIZE: SizeFactors = { width: 1, depth: 1, height: 1 };

export type ShapeSize = { width: number; depth: number; height: number };

export function shapeSize(shape: WorkplaneShape): ShapeSize {
  return { width: shapeWidth(shape), depth: shapeDepth(shape), height: shape.height };
}

export function sizeFactorsBetween(from: ShapeSize, to: ShapeSize): SizeFactors {
  const factor = (before: number, after: number) => (before > 0 && Number.isFinite(after / before) ? after / before : 1);
  return { width: factor(from.width, to.width), depth: factor(from.depth, to.depth), height: factor(from.height, to.height) };
}

export function isSameSize(factors: SizeFactors) {
  const epsilon = 1e-6;
  return Math.abs(factors.width - 1) < epsilon && Math.abs(factors.depth - 1) < epsilon && Math.abs(factors.height - 1) < epsilon;
}

/**
 * A copy grown by the factors its original was grown by (Discussion #1072), as Tinkercad's Duplicate repeats a
 * resize: in its own width, depth and height, with its middle and its bottom where they were, before the step it is
 * moved by. Sketch bodies and meshes grow the way Scale by percent grows them.
 */
export function resizedCopy(shape: WorkplaneShape, factors: SizeFactors): WorkplaneShape {
  if (isSameSize(factors)) return shape;
  const plain = !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
  const height = shape.height * factors.height;
  const uniformXZ = Math.abs(factors.width - factors.depth) <= 1e-6 * Math.max(1, factors.width, factors.depth);
  const uniform = uniformXZ && Math.abs(factors.width - factors.height) <= 1e-6 * Math.max(1, factors.width, factors.height);
  if (plain && uniform && isParametricEgg(shape)) {
    return {
      ...shape,
      ...eggScaledPatch(shape, factors.width),
      ...(scaledSlopePatch(shape, { x: factors.width, z: factors.depth, height: factors.height }) ?? {}),
    };
  }
  // Its inner measures follow only what grew with its proportions kept: a copy pulled at one side, the height or a free
  // corner kept them, and so does the next. The grid rounds each side by itself, so the factors need not be the same.
  const smallest = Math.min(factors.width, factors.depth, factors.height);
  const largest = Math.max(factors.width, factors.depth, factors.height);
  const proportional = largest / smallest < 1.05 && [factors.width, factors.depth, factors.height].every((factor) => Math.abs(factor - 1) > 1e-6);
  const innerPatch = plain && proportional ? innerMeasuresScaledPatch(shape, factors.width, factors.depth, factors.height) : {};
  const hasInner = Object.keys(innerPatch).length > 0;
  const basePatch: Partial<WorkplaneShape> = {
    ...scaledHorizontalShapePatch(shape, factors.width, factors.depth),
    ...((shape.kind === "box" || shape.kind === "roundedBox") && shape.boxFrame && shape.boxFrameZ ? { boxFrameZ: shape.boxFrameZ * factors.height } : {}),
    ...((proportional ? scaledSlopePatch(shape, { x: factors.width, z: factors.depth, height: factors.height }) : null) ?? {}),
    height,
    ...innerPatch,
  };
  // A GT2 pulley (Discussion #1319) grows by its teeth and belt width, or its box went back to what they make;
  // shapes already resolved by innerMeasuresScaledPatch skip a second pass through pulleySizedPatch.
  const preScaled = hasInner && (shape.kind === "turningKnob" || shape.kind === "shelfConnector" || shape.kind === "pipeFitting" || shape.kind === "shapedCylinder");
  const sized = preScaled ? basePatch : pulleySizedPatch(shape, basePatch);
  const pipeClampFactor = uniformXZ
    ? factors.width
    : Math.abs(Math.log(factors.width)) >= Math.abs(Math.log(factors.depth)) ? factors.width : factors.depth;
  const rebuilt = plain && proportional && shape.kind === "cagedLadder"
    ? { ...cagedLadderScaledPatch(shape, factors.height), ...(uniform ? {} : { width: shapeWidth(shape) * factors.width, depth: shapeDepth(shape) * factors.depth, size: basePatch.size }) }
    : plain && proportional && shape.kind === "pipeClamp"
      ? pipeClampScaledPatch(shape, pipeClampFactor, height)
      : null;
  return { ...shape, ...withTaperAngles(shape, { ...sized, ...(rebuilt ?? {}) }) };
}
