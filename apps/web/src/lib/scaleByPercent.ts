import { profileBarScaledPatch } from "@/lib/profileBar";
import { corrugatedScaledPatch } from "@/lib/corrugatedSheet";
import { gemstoneScaledPatch } from "@/lib/gemstone";
import { arrowScaledPatch } from "@/lib/arrowShape";
import * as THREE from "three";
import { CAGED_LADDER_KEYS, CAGED_LADDER_LIMITS, cagedLadderNaturalSize, cagedLadderSettings } from "@/lib/cagedLadder";
import { boxFrameEvenFootprintPatch } from "@/lib/boxFrame";
import { eggScaledPatch, eggSize, isParametricEgg } from "@/lib/eggPlan";
import { scaledSlopePatch } from "@/lib/edgeTreatmentHistory";
import { houseRoofScaledPatch } from "@/lib/houseRoof";
import { shapedScaledPatch } from "@/lib/shapedCylinder";
import { turningKnobScaledPatch } from "@/lib/turningKnob";
import { shelfConnectorScaledPatch } from "@/lib/shelfConnector";
import { pipeFittingScaledPatch } from "@/lib/pipeFittingPlan";
import { quaternionForShape } from "@/lib/geometryRotation";
import { normalizePipeClampDiameter, normalizePipeClampDiameter2, normalizePipeClampParts, normalizePipeClampSlotDepth, normalizePipeClampSlotPitch, normalizePipeClampSlots, normalizePipeClampSlotWidth, normalizePipeClampSpacer, normalizePipeClampSpacerThickness, normalizePipeClampWall, pipeClampPlan } from "@/lib/pipeClampPlan";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { withTaperAngles } from "@/lib/taperAngle";
import { displayShapeName } from "@/lib/shapeCatalog";
import { normalizeSkadisPart, skadisDepthForHolder, skadisHolderDepth } from "@/lib/skadisGeometry";
import { starSettingsForSize } from "@/lib/starGeometry";
import { textFontsLoaded } from "@/lib/textFonts";
import { curvedTextPatch } from "@/lib/textGeometry";
import { threadFootprintPatch } from "@/lib/threadGeometry";
import { tubeHasActiveBell } from "@/lib/tubeBell";
import { canonicalizeShape, cleanNearZero, hasFixedSize, resizedShapeSize, shapeDepth, shapeHasTaper, shapeTaperDimensions, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const MIN_SIZE = 0.01;
/** As small as 1:10,000 of the size, for model scales such as Z (1:220) and below. */
export const SCALE_PERCENT_MIN = 0.01;
export const SCALE_PERCENT_MAX = 1000;

/**
 * "together": the parts grow around their common centre, so the layout grows with them, as if they
 * were one part. "each": every part grows where it stands, and the gaps between them stay.
 * Either way the bottom stays where it is, so nothing sinks into the plate.
 */
export type ScaleByPercentMode = "together" | "each";

/**
 * The measures a body keeps in millimetres beside its footprint, stretched with it: the top radius of a cone, the top
 * face of a pyramid and the lean of the top. Left as they were, a cone at a quarter of its size had its old top on a
 * quarter of the base, and a cone made wider had its round top squeezed across. A cone's top is drawn with its
 * footprint's own stretch along the depth, so it follows the width alone.
 */
export function footprintFollowerPatch(shape: WorkplaneShape, scaleX: number, scaleZ: number): Partial<WorkplaneShape> {
  const patch: Partial<WorkplaneShape> = {};
  if (shape.kind === "cone" && shape.topRadius !== undefined) patch.topRadius = Math.max(0, shape.topRadius * scaleX);
  if (shape.kind === "pyramid") {
    if (shape.topWidth !== undefined && shape.topWidth > 0) patch.topWidth = shape.topWidth * scaleX;
    if (shape.topDepth !== undefined && shape.topDepth > 0) patch.topDepth = shape.topDepth * scaleZ;
  }
  // An open box frame (boxFrame.ts) keeps its bars when the box is scaled: its openings follow the box's own sides.
  if ((shape.kind === "box" || shape.kind === "roundedBox") && shape.boxFrame) {
    if (shape.boxFrameX) patch.boxFrameX = shape.boxFrameX * scaleX;
    if (shape.boxFrameY) patch.boxFrameY = shape.boxFrameY * scaleZ;
    // A tube with an even wall keeps it even when only one side is pulled.
    Object.assign(patch, boxFrameEvenFootprintPatch(shape, scaleX, scaleZ));
  }
  if (shape.extrudeTopOffsetX) patch.extrudeTopOffsetX = shape.extrudeTopOffsetX * scaleX;
  if (shape.extrudeTopOffsetZ) patch.extrudeTopOffsetZ = shape.extrudeTopOffsetZ * scaleZ;
  return patch;
}

/**
 * The measures these bodies keep in millimetres inside their box, stretched with it: left as they were, a corrugated
 * sheet at twice its size had twice as many waves and a profile bar thin walls. One list for Scale by percent and for
 * every drag that keeps the proportions.
 */
export function innerMeasuresScaledPatch(shape: WorkplaneShape, scaleX: number, scaleZ = scaleX, scaleHeight = scaleX): Partial<WorkplaneShape> {
  // A house roof's overhang and edge grow with it, so it keeps its pitch (Discussion #2924).
  if (shape.kind === "houseRoof") return houseRoofScaledPatch(shape, scaleX, scaleZ, scaleHeight);
  // A shaped cylinder's bulges, rims and wall grow with it (Discussion #3065).
  if (shape.kind === "shapedCylinder") return shapedScaledPatch(shape, scaleX, scaleZ, scaleHeight);
  // A turning knob's outer grip and collar grow with it while bought-part centre measures stay fixed (Discussion #3116).
  if (shape.kind === "turningKnob") return turningKnobScaledPatch(shape, scaleX, scaleZ, scaleHeight);
  // A shelf connector changes only arm length and grip depth; boards, walls, base and screw holes stay fixed (Discussion #3181).
  if (shape.kind === "shelfConnector") return shelfConnectorScaledPatch(shape, scaleX, scaleZ, scaleHeight);
  // A pipe fitting changes only end lengths; diameters, wall and clearance stay fixed (Discussion #3212).
  if (shape.kind === "pipeFitting") return pipeFittingScaledPatch(shape, scaleX, scaleZ, scaleHeight);
  if (shape.kind === "arrow") return arrowScaledPatch({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) }, scaleX, scaleZ);
  if (shape.kind === "profileBar") return profileBarScaledPatch({ ...shape, width: shapeWidth(shape) }, scaleX, scaleHeight);
  if (shape.kind === "corrugatedSheet") return corrugatedScaledPatch({ ...shape, width: shapeWidth(shape) }, scaleX, scaleHeight);
  if (shape.kind === "gemstone") return gemstoneScaledPatch(shape, scaleHeight);
  return {};
}

