import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { cleanWorkplaneNumber as clean, horizontalPlacementWorkplane, type PlacementPoint, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";

// The frame as it is kept with a design, in plain numbers (the start page reads it without three.js).
export {
  horizontalPlacementWorkplane,
  normalizePlacementWorkplane,
  placementWorkplaneFingerprint,
  placementWorkplaneFromSurface,
  placementWorkplaneIsBase,
  type PlacementPoint,
  type PlacementWorkplane,
} from "@/lib/placementWorkplaneFrame";

/**
 * The plane a revolve sketch is drawn on, seen from the front (#525): x across, the height up, through the origin, where the axis stands.
 * The other bodies are shown projected onto it - their side view, in the same view as the profile - instead of their outline from above.
 */
export const REVOLVE_REFERENCE_WORKPLANE: PlacementWorkplane = {
  origin: { x: 0, y: 0, z: 0 },
  normal: { x: 0, y: 0, z: -1 },
  xAxis: { x: 1, y: 0, z: 0 },
  zAxis: { x: 0, y: -1, z: 0 },
};

/**
 * The front reference plane for an upright revolve sketch, centred on the body's axis in x/z while keeping the ground
 * at y = 0 (Discussion #2344): when a revolved body has been moved (for instance after combining designs), the other
 * bodies are projected relative to its axis instead of the world origin.
 */
export function revolveReferenceWorkplaneFor(axis?: { x: number; z: number } | null): PlacementWorkplane {
  if (!axis || (Math.abs(axis.x) < 1e-9 && Math.abs(axis.z) < 1e-9)) return REVOLVE_REFERENCE_WORKPLANE;
  return {
    ...REVOLVE_REFERENCE_WORKPLANE,
    origin: { x: axis.x, y: 0, z: axis.z },
  };
}
/**
 * Whether a revolved body stands with its axis upright (#525). Such a body was drawn on a horizontal plane, and when its
 * sketch is opened again to edit it, the other bodies are shown from the front like while drawing it. The workplane the
 * edit starts from is the body's own foot, at the height it stands at, which is no longer the base plate - so the plate
 * alone cannot tell the two cases apart.
 */
export function revolveBodyStandsUpright(shape: Pick<WorkplaneShape, "rotation" | "rotationX" | "rotationZ">): boolean {
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
    "XYZ",
  ));
  return new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion).y > 1 - 1e-6;
}

function vector(point: PlacementPoint) {
  return new THREE.Vector3(point.x, point.y, point.z);
}

function point(value: THREE.Vector3): PlacementPoint {
  return {
    x: value.x === 0 ? 0 : value.x,
    y: value.y === 0 ? 0 : value.y,
    z: value.z === 0 ? 0 : value.z,
  };
}

export function snapPlacementWorkplaneOrigin(
  workplane: PlacementWorkplane,
  step: number,
  referenceOrigin: PlacementPoint = { x: 0, y: 0, z: 0 },
): PlacementWorkplane {
  if (!Number.isFinite(step) || step <= 0) return workplane;

  const normal = vector(workplane.normal);
  const xAxis = vector(workplane.xAxis);
  const zAxis = vector(workplane.zAxis);
  const origin = vector(workplane.origin);
  const reference = vector(referenceOrigin);
  const anchor = reference.clone().addScaledVector(
    normal,
    origin.clone().sub(reference).dot(normal),
  );
  const offset = origin.clone().sub(anchor);
  const snappedOrigin = anchor
    .addScaledVector(xAxis, Math.round(offset.dot(xAxis) / step) * step)
    .addScaledVector(zAxis, Math.round(offset.dot(zAxis) / step) * step);

  return {
    ...workplane,
    origin: point(snappedOrigin),
  };
}

export function placementWorkplaneQuaternion(workplane: PlacementWorkplane) {
  const basis = new THREE.Matrix4().makeBasis(
    vector(workplane.xAxis),
    vector(workplane.normal),
    vector(workplane.zAxis),
  );
  return new THREE.Quaternion().setFromRotationMatrix(basis).normalize();
}

export function placementWorkplaneCoordinates(workplane: PlacementWorkplane, worldPoint: PlacementPoint) {
  // In plain numbers: this runs for every corner of every body when a sketch opens.
  const { origin, xAxis, normal, zAxis } = workplane;
  const dx = worldPoint.x - origin.x;
  const dy = worldPoint.y - origin.y;
  const dz = worldPoint.z - origin.z;
  return {
    x: dx * xAxis.x + dy * xAxis.y + dz * xAxis.z,
    y: dx * normal.x + dy * normal.y + dz * normal.z,
    z: dx * zAxis.x + dy * zAxis.y + dz * zAxis.z,
  };
}

