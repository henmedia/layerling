import * as THREE from "three";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { carryShapePivot } from "@/lib/rotationPivot";
import { wholeOnThePage } from "@/lib/geometryWorker";
import { hasToolName, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import {
  DEFAULT_STEPPER_MOTOR,
  normalizeStepperMotorSettings,
  STEPPER_MOTOR_LABEL_KEYS,
  STEPPER_MOTOR_NAMES,
  STEPPER_MOTORS,
  stepperMotorSolids,
  stepperSolidsExtent,
  type StepperMotorSettings,
  type StepperSolid,
  type StepperSolidRole,
} from "@/lib/stepperMotors";
import { canonicalizeShape, mirrorSign, withHoleMode } from "@/lib/workplaneShapes";
import type { ShapeKind, SketchProfile, WorkplaneShape } from "@/types/layerling";

/** The parts' colours: aluminium caps round the dark laminations, a white socket; what reaches out in orange, so it shows what it cuts. */
export const STEPPER_PART_COLORS: Record<StepperSolidRole, string> = {
  cap: "#b4b8be",
  core: "#2b2c30",
  metal: "#d5d8dc",
  opening: "#1c1c1e",
  socket: "#f0eee6",
  cable: "#3a3b3f",
  pin: "#d4af37",
  reach: "#e08a3c",
};
const MOTOR_COLOR = STEPPER_PART_COLORS.core;

function asset(kind: ShapeKind) {
  const found = toolbarShapeAssets.find((entry) => entry.kind === kind && entry.id === kind) ?? toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!found) throw new Error(`no ${kind} in the shape library`);
  return found;
}

async function partShape(solid: StepperSolid, toX: (x: number) => number, toZ: (y: number) => number, triangleLimit: number): Promise<WorkplaneShape> {
  const midX = (solid.x0 + solid.x1) / 2;
  const midY = (solid.y0 + solid.y1) / 2;
  const centre = { x: toX(midX), z: toZ(midY), elevation: solid.bottom };
  const size = { width: solid.x1 - solid.x0, depth: solid.y1 - solid.y0, height: solid.top - solid.bottom };
  if (solid.form === "octagon") {
    const w = size.width / 2;
    const d = size.depth / 2;
    const k = solid.corner ?? 0;
    const ring = [[-w + k, -d], [w - k, -d], [w, -d + k], [w, d - k], [w - k, d], [-w + k, d], [-w, d - k], [-w, -d + k]];
    const profile: SketchProfile = {
      points: ring.map(([x, z], index) => ({ id: `motor-${index}`, x, z })),
      segments: ring.map((_, index) => ({ id: `motor-s${index}`, startId: `motor-${index}`, endId: `motor-${(index + 1) % ring.length}`, kind: "line" })),
    };
    return { ...await cadShapeFromSketchProfile(profile, size.height), ...centre };
  }
  if (solid.form === "dshaft") {
    // The flat faces the back, away from the connector, as the drawings show it.
    const flatY = midY - size.depth / 2 + (solid.flat ?? size.depth);
    const cut = 2;
    const round = makeShapeFromAsset(asset("cylinder"), centre, size);
    const flat = makeShapeFromAsset(asset("box"), { x: centre.x, z: toZ(flatY + cut / 2), elevation: solid.bottom - 0.5 }, { width: size.width + 2, depth: cut, height: size.height + 1 });
    const built = await wholeOnThePage(() => buildGroupedShapeFromSelection([round, { ...flat, hole: true }], triangleLimit));
    if (!built.group) throw new Error(built.failureNotice || t("stepperMotor.failed"));
    return { ...built.group, groupOperation: "group" };
  }
  return makeShapeFromAsset(asset(solid.form), centre, size);
}

/** The settings carried by a stepper motor, or null for any other shape. */
export function stepperMotorOf(shape: WorkplaneShape | null | undefined): StepperMotorSettings | null {
  return shape?.stepperMotor ? normalizeStepperMotorSettings(shape.stepperMotor) : null;
}

/**
 * A stepper motor as a new shape, standing on its rear cap with the shaft up: a group of its parts, each its own
 * colour (`stepperMotorSolids`). Every part is a box, a cylinder, a cut cylinder or a sketch body, so the group is exact.
 */
