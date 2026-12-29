import * as THREE from "three";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { FRENCH_CLEAT_DEFAULTS, frenchCleatPlan, normalizeFrenchCleatSettings, type FrenchCleatPiece, type FrenchCleatSettings } from "@/lib/frenchCleat";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { carryShapePivot } from "@/lib/rotationPivot";
import { hasToolName, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape, mirrorSign, withHoleMode } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

/** The cleat's colour: one colour for both rails. */
export const FRENCH_CLEAT_COLOR = "#b07a45";

function asset(kind: ShapeKind) {
  const found = toolbarShapeAssets.find((entry) => entry.kind === kind && entry.id === kind);
  if (!found) throw new Error(`no ${kind} in the shape library`);
  return found;
}

/** A piece of the plan as an ordinary shape on the workplane, a screw hole as a hole. */
function pieceShape(piece: FrenchCleatPiece, settings: FrenchCleatSettings): WorkplaneShape {
  // The Wedge's section stands across its width with the upright side at +x: turned by 90 degrees that side looks to -z.
  const wedge = piece.kind === "wedge";
  const size = { width: wedge ? piece.across : piece.length, depth: wedge ? piece.length : piece.across, height: piece.height };
  const hole = piece.kind === "countersink";
  // The head is at the top of a Countersink: turned over it lies in the large face.
  const screw = hole ? { screwHoleShaft: settings.screwShaft, screwHoleAngle: 90, screwHoleRecess: 0 } : {};
  return canonicalizeShape({
    ...makeShapeFromAsset(asset(piece.kind), { x: piece.x, z: piece.z, elevation: piece.elevation }, { ...size, ...screw }),
    id: createLocalId("french-cleat-part"),
    name: piece.name,
    color: FRENCH_CLEAT_COLOR,
    x: piece.x,
    z: piece.z,
    elevation: piece.elevation,
    ...size,
    size: Math.max(size.width, size.depth),
    ...screw,
    hole,
    rotation: wedge ? 90 : 0,
    ...(hole ? { rotationX: 180 } : {}),
  });
}

/** The cleat's pieces as ordinary shapes with the rail each belongs to, the middle of the whole at the origin. */
export function frenchCleatPieces(settings: FrenchCleatSettings): Array<{ rail: FrenchCleatPiece["rail"]; shape: WorkplaneShape }> {
  const plan = frenchCleatPlan(settings);
  return plan.pieces.map((piece) => ({ rail: piece.rail, shape: pieceShape(piece, plan.settings) }));
}

/** The settings carried by a French cleat, or null for any other shape. */
export function frenchCleatOf(shape: WorkplaneShape | null | undefined): FrenchCleatSettings | null {
  return shape?.frenchCleat ? normalizeFrenchCleatSettings(shape.frenchCleat) : null;
}

/** The name a French cleat is stored under; shown in the person's language (shapeCatalog.ts, displayShapeName). */
const FRENCH_CLEAT_NAME = "French cleat";

/** A French cleat as a new shape, lying on the plate's middle (Discussion #1625): a group of its rails and their screw holes. */
export async function frenchCleatShape(input: FrenchCleatSettings): Promise<WorkplaneShape> {
  const settings = normalizeFrenchCleatSettings(input) ?? FRENCH_CLEAT_DEFAULTS;
  // Grouped as a selection, so that the screw holes are cut. No mesh is imported here, so the triangle limit never applies.
  const { group, failureNotice } = await buildGroupedShapeFromSelection(frenchCleatPieces(settings).map(({ shape }) => shape), Number.POSITIVE_INFINITY);
  if (!group) throw new Error(failureNotice || t("frenchCleat.failed"));
  // One colour, so that each rail is shown and exported as one body instead of its pieces.
  return canonicalizeShape({ ...group, id: createLocalId("french-cleat"), name: FRENCH_CLEAT_NAME, color: FRENCH_CLEAT_COLOR, multicolor: false, groupOperation: "group", frenchCleat: settings, elevation: 0 });
}

/**
 * A French cleat made again with new settings where the old one lay: same id, turn and state. The middle of the face it
 * lies on stays where it was, also on a turned one; a name the person gave is kept.
 */
export async function regeneratedFrenchCleatShape(old: WorkplaneShape, settings: FrenchCleatSettings): Promise<WorkplaneShape> {
  const built = await frenchCleatShape(settings);
  const previous = frenchCleatOf(old);
  const ownName = !hasToolName(old, FRENCH_CLEAT_NAME, t("shape.frenchCleat"));
  let place = { x: old.x, z: old.z, elevation: old.elevation ?? 0 };
  if (previous) {
    // Its height as it stands: the person may have scaled it, and it turns about the middle of that.
    const before = Number.isFinite(old.height) ? old.height : frenchCleatPlan(previous).top;
    const after = frenchCleatPlan(settings).top;
    // A shape turns about its middle, which moves away from the face by half of what the body grows.
    const shift = new THREE.Vector3(0, ((after - before) / 2) * mirrorSign(old.mirrorY), 0).applyEuler(new THREE.Euler(
      THREE.MathUtils.degToRad(old.rotationX ?? 0),
      THREE.MathUtils.degToRad(old.rotation ?? 0),
      THREE.MathUtils.degToRad(old.rotationZ ?? 0),
      "XYZ",
    ));
    place = { x: old.x + shift.x, z: old.z + shift.z, elevation: (old.elevation ?? 0) + before / 2 + shift.y - after / 2 };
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