/** How far a point lies above the workplane: the `y` of `placementWorkplaneCoordinates`, alone. */
export function placementWorkplaneHeight(workplane: PlacementWorkplane, x: number, y: number, z: number) {
  const { origin, normal } = workplane;
  return (x - origin.x) * normal.x + (y - origin.y) * normal.y + (z - origin.z) * normal.z;
}

/** A view tilted less than this towards the workplane sees it edge-on (#1744), as the sine of the angle. */
export const EDGE_ON_WORKPLANE_SINE = Math.sin(THREE.MathUtils.degToRad(8));

/**
 * Where the pointer drags on a workplane seen edge-on (#1744), as from the front with the plate level:
 * the pointer's ray meets an upright plane through the workplane's origin that faces the camera, and
 * that point is brought straight down onto the workplane. So a part follows the pointer along the
 * axis that shows and keeps its depth, where the ray itself would miss the workplane or meet it far
 * behind. Null when the view is not edge-on; then the ray meets the workplane itself.
 * What is newly set down has no depth to keep: with `through`, what is being looked at, the upright plane goes
 * through that instead, or it stood behind the camera or on the first plate while another one was in view.
 */
export function edgeOnWorkplanePoint(workplane: PlacementWorkplane, ray: THREE.Ray, viewDirection: THREE.Vector3, through?: THREE.Vector3): THREE.Vector3 | null {
  const normal = vector(workplane.normal).normalize();
  const view = viewDirection.clone().normalize();
  if (Math.abs(view.dot(normal)) >= EDGE_ON_WORKPLANE_SINE) return null;
  const facing = view.projectOnPlane(normal);
  if (facing.lengthSq() < 1e-9) return null;
  const origin = vector(workplane.origin);
  const hit = ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(facing.normalize(), through ?? origin), new THREE.Vector3());
  if (!hit) return null;
  return hit.addScaledVector(normal, -normal.dot(hit.clone().sub(origin)));
}

export function placementWorkplanePoint(workplane: PlacementWorkplane, x: number, z: number): PlacementPoint {
  const world = vector(workplane.origin)
    .addScaledVector(vector(workplane.xAxis), x)
    .addScaledVector(vector(workplane.zAxis), z);
  return point(world);
}

export function placementPatchForNewShape(
  shape: Pick<WorkplaneShape, "height"> & Partial<Pick<WorkplaneShape, "depth">>,
  workplane: PlacementWorkplane,
  basePoint: PlacementPoint = workplane.origin,
  /** Sunk into the face: the top of the shape on the point, the body below it, not the foot on it (#940). */
  sunk = false,
  /**
   * A turn about the shape's own X axis before it is set on the workplane, in degrees: the roof (#1931) is the
   * three-sided polygon laid on one flat side. Its foot is then its depth, not its height, below the middle.
   */
  turnX = 0,
): Pick<WorkplaneShape, "x" | "z" | "elevation" | "rotation" | "rotationX" | "rotationZ"> {
  const turn = THREE.MathUtils.degToRad(turnX);
  const quaternion = placementWorkplaneQuaternion(workplane).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), turn));
  const euler = new THREE.Euler().setFromQuaternion(quaternion, "XYZ");
  // How far the turned shape reaches along the workplane's normal, from its middle to its foot.
  const reach = turnX === 0 ? shape.height / 2 : (Math.abs(Math.cos(turn)) * shape.height + Math.abs(Math.sin(turn)) * (shape.depth ?? shape.height)) / 2;
  const center = vector(basePoint).addScaledVector(vector(workplane.normal), sunk ? -reach : reach);
  return {
    x: clean(center.x),
    z: clean(center.z),
    elevation: clean(center.y - shape.height / 2),
    rotation: clean(THREE.MathUtils.radToDeg(euler.y)),
    rotationX: clean(THREE.MathUtils.radToDeg(euler.x)),
    rotationZ: clean(THREE.MathUtils.radToDeg(euler.z)),
  };
}

/**
 * placementPatchForNewShape for a shape asked for on the base plate at a height and with a turn of the caller's
 * own (MCP create_shape with elevation or rotation): it lies in its rest turn (`turnX`, the roof's) with its
 * foot at `elevation` and its middle over `at`, then is tilted about the plate's Z axis by `rotationZ` and
 * turned about the upright by `rotation`, both through its middle. With `turnX` 0 the angles come back as given.
 */