export async function stepperMotorShape(input: StepperMotorSettings, triangleLimit: number): Promise<WorkplaneShape> {
  const settings = normalizeStepperMotorSettings(input) ?? { motor: DEFAULT_STEPPER_MOTOR, clearance: 0 };
  const solids = stepperMotorSolids(settings);
  const extent = stepperSolidsExtent(solids);
  const midX = (extent.minX + extent.maxX) / 2;
  const midY = (extent.minY + extent.maxY) / 2;
  const toX = (x: number) => x - midX;
  const toZ = (y: number) => midY - y;
  const parts = await Promise.all(solids.map(async (solid) => canonicalizeShape({
    ...await partShape(solid, toX, toZ, triangleLimit),
    id: createLocalId("motor-part"),
    name: solid.name,
    color: STEPPER_PART_COLORS[solid.role],
    hole: false,
  })));
  const group = groupedShape(parts);
  if (!group) throw new Error(t("stepperMotor.failed"));
  return canonicalizeShape({
    ...group,
    id: createLocalId("motor"),
    name: STEPPER_MOTOR_NAMES[settings.motor],
    color: MOTOR_COLOR,
    groupOperation: "group",
    multicolor: true,
    stepperMotor: settings,
    elevation: 0,
  });
}

/** Where the shaft's axis meets the mounting face, seen from the middle of the group's box, which moves when a reach changes. */
function motorAnchor(settings: StepperMotorSettings) {
  const extent = stepperSolidsExtent(stepperMotorSolids(settings));
  const height = extent.top - extent.bottom;
  const face = STEPPER_MOTORS[settings.motor].length;
  return {
    anchor: new THREE.Vector3(-(extent.minX + extent.maxX) / 2, face - extent.bottom - height / 2, (extent.minY + extent.maxY) / 2),
    width: extent.maxX - extent.minX, height, depth: extent.maxY - extent.minY,
  };
}

/**
 * A motor made again with new settings where the old one stood: same id, turn and state. Its mounting face, and with it
 * the four screw holes and the shaft's axis, never moves, also when a longer or shorter motor takes its place: they all
 * fit the same mount. Only a motor standing free on the plate keeps standing on it.
 */
export async function regeneratedStepperMotorShape(old: WorkplaneShape, settings: StepperMotorSettings, triangleLimit: number): Promise<WorkplaneShape> {
  const built = await stepperMotorShape(settings, triangleLimit);
  const previous = stepperMotorOf(old);
  const next = normalizeStepperMotorSettings(settings);
  const ownName = previous ? !hasToolName(old, STEPPER_MOTOR_NAMES[previous.motor], t(STEPPER_MOTOR_LABEL_KEYS[previous.motor])) : true;
  let place = { x: old.x, z: old.z, elevation: old.elevation ?? 0 };
  if (previous && next) {
    const before = motorAnchor(previous);
    const after = motorAnchor(next);
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      THREE.MathUtils.degToRad(old.rotationX ?? 0),
      THREE.MathUtils.degToRad(old.rotation ?? 0),
      THREE.MathUtils.degToRad(old.rotationZ ?? 0),
      "XYZ",
    ));
    // A motor somebody stretched has its mounting face where the stretching took it.
    const stretch = new THREE.Vector3(old.width / before.width, old.height / before.height, old.depth / before.depth);
    const shift = before.anchor.clone().multiply(stretch).sub(after.anchor)
      .multiply(new THREE.Vector3(mirrorSign(old.mirrorX), mirrorSign(old.mirrorY), mirrorSign(old.mirrorZ)))
      .applyQuaternion(turn);
    const middleHeight = (old.elevation ?? 0) + old.height / 2 + shift.y;
    place = { x: old.x + shift.x, z: old.z + shift.z, elevation: middleHeight - after.height / 2 };
    const upright = !old.rotationX && !old.rotationZ && !old.mirrorY;
    // It stands on the plate with its lowest point, as it is placed, or with the rear cap, the clearance below the plate.
    const rear = (old.elevation ?? 0) - stepperSolidsExtent(stepperMotorSolids(previous)).bottom * stretch.y;
    if (previous.motor !== next.motor && upright) {
      if (Math.abs(old.elevation ?? 0) < 0.01) place.elevation = 0;
      else if (Math.abs(rear) < 0.01) place.elevation = stepperSolidsExtent(stepperMotorSolids(next)).bottom;
    }
  }
  const placed = {
    ...built,
    id: old.id,
    name: ownName ? old.name : built.name,
    ...(old.multicolor === false ? { color: old.color } : {}),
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