/** What follows beside its box when a body built from its settings is dragged or typed larger with its proportions kept. */
export function keptProportionsPatch(shape: WorkplaneShape, scaleX: number, scaleZ = scaleX, scaleHeight = scaleX): Partial<WorkplaneShape> {
  const plain = !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
  return {
    ...(scaledSlopePatch(shape, { x: scaleX, z: scaleZ, height: scaleHeight }) ?? {}),
    ...(plain && shape.kind === "cagedLadder" ? cagedLadderMeasuresPatch(shape, scaleHeight) : {}),
    ...(plain ? innerMeasuresScaledPatch(shape, scaleX, scaleZ, scaleHeight) : {}),
  };
}

/** The footprint fields that change when a body is stretched sideways - the same the handles change. */
export function scaledHorizontalShapePatch(shape: WorkplaneShape, scaleX: number, scaleZ: number): Partial<WorkplaneShape> {
  const width = Math.max(MIN_SIZE, shapeWidth(shape) * scaleX);
  const depth = Math.max(MIN_SIZE, shapeDepth(shape) * scaleZ);
  const patch: Partial<WorkplaneShape> = {
    width,
    depth,
    size: resizedShapeSize(width, depth),
    ...footprintFollowerPatch(shape, scaleX, scaleZ),
  };
  if (shape.kind === "cone") {
    // A cone on its tip (base radius 0, from MCP or a script) stays on its tip: its top radius follows the width.
    patch.baseRadius = shape.baseRadius === 0 ? 0 : width / 2;
  }
  if (shape.kind === "star") {
    Object.assign(patch, starSettingsForSize({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) }, width, depth));
  }
  if (shapeHasTaper(shape)) {
    const taper = shapeTaperDimensions(shape);
    patch.taperTopWidth = Math.max(MIN_SIZE, taper.topWidth * scaleX);
    patch.taperBottomWidth = Math.max(MIN_SIZE, taper.bottomWidth * scaleX);
    patch.taperTopDepth = Math.max(MIN_SIZE, taper.topDepth * scaleZ);
    patch.taperBottomDepth = Math.max(MIN_SIZE, taper.bottomDepth * scaleZ);
  }
  // Curved text is its radius and letter size, and its box follows them: scaled by its box alone it kept both, drawn
  // to fit for now, and fell back to its old size at the next change of the text. Its letters can only be measured
  // once the fonts are here.
  if (shape.kind === "text" && shape.textCurved && textFontsLoaded()) {
    return curvedTextPatch(shape, patch);
  }
  return patch;
}

