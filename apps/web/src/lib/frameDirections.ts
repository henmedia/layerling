import * as THREE from "three";
import { quaternionForShape } from "@/lib/geometryRotation";
import type { SelectionFrame } from "@/lib/liftGeometry";
import { measureRuns, orientedMeasures, type MeasureField } from "@/lib/orientedMeasures";
import type { PlacementWorkplane } from "@/lib/placementWorkplaneFrame";

/** The size field in the panel, by the direction it runs in there, for each measure of the box the handles stand on. */
export type FrameSizeFields = Record<"width" | "depth" | "height", MeasureField>;

/** A box along the axes of the scene, as round several bodies: width runs along X, depth along Y, where the Length is. */
export const PLAIN_SIZE_FIELDS: FrameSizeFields = { width: "width", depth: "length", height: "height" };

/** How close to an axis counts as on it: about 0.8 degrees, as for the size fields (orientedMeasures.ts). */
const ALIGNED = 1 - 1e-4;

/**
 * The field that holds the measure each handle changes (Discussion #3013). The handles stand along the body's own sides,
 * the fields are named by the direction they run in: on a box turned by 90° about the upright the handles along its own
 * width change what is called Length there. So the way goes over the body's own measure: which one runs along this side of
 * the box, and by which direction the panel knows it.
 */
export function frameSizeFields(frame: Pick<SelectionFrame, "singleShape" | "xAxis" | "yAxis" | "zAxis">): FrameSizeFields {
  const shape = frame.singleShape;
  if (!shape) return PLAIN_SIZE_FIELDS;
  const quaternion = quaternionForShape(shape);
  const oriented = orientedMeasures(shape);
  const own: Array<{ field: MeasureField; axis: THREE.Vector3 }> = [
    { field: "width", axis: new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion) },
    { field: "height", axis: new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion) },
    { field: "length", axis: new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion) },
  ];
  const fieldAlong = (axis: THREE.Vector3): MeasureField | null => {
    const direction = axis.clone().normalize();
    const match = own.find((entry) => Math.abs(entry.axis.dot(direction)) > 0.999);
    return match ? measureRuns(match.field, oriented)[0] : null;
  };
  const width = fieldAlong(frame.xAxis);
  const depth = fieldAlong(frame.zAxis);
  const height = fieldAlong(frame.yAxis);
  return width && depth && height ? { width, depth, height } : PLAIN_SIZE_FIELDS;
}

/**
 * Whether the box of the handles stands turned by 90° on the workplane: its width then runs along Y and its depth along
 * X, and their handles and numbers take the colour of that direction, as the arrows beside them have it.
 */
export function frameQuarterTurned(frame: Pick<SelectionFrame, "xAxis" | "yAxis">, workplane: Pick<PlacementWorkplane, "normal" | "zAxis">): boolean {
  const along = (axis: THREE.Vector3, other: PlacementWorkplane["normal"]) =>
    Math.abs(axis.clone().normalize().dot(new THREE.Vector3(other.x, other.y, other.z).normalize())) > ALIGNED;
  return along(frame.yAxis, workplane.normal) && along(frame.xAxis, workplane.zAxis);
}
