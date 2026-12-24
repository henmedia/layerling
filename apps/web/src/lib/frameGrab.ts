import type * as THREE from "three";
import type { SelectionFrame } from "@/lib/liftGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The selected group that a drag on the empty space between its parts moves (Discussion #3027): one group or bundle,
 * alone and not locked. Several loose parts do not count: after Select all, a drag for a selection box would carry the
 * whole design away.
 */
export function groupDraggedByFrame(shapes: readonly WorkplaneShape[], selectedIds: readonly string[]): WorkplaneShape | null {
  if (selectedIds.length !== 1) return null;
  const shape = shapes.find((entry) => entry.id === selectedIds[0]);
  return shape?.groupedShapes?.length && !shape.locked && !shape.hidden ? shape : null;
}

/**
 * Where a ray leaves the box of the selection frame, or null when it passes by. Seen from above that is the ground
 * between the parts; seen flat it is the far side of the box, not the plate far behind it, so the group stays under
 * the pointer that took hold there.
 */
export function rayLeavesFrame(frame: Pick<SelectionFrame, "center" | "xAxis" | "yAxis" | "zAxis" | "width" | "height" | "depth">, ray: THREE.Ray): THREE.Vector3 | null {
  const toCenter = frame.center.clone().sub(ray.origin);
  let enters = 0;
  let leaves = Number.POSITIVE_INFINITY;
  for (const [axis, size] of [[frame.xAxis, frame.width], [frame.yAxis, frame.height], [frame.zAxis, frame.depth]] as const) {
    const away = axis.dot(toCenter);
    const along = axis.dot(ray.direction);
    const half = size / 2;
    if (Math.abs(along) < 1e-9) {
      if (Math.abs(away) > half) return null;
      continue;
    }
    const near = (away - Math.sign(along) * half) / along;
    const far = (away + Math.sign(along) * half) / along;
    enters = Math.max(enters, near);
    leaves = Math.min(leaves, far);
  }
  if (enters > leaves || !Number.isFinite(leaves)) return null;
  return ray.origin.clone().addScaledVector(ray.direction, leaves);
}