/**
 * A caged ladder (Discussion #2571) is built from its measures in millimetres, its box only stretching it: they grow
 * with it, or the rungs, hoops and rails kept their thickness and spacing up the height while the box squeezed them
 * across. Its box is the new settings' own, stretched as much as the old box stretched the old ladder.
 */
export function cagedLadderScaledPatch(shape: WorkplaneShape, factor: number): Partial<WorkplaneShape> {
  const patch = cagedLadderMeasuresPatch(shape, factor);
  const before = cagedLadderNaturalSize(shape);
  const after = cagedLadderNaturalSize({ ...shape, ...patch });
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  return { ...patch, width, depth, size: resizedShapeSize(width, depth) };
}

/** Its measures alone: a drag sets the box itself, each side on the grid. */
function cagedLadderMeasuresPatch(shape: WorkplaneShape, factor: number): Partial<WorkplaneShape> {
  const settings = cagedLadderSettings(shape);
  const patch: Partial<WorkplaneShape> = {};
  for (const key of CAGED_LADDER_KEYS) {
    if (key === "ladderCage" || CAGED_LADDER_LIMITS[key].whole) continue;
    patch[key] = settings[key] * factor;
  }
  return patch;
}

/** Whether every millimetre measure of a caged ladder scaled by `factor` without hitting its limits. */
export function cagedLadderIsStretched(before: WorkplaneShape, after: WorkplaneShape, factor: number): boolean {
  const prev = cagedLadderSettings(before);
  const next = cagedLadderSettings(after);
  for (const key of CAGED_LADDER_KEYS) {
    if (key === "ladderCage" || CAGED_LADDER_LIMITS[key].whole) continue;
    const wanted = prev[key] * factor;
    if (Math.abs(next[key] - wanted) > 1e-3 * Math.max(1, Math.abs(wanted))) return false;
  }
  return true;
}

/**
 * A pipe clamp (Discussion #2523) is its pipe, wall and screws, and its box always theirs: the pipe and the wall grow
 * with it, and so do the flexible slots (Discussion #2725) and the stand-off plate (Discussion #2730); the play, the
 * gap, the screws and any set ear length (Discussion #3176, sized for bought screws and washers; automatic stays
 * automatic) stay, and the box is what they make.
 */
