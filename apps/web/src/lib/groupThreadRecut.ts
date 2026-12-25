import * as THREE from "three";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { localGroupBounds } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { groupLinksOf, groupMarksOf } from "@/lib/groupMarks";
import { groupedContentScale, groupKeepsPartsOnResize } from "@/lib/groupScale";
import { withListFolder } from "@/lib/listFolders";
import { canPaintShape } from "@/lib/paint";
import { withRebasedPaint } from "@/lib/paintMesh";
import { carryShapePivot } from "@/lib/rotationPivot";
import { withNameOf } from "@/lib/shapeCatalog";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { mirrorSign, shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** A group stretched by less than this along every axis counts as its own size. */
const STRETCH_TOLERANCE = 1e-6;

function holdsThread(parts: readonly WorkplaneShape[]): boolean {
  return parts.some((part) => part.kind === "thread" || Boolean(part.groupedShapes?.length && holdsThread(part.groupedShapes)));
}

/**
 * A group with a thread in it that has been resized (Discussion #1066). A group with a hole is cut into one body when
 * it is made, and resizing only stretches that body, the thread's turns and tapped holes with it; such a group is
 * cut again from its parts, the thread round and at its chosen size. A locked
 * group stays as it is, and one with edges, a texture or a taper, twist or lean on it keeps them rather than losing
 * them to a new cut.
 */
export function groupNeedsThreadRecut(shape: WorkplaneShape): boolean {
  const parts = shape.groupedShapes;
  // Only a plain group is cut as Group cuts it; an intersection, a hull or a loft is made another way.
  if (!parts?.length || (shape.groupOperation && shape.groupOperation !== "group") || shape.locked) return false;
  if (shape.edgeTreatments?.length || shape.surfaceTexture || shapeHasShapeDeform(shape) || shape.cylinderWrap) return false;
  // A group that keeps its holes and small parts is built again from its parts anyway, its threads as chosen (#526).
  if (groupKeepsPartsOnResize(shape)) return false;
  if (!holdsThread(parts)) return false;
  const stretch = groupedContentScale(shape, localGroupBounds(parts));
  return stretch.some((value) => Math.abs(value - 1) > STRETCH_TOLERANCE);
}

/**
 * What the group should be cut again from: its parts as Ungroup gives them, in the group's own unturned frame - except
 * that a thread keeps everything it was given, so an M6 stays an M6. It moves with the stretch and its length follows
 * it, so a tapped hole through a plate that grows thicker still goes through.
 */
export function threadRecutParts(shape: WorkplaneShape): WorkplaneShape[] {
  const children = shape.groupedShapes ?? [];
  // Shown: a hidden group's parts would come back hidden and be left out of the cut, and the group lost its body.
  const restored = restoreGroupedChildren({ ...shape, hidden: false, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false });
  return restored.map((part, index) => threadAsChosen(part, children[index]));
}

/**
 * The group cut again from its parts, a stretched group with a thread inside it first (its tapped hole would otherwise
 * go into the new cut stretched as it is), and put where the old one stood. Null when a cut could not be made.
 */
export async function threadRecutGroup(
  shape: WorkplaneShape,
  build: (parts: WorkplaneShape[]) => Promise<{ group: WorkplaneShape | null }>,
): Promise<WorkplaneShape | null> {
  const parts = threadRecutParts(shape);
  for (let index = 0; index < parts.length; index += 1) {
    if (!groupNeedsThreadRecut(parts[index])) continue;
    const inner = await threadRecutGroup(parts[index], build);
    if (inner) parts[index] = inner;
  }
  const result = await build(parts);
  return result.group ? placeRecutGroup(result.group, shape) : null;
}

/**
 * A thread of a group as Ungroup gives it (`part`), with everything it was given in the group (`original`) back:
 * Ungroup also scales the thread's depth, chamfers and head with the stretch; here all of it stays as it was
 * chosen, and only its place, turn and length come from `part`. Any other part comes back as it is.
 */
export function threadAsChosen(part: WorkplaneShape, original: WorkplaneShape | undefined): WorkplaneShape {
  if (part.kind !== "thread" || original?.kind !== "thread") return part;
  return {
    ...original,
    id: part.id,
    x: part.x,
    z: part.z,
    elevation: part.elevation,
    height: part.height,
    rotation: part.rotation,
    rotationX: part.rotationX,
    rotationZ: part.rotationZ,
    mirrorX: part.mirrorX,
    mirrorY: part.mirrorY,
    mirrorZ: part.mirrorZ,
  };
}

/**
 * The group cut again, put where the old one stood: the same object (id, name, colour and its other settings), turned
 * and mirrored as it was. The parts were laid out round the old group's middle; where the new cut's middle lies off it
 * (a thread that kept its size at one side), that offset turns and mirrors with the group, so every part stays put.
 */
export function placeRecutGroup(recut: WorkplaneShape, original: WorkplaneShape): WorkplaneShape {
  const middle = new THREE.Vector3(original.x, (original.elevation ?? 0) + original.height / 2, original.z);
  const offset = new THREE.Vector3(
    (recut.x - original.x) * mirrorSign(original.mirrorX),
    ((recut.elevation ?? 0) + recut.height / 2 - middle.y) * mirrorSign(original.mirrorY),
    (recut.z - original.z) * mirrorSign(original.mirrorZ),
  ).applyQuaternion(quaternionForShape(original));
  const placed: WorkplaneShape = {
    ...withNameOf(original, recut),
    id: original.id,
    color: original.color,
    hole: original.hole,
    transparent: original.transparent,
    hidden: original.hidden,
    groupOperation: original.groupOperation,
    ...multicolorChoiceOf(original),
    groupResize: original.groupResize,
    // Pinned sizes stay on the group cut again (Discussions #2458, #2464).
    pinnedSizes: original.pinnedSizes,
    pinnedSelections: original.pinnedSelections,
    edgeResizeMode: original.edgeResizeMode,
    formulas: original.formulas,
    supportRibFor: original.supportRibFor,
    breakawayBase: original.breakawayBase,
    stencilBridge: original.stencilBridge,
    ...groupMarksOf(original),
    // A lid, an insert, a mold part, a vase or Gridfinity accessory keeps its link, and the finish its look, as Done in
    // an opened group keeps them (Antigravity round 30).
    ...groupLinksOf(original, original.groupedShapes?.length ?? 0),
    rotationPivot: undefined,
    rotation: original.rotation,
    rotationX: original.rotationX,
    rotationZ: original.rotationZ,
    mirrorX: original.mirrorX,
    mirrorY: original.mirrorY,
    mirrorZ: original.mirrorZ,
    x: middle.x + offset.x,
    z: middle.z + offset.z,
    elevation: middle.y + offset.y - recut.height / 2,
  };
  // Paint lay on the old body, where it stays in the world (as Done after opening a group carries it).
  const painted = original.paint?.length && canPaintShape(placed) ? withRebasedPaint(original, placed) : placed;
  // It stays in its folder of the object list and keeps shapeLock / texture mask / keep-shape zone flags.
  return carryShapePivot(original, withListFolder(carryPreservedShapeMetadata(original, painted), original.listFolder));
}
