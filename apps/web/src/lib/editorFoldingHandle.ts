import * as THREE from "three";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { groupedShape } from "@/lib/editorBooleans";
import { FOLDING_HANDLE_DEFAULTS, foldingHandlePlan, normalizeFoldingHandleSettings, type FoldingHandlePart, type FoldingHandleSettings } from "@/lib/foldingHandle";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { hasToolName, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, mirrorSign, withHoleMode } from "@/lib/workplaneShapes";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { carryShapePivot } from "@/lib/rotationPivot";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

/** The handle's colour: one colour for all its parts, as it is printed in one go. */
export const FOLDING_HANDLE_COLOR = "#3d7fbf";

function asset(kind: ShapeKind) {
  const found = toolbarShapeAssets.find((entry) => entry.kind === kind && entry.id === kind) ?? toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!found) throw new Error(`no ${kind} in the shape library`);
  return found;
}

/** A part of the plan as an ordinary shape on the workplane: x across, z along, its middle where the plan says. */
function partShape(part: FoldingHandlePart): WorkplaneShape {
  const shape = makeShapeFromAsset(asset(part.kind), { x: part.x, z: part.z, elevation: part.elevation }, { width: part.width, depth: part.depth, height: part.height });
  return canonicalizeShape({
    ...shape,
    id: createLocalId("folding-handle-part"),
    name: part.name,
    color: FOLDING_HANDLE_COLOR,
    hole: false,
    x: part.x,
    z: part.z,
    elevation: part.elevation,
    width: part.width,
    depth: part.depth,
    height: part.height,
    size: Math.max(part.width, part.depth),
    rotation: 0,
    ...(part.rotationZ ? { rotationZ: part.rotationZ } : {}),
    ...(part.kind === "tube" ? { bevel: part.wall } : {}),
  });
}

/** The handle's parts as ordinary shapes with their role, the middle of the whole handle at the origin. */
export function foldingHandleParts(settings: FoldingHandleSettings): Array<{ role: FoldingHandlePart["role"]; shape: WorkplaneShape }> {
  const plan = foldingHandlePlan(settings);
  const midZ = (plan.minZ + plan.maxZ) / 2;
  return plan.parts.map((part) => ({ role: part.role, shape: partShape({ ...part, z: part.z - midZ }) }));
}

/** The settings carried by a folding handle, or null for any other shape. */
export function foldingHandleOf(shape: WorkplaneShape | null | undefined): FoldingHandleSettings | null {
  return shape?.foldingHandle ? normalizeFoldingHandleSettings(shape.foldingHandle) : null;
}

/** The name a folding handle is stored under; shown in the person's language (shapeCatalog.ts, displayShapeName). */
const FOLDING_HANDLE_NAME = "Folding handle";

/**
 * A folding handle as a new shape, standing on the plate's middle (Discussion #1897): a group of its handle, lugs and
 * pins, and for a recessed one its tray, all boxes, lying cylinders and lying tubes, so the group is an exact body.
 * The handle's middle is at the origin; the pins' axis lies along x.
 */
export function foldingHandleShape(input: FoldingHandleSettings): WorkplaneShape {
  const settings = normalizeFoldingHandleSettings(input) ?? FOLDING_HANDLE_DEFAULTS;
  const group = groupedShape(foldingHandleParts(settings).map(({ shape }) => shape));
  if (!group) throw new Error(t("foldingHandle.failed"));
  return canonicalizeShape({ ...group, id: createLocalId("folding-handle"), name: FOLDING_HANDLE_NAME, color: FOLDING_HANDLE_COLOR, groupOperation: "group", foldingHandle: settings, elevation: 0 });
}

/**
 * A folding handle made again with new settings where the old one stood: same id, turn and state. The pins' axis
 * stays where it was, so the handle grows round its hinge; a name the person gave is kept.
 */
export function regeneratedFoldingHandleShape(old: WorkplaneShape, settings: FoldingHandleSettings): WorkplaneShape {
  const built = foldingHandleShape(settings);
  const previous = foldingHandleOf(old);
  const next = normalizeFoldingHandleSettings(settings) ?? FOLDING_HANDLE_DEFAULTS;
  const ownName = !hasToolName(old, FOLDING_HANDLE_NAME, t("shape.foldingHandle"));
  let place = { x: old.x, z: old.z, elevation: old.elevation ?? 0 };
  if (previous) {
    // The axis's place in each group, from the group's middle: the bottom stays on what the handle stands on.
    const anchor = (value: FoldingHandleSettings) => {
      const plan = foldingHandlePlan(value);
      return new THREE.Vector3(0, -plan.top / 2, -(plan.minZ + plan.maxZ) / 2);
    };
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      THREE.MathUtils.degToRad(old.rotationX ?? 0),
      THREE.MathUtils.degToRad(old.rotation ?? 0),
      THREE.MathUtils.degToRad(old.rotationZ ?? 0),
      "XYZ",
    ));
    const before = anchor(previous);
    const after = anchor(next);
    const shift = before.clone().sub(after)
      // A mirrored one keeps its mirror, and the anchor's offset mirrors with it (Antigravity round 25).
      .multiply(new THREE.Vector3(mirrorSign(old.mirrorX), mirrorSign(old.mirrorY), mirrorSign(old.mirrorZ)))
      .applyQuaternion(turn);
    const middleHeight = (old.elevation ?? 0) + foldingHandlePlan(previous).top / 2 + shift.y;
    place = { x: old.x + shift.x, z: old.z + shift.z, elevation: middleHeight - foldingHandlePlan(next).top / 2 };
  }
  const placed = {
    ...built,
    id: old.id,
    name: ownName ? old.name : built.name,
    color: old.color,
    ...(old.multicolor !== undefined ? multicolorChoiceOf(old) : {}),
    ...place,
    rotation: old.rotation,
    rotationX: old.rotationX,
    rotationZ: old.rotationZ,
    mirrorX: old.mirrorX,
    mirrorY: old.mirrorY,
    mirrorZ: old.mirrorZ,
    hole: old.hole,
    locked: old.locked,
    hidden: old.hidden,
    pinnedSizes: old.pinnedSizes,
    pinnedSelections: old.pinnedSelections,
    ...(old.formulas ? { formulas: old.formulas } : {}),
  };
  return canonicalizeShape(carryShapePivot(old, carryPreservedShapeMetadata(old, old.hole ? withHoleMode(placed, true) : placed)));
}