export function pipeClampScaledPatch(shape: WorkplaneShape, factor: number, height: number): Partial<WorkplaneShape> {
  const parts = normalizePipeClampParts(shape.pipeClampParts);
  const second = normalizePipeClampDiameter2(shape.pipeClampDiameter2);
  const patch: Partial<WorkplaneShape> = {
    pipeClampDiameter: normalizePipeClampDiameter(normalizePipeClampDiameter(shape.pipeClampDiameter) * factor),
    pipeClampWall: normalizePipeClampWall(normalizePipeClampWall(shape.pipeClampWall) * factor),
    ...(parts !== "strap" && parts !== "pClip" && second > 0 ? { pipeClampDiameter2: normalizePipeClampDiameter2(second * factor) } : {}),
    ...(parts === "strap" && normalizePipeClampSpacer(shape.pipeClampSpacer)
      ? { pipeClampSpacerThickness: normalizePipeClampSpacerThickness(normalizePipeClampSpacerThickness(shape.pipeClampSpacerThickness) * factor) }
      : {}),
    ...(normalizePipeClampSlots(shape.pipeClampSlots)
      ? {
          pipeClampSlotWidth: normalizePipeClampSlotWidth(normalizePipeClampSlotWidth(shape.pipeClampSlotWidth) * factor),
          pipeClampSlotPitch: normalizePipeClampSlotPitch(normalizePipeClampSlotPitch(shape.pipeClampSlotPitch) * factor),
          pipeClampSlotDepth: normalizePipeClampSlotDepth(normalizePipeClampSlotDepth(shape.pipeClampSlotDepth) * factor),
        }
      : {}),
  };
  const plan = pipeClampPlan({ ...shape, ...patch, height });
  return { ...patch, width: plan.width, depth: plan.depth, height: plan.height, size: resizedShapeSize(plan.width, plan.depth) };
}

/**
 * Wall-System (Skadis), Gridfinity and Thread parts clamp or snap their box in canonicalizeShape (e.g. 30 x 30 mm
 * Skadis board minimum, 42 mm Gridfinity grid units / baseplate height, 1..160 mm thread diameter): returning the
 * canonical box here lets scaleShapesByPercent re-anchor the bottom so a flat or tilted part neither sinks under the
 * plate nor floats above it when scaling hits a limit or snaps.
 */
function canonicalScaledPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> | null {
  const next = canonicalizeShape({ ...shape, ...patch });
  const width = shapeWidth(next);
  const depth = shapeDepth(next);
  const height = next.height;
  if (
    Math.abs(width - (patch.width ?? shapeWidth(shape))) <= 1e-9
    && Math.abs(depth - (patch.depth ?? shapeDepth(shape))) <= 1e-9
    && Math.abs(height - (patch.height ?? shape.height)) <= 1e-9
  ) return null;
  return {
    ...(shape.kind === "thread" ? threadFootprintPatch(next) : {}),
    width,
    depth,
    height,
    size: resizedShapeSize(width, depth),
  };
}

/** The corners of a body's own box in the world, turned as the body is. */
function worldCorners(shape: WorkplaneShape) {
  const half = new THREE.Vector3(shapeWidth(shape) / 2, shape.height / 2, shapeDepth(shape) / 2);
  const centre = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const turn = quaternionForShape(shape);
  const corners: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    corners.push(new THREE.Vector3(sx * half.x, sy * half.y, sz * half.z).applyQuaternion(turn).add(centre));
  }
  return corners;
}

/** The box the bodies take up in the world. */
export function worldBoxOfShapes(shapes: readonly WorkplaneShape[]) {
  const box = new THREE.Box3();
  shapes.forEach((shape) => worldCorners(shape).forEach((corner) => box.expandByPoint(corner)));
  return box;
}

/** 100 % changes nothing, so the window does not apply it; 100.4 % is a change (#817). */
export function isUnchangedPercent(percent: number) {
  return Math.abs(percent - 100) < 1e-9;
}

