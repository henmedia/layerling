import * as THREE from "three";
import { DRAWER_CABINET_DEFAULTS, drawerCabinetPlan, normalizeDrawerCabinetSettings, type DrawerCabinetBody, type DrawerCabinetPiece, type DrawerCabinetSettings } from "@/lib/drawerCabinet";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { carryShapePivot } from "@/lib/rotationPivot";
import { hasToolName, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, mirrorSign, withHoleMode } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

/** The cabinet's colour: one colour for all its parts. */
export const DRAWER_CABINET_COLOR = "#4f8a8b";

function asset(kind: ShapeKind) {
  const found = toolbarShapeAssets.find((entry) => entry.kind === kind && entry.id === kind);
  if (!found) throw new Error(`no ${kind} in the shape library`);
  return found;
}

/** A piece of a part as an ordinary shape on the workplane, a groove as a hole. */
function pieceShape(piece: DrawerCabinetPiece): WorkplaneShape {
  // The Wedge's section stands across its width with the upright side at +x.
  const across = piece.faces === "-z";
  const size = { width: across ? piece.depth : piece.width, depth: across ? piece.width : piece.depth, height: piece.height };
  // Turned over about x, a wedge that hangs under its flat side changes front and back as well.
  const rotation = piece.faces === "-x" ? 180 : across ? (piece.hanging ? -90 : 90) : 0;
  const place = { x: piece.x, z: piece.z, elevation: piece.elevation };
  return canonicalizeShape({
    ...makeShapeFromAsset(asset(piece.kind), place, size),
    id: createLocalId("drawer-cabinet-piece"),
    color: DRAWER_CABINET_COLOR,
    ...place,
    ...size,
    size: Math.max(size.width, size.depth),
    hole: piece.hole,
    rotation,
    ...(piece.hanging ? { rotationX: 180 } : {}),
  });
}

/** The pieces of one part as ordinary shapes, lying as it is printed, its middle at the origin. */
export function drawerCabinetPieces(body: DrawerCabinetBody): WorkplaneShape[] {
  return body.pieces.map(pieceShape);
}

/** Shapes grouped as a selection is, so that the holes among them are cut. */
async function grouped(shapes: WorkplaneShape[]): Promise<WorkplaneShape> {
  // No mesh is imported here, so the triangle limit never applies.
  const { group, failureNotice } = await buildGroupedShapeFromSelection(shapes, Number.POSITIVE_INFINITY);
  if (!group) throw new Error(failureNotice || t("drawerCabinet.failed"));
  // One colour, so that each part is shown and exported as one body instead of its pieces.
  return { ...group, color: DRAWER_CABINET_COLOR, multicolor: false, groupOperation: "group" };
}

/** The settings carried by a drawer cabinet, or null for any other shape. */
export function drawerCabinetOf(shape: WorkplaneShape | null | undefined): DrawerCabinetSettings | null {
  return shape?.drawerCabinet ? normalizeDrawerCabinetSettings(shape.drawerCabinet) : null;
}

/** The name a drawer cabinet is stored under; shown in the person's language (shapeCatalog.ts, displayShapeName). */
const DRAWER_CABINET_NAME = "Drawer cabinet";

/**
 * A drawer cabinet as a new shape on the plate's middle (Discussion #3322): a group of its parts, each a group of its
 * own with its grooves cut, so that ungrouping gives the named parts.
 */
export async function drawerCabinetShape(input: DrawerCabinetSettings): Promise<WorkplaneShape> {
  const { settings, bodies, places } = drawerCabinetPlan(input);
  const made: WorkplaneShape[] = [];
  for (const body of bodies) {
    const shapes = drawerCabinetPieces(body);
    made.push(canonicalizeShape({ ...(shapes.length > 1 ? await grouped(shapes) : shapes[0]), name: body.name }));
  }
  const parts = places.map((place, index) => {
    const part = cloneWorkplaneShapeTreeWithFreshIds(made[place.body], String(index));
    return canonicalizeShape({
      ...part,
      x: place.x,
      z: place.z,
      // A shape turns about its middle, so its height before the turn gives its bottom.
      elevation: place.y - bodies[place.body].height / 2,
      rotationX: place.rotationX,
      rotationZ: place.rotationZ,
    });
  });
  const whole = parts.length > 1 ? await grouped(parts) : parts[0];
  return canonicalizeShape({ ...whole, id: createLocalId("drawer-cabinet"), name: DRAWER_CABINET_NAME, drawerCabinet: settings, elevation: 0 });
}

/**
 * A drawer cabinet made again with new settings where the old one lay: same id, turn and state. The middle of the face
 * it lies on stays where it was, also on a turned one; a name the person gave is kept.
 */
export async function regeneratedDrawerCabinetShape(old: WorkplaneShape, settings: DrawerCabinetSettings): Promise<WorkplaneShape> {
  const built = await drawerCabinetShape(settings);
  const previous = drawerCabinetOf(old);
  const ownName = !hasToolName(old, DRAWER_CABINET_NAME, t("shape.drawerCabinet"));
  let place = { x: old.x, z: old.z, elevation: old.elevation ?? 0 };
  if (previous) {
    // Its height as it stands: the person may have scaled it, and it turns about the middle of that.
    const before = Number.isFinite(old.height) ? old.height : drawerCabinetPlan(previous).height;
    const after = drawerCabinetPlan(settings).height;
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