export function restingPatchWithOwnTurn(
  shape: Pick<WorkplaneShape, "height"> & Partial<Pick<WorkplaneShape, "depth">>,
  at: { x: number; z: number },
  elevation: number,
  turnX: number,
  rotation = 0,
  rotationZ = 0,
): Pick<WorkplaneShape, "x" | "z" | "elevation" | "rotation" | "rotationX" | "rotationZ"> {
  const laid = placementPatchForNewShape(shape, horizontalPlacementWorkplane(elevation), { x: at.x, y: elevation, z: at.z }, false, turnX);
  const radians = THREE.MathUtils.degToRad;
  const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(radians(laid.rotationX ?? 0), radians(laid.rotation), radians(laid.rotationZ ?? 0), "XYZ"));
  // The caller's turn comes after the rest turn, so it is about the plate's axes, not the lying shape's own.
  const own = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, radians(rotation), radians(rotationZ), "XYZ"));
  const euler = new THREE.Euler().setFromQuaternion(own.multiply(rest), "XYZ");
  return {
    ...laid,
    rotation: clean(THREE.MathUtils.radToDeg(euler.y)),
    rotationX: clean(THREE.MathUtils.radToDeg(euler.x)),
    rotationZ: clean(THREE.MathUtils.radToDeg(euler.z)),
  };
}

export function translationToWorkplane(
  workplane: PlacementWorkplane,
  worldVertices: PlacementPoint[],
  /** The top of the shape goes to the workplane, below it, in place of the base on it (#940). */
  top = false,
): PlacementPoint {
  return translationToWorkplaneOfPoints(workplane, (visit) => worldVertices.forEach((vertex) => visit(vertex.x, vertex.y, vertex.z)), top);
}

/**
 * translationToWorkplane for corners that are handed over one after the other (`each` calls `visit` for every one),
 * so a large mesh need not become a list of points first: three million of them for a million triangles.
 */
export function translationToWorkplaneOfPoints(
  workplane: PlacementWorkplane,
  each: (visit: (x: number, y: number, z: number) => void) => void,
  top = false,
): PlacementPoint {
  const { origin } = workplane;
  const normal = vector(workplane.normal);
  let distance = top ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
  let seen = false;
  each((x, y, z) => {
    seen = true;
    // The numbers a vector's sub and dot give.
    const reached = (x - origin.x) * normal.x + (y - origin.y) * normal.y + (z - origin.z) * normal.z;
    distance = top ? Math.max(distance, reached) : Math.min(distance, reached);
  });
  if (!seen) return { x: 0, y: 0, z: 0 };
  return point(normal.multiplyScalar(-distance));
}

/**
 * How far a workplane lies from the first plate that is the plate itself, only moved - the plate's frame put in the middle
 * of another build plate, where a new sketch starts on that plate (#1660) - or null for any other workplane (lifted, tilted,
 * turned, or moved along Z to where no row of plates lies, `rowsZ`). The base plate itself gives 0.
 */
export function placementWorkplanePlateShift(workplane: PlacementWorkplane, rowsZ: readonly number[] = [0]): { x: number; z: number } | null {
  const near = (value: number, target: number) => Math.abs(value - target) < 1e-6;
  const upright = near(workplane.normal.x, 0) && near(workplane.normal.y, 1) && near(workplane.normal.z, 0);
  const square = near(workplane.xAxis.x, 1) && near(workplane.xAxis.y, 0) && near(workplane.xAxis.z, 0)
    && near(workplane.zAxis.x, 0) && near(workplane.zAxis.y, 0) && near(workplane.zAxis.z, 1);
  const row = rowsZ.find((z) => near(workplane.origin.z, z));
  if (!upright || !square || Math.abs(workplane.origin.y) > 1e-6 || row === undefined) return null;
  return { x: Math.abs(workplane.origin.x) < 1e-6 ? 0 : workplane.origin.x, z: row };
}

// A workplane moved or turned on the plate but still lying in its plane. Its grid
// and the plate's then share one plane, slightly offset, and the two make a
// moiré (#178), so the plate keeps only its outline.
export function placementWorkplaneLiesOnBase(workplane: PlacementWorkplane) {
  return (
    Math.abs(workplane.origin.y) < 1e-3
    && Math.abs(workplane.normal.x) < 1e-6
    && Math.abs(Math.abs(workplane.normal.y) - 1) < 1e-6
    && Math.abs(workplane.normal.z) < 1e-6
  );
}