export type ScaleByPercentResult =
  | { ok: true; patches: Array<{ id: string; patch: Partial<WorkplaneShape> }> }
  | { ok: false; reason: "percent" | "tooSmall" | "tooLarge"; name?: string };

/**
 * Scales bodies by a percentage, the same in every direction. A uniform scale turns with the body,
 * so a tilted part simply has its own sizes multiplied, and its middle moves away from (or towards)
 * the point it grows from. `maxSize` is the largest a single size may become for a body.
 */
export function scaleShapesByPercent(
  shapes: readonly WorkplaneShape[],
  percent: number,
  mode: ScaleByPercentMode,
  maxSize: (shape: WorkplaneShape) => number,
  /** The box to grow from together, when the bodies are only a part of what is scaled (the rest was scaled another way). */
  aroundBox?: THREE.Box3,
  /** Further bodies whose size is not theirs to scale (a lid that follows its channel): only moved, like one of a fixed size. */
  keepsSize: (shape: WorkplaneShape) => boolean = () => false,
  /** Where bodies really end below. The box turned with a tilted round one reaches deeper: grown from there, it left the plate. */
  bottomOf: (shapes: readonly WorkplaneShape[]) => number = (bodies) => worldBoxOfShapes(bodies).min.y,
): ScaleByPercentResult {
  if (!Number.isFinite(percent) || percent < SCALE_PERCENT_MIN || percent > SCALE_PERCENT_MAX) return { ok: false, reason: "percent" };
  const factor = percent / 100;
  const together = aroundBox ?? worldBoxOfShapes(shapes);
  if (!aroundBox && mode === "together" && shapes.length) together.min.y = bottomOf(shapes);
  const patches: Array<{ id: string; patch: Partial<WorkplaneShape> }> = [];
  for (const shape of shapes) {
    // A part of one size (the Slot Peg) is not scaled: on its own it stays, in a layout it moves with it, its underside
    // as far above the layout's bottom as the scale says, so it never ends up under the plate.
    if (hasFixedSize(shape) || keepsSize(shape)) {
      if (mode === "each" || (shapes.length === 1 && !aroundBox)) continue;
      const middle = together.getCenter(new THREE.Vector3());
      const bottom = bottomOf([shape]);
      patches.push({
        id: shape.id,
        patch: {
          x: cleanNearZero(middle.x + (shape.x - middle.x) * factor, 0.0005),
          z: cleanNearZero(middle.z + (shape.z - middle.z) * factor, 0.0005),
          elevation: cleanNearZero((shape.elevation ?? 0) + together.min.y + (bottom - together.min.y) * factor - bottom, 0.0005),
        },
      });
      continue;
    }
    const plain = !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
    const eggScaled = plain && isParametricEgg(shape) ? eggScaledPatch(shape, factor) : null;
    const eggOwn = eggScaled ? eggSize(shape) : null;
    const skadisPart = plain && shape.kind === "skadis" ? normalizeSkadisPart(shape.skadisPart) : null;
    const isSkadisHolder = skadisPart === "cup" || skadisPart === "bin";
    const isOpenGrid = skadisPart === "openGrid";
    const scaledDepth = isOpenGrid
      ? shapeDepth(shape)
      : isSkadisHolder
        ? skadisDepthForHolder(skadisHolderDepth(shapeDepth(shape), shape.skadisClearance) * factor, shape.skadisClearance)
        : shapeDepth(shape) * factor;
    const sizes = eggScaled && eggOwn
      ? [Math.max(eggScaled.width!, eggOwn.width * factor), Math.max(eggScaled.depth!, eggOwn.width * factor), Math.max(eggScaled.height!, eggOwn.height * factor)]
      : [shapeWidth(shape) * factor, scaledDepth, shape.height * factor];
    const minSizes = eggOwn ? [eggOwn.width * factor, eggOwn.height * factor] : sizes;
    if (minSizes.some((size) => size < MIN_SIZE)) return { ok: false, reason: "tooSmall", name: displayShapeName(shape) };
    if (sizes.some((size) => size > maxSize(shape) + 1e-9)) return { ok: false, reason: "tooLarge", name: displayShapeName(shape) };
    const own = mode === "each" ? worldBoxOfShapes([shape]) : together;
    const middle = own.getCenter(new THREE.Vector3());
    // The point it grows from: the middle of the box, at its bottom.
    const from = new THREE.Vector3(middle.x, mode === "each" ? bottomOf([shape]) : own.min.y, middle.z);
    const centre = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
    const next = from.clone().add(centre.sub(from).multiplyScalar(factor));
    const height = shape.height * factor;
    const depthFactor = scaledDepth / Math.max(MIN_SIZE, shapeDepth(shape));
    // A GT2 pulley (Discussion #1319) is its teeth and belt width: its box set alone went back to what they make.
    // The bottom stays where the scale puts it, whatever height the belt width then gives.
    const patch = eggScaled
      ? {
          ...eggScaled,
          ...(scaledSlopePatch(shape, { x: factor, z: factor, height: factor }) ?? {}),
          x: cleanNearZero(next.x, 0.0005),
          z: cleanNearZero(next.z, 0.0005),
          elevation: cleanNearZero(next.y - (eggScaled.height ?? height) / 2, 0.0005),
        }
      : withTaperAngles(shape, pulleySizedPatch(shape, {
          ...scaledHorizontalShapePatch(shape, factor, depthFactor),
          ...((shape.kind === "box" || shape.kind === "roundedBox") && shape.boxFrame && shape.boxFrameZ ? { boxFrameZ: shape.boxFrameZ * factor } : {}),
          ...(scaledSlopePatch(shape, { x: factor, z: factor, height: factor }) ?? {}),
          ...(plain ? innerMeasuresScaledPatch(shape, factor) : {}),
          height,
          x: cleanNearZero(next.x, 0.0005),
          z: cleanNearZero(next.z, 0.0005),
          elevation: cleanNearZero(next.y - height / 2, 0.0005),
        }));
    const rebuilt = plain && shape.kind === "cagedLadder" ? cagedLadderScaledPatch(shape, factor)
      : plain && shape.kind === "pipeClamp" ? pipeClampScaledPatch(shape, factor, height)
        : plain && (shape.kind === "skadis" || shape.kind === "gridfinity" || shape.kind === "thread" || shape.kind === "lithophane" || shape.kind === "lithophaneStand") ? canonicalScaledPatch(shape, patch)
          : null;
    if (rebuilt || isSkadisHolder || isOpenGrid || shape.kind === "pulley" || shape.kind === "bearing" || shape.kind === "turningKnob" || shape.kind === "shelfConnector" || shape.kind === "pipeFitting" || (plain && (shape.kind === "egg" || shape.kind === "brick" || shape.kind === "braille" || shape.kind === "latch" || ((shape.kind === "tube" || shape.kind === "ring") && tubeHasActiveBell(shape))))) {
      // Its sizes are not quite the box's times the factor where a setting reached its limit (or, on a clamp, the
      // screws set the least height, or, on a pulley, teeth or belt width snap): the middle stays where the scale puts
      // it, and the bottom is set as the scale says, so a turned one neither floats nor sinks under the plate.
      const nextHeight = rebuilt?.height ?? patch.height ?? height;
      const sized = { ...shape, ...patch, ...(rebuilt ?? {}), elevation: next.y - nextHeight / 2 };
      const bottom = bottomOf([sized]);
      const wanted = from.y + (bottomOf([shape]) - from.y) * factor;
      Object.assign(patch, rebuilt ?? {}, { elevation: cleanNearZero(sized.elevation + wanted - bottom, 0.0005) });
    }
    patches.push({ id: shape.id, patch });
  }
  return { ok: true, patches };
}
