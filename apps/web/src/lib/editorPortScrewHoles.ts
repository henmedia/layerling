import * as THREE from "three";
import { groupedShape, quaternionForShape } from "@/lib/editorBooleans";
import { createLocalId } from "@/lib/localIds";
import { normalizePortClearance, PORT_SCREW_HOLE_GROUP_NAMES, portPresetFor, portScrewHoles } from "@/lib/portGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function portPresetOf(shape: WorkplaneShape) {
  const clearance = normalizePortClearance(shape.portClearance);
  return { preset: portPresetFor(shapeWidth(shape), shape.height, shape.cornerFillet, shape.portProfile, clearance), clearance };
}

/** The screw holes the port opening's socket has (a D-Sub's two, a Toslink's one), or null for an opening without them. */
export function screwHolesOfPort(shape: WorkplaneShape | null | undefined) {
  if (!shape || shape.kind !== "port") return null;
  const { preset, clearance } = portPresetOf(shape);
  return portScrewHoles(preset, clearance);
}

/**
 * The socket's screw holes by its opening, as holes of their own: round openings as deep as it,
 * turned as it is - a D-Sub's two at its middle height, half the spacing to either side along its
 * width, a Toslink's one in the middle of its width, above its middle - wherever and however the
 * opening stands.
 */
export function portScrewHoleShapes(port: WorkplaneShape): WorkplaneShape[] {
  const holes = screwHolesOfPort(port);
  if (!holes) return [];
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "port")!;
  const turn = quaternionForShape(port);
  const middle = new THREE.Vector3(port.x, (port.elevation ?? 0) + port.height / 2, port.z);
  const depth = shapeDepth(port);
  const places: Array<[number, number]> = holes.above !== undefined ? [[0, holes.above]] : [[-holes.spacing / 2, 0], [holes.spacing / 2, 0]];
  return places.map(([across, up]) => {
    const centre = new THREE.Vector3(across, up, 0).applyQuaternion(turn).add(middle);
    const shape = makeShapeFromAsset(asset, { x: centre.x, z: centre.z, elevation: centre.y - holes.diameter / 2 }, {
      width: holes.diameter,
      depth,
      height: holes.diameter,
      cornerFillet: holes.diameter / 2,
      portProfile: "rounded",
    });
    return canonicalizeShape({
      ...shape,
      id: createLocalId("screw-hole"),
      hole: true,
      color: port.color,
      rotation: port.rotation,
      rotationX: port.rotationX,
      rotationZ: port.rotationZ,
    });
  });
}

/**
 * The opening and its screw holes as one group (all holes, so the group is a hole), named after
 * the socket: moved and turned as one, and grouped with a wall it cuts the opening and its holes.
 * Null for an opening whose socket has no screw holes.
 */
export function portWithScrewHolesGroup(port: WorkplaneShape): WorkplaneShape | null {
  const holes = portScrewHoleShapes(port);
  if (!holes.length) return null;
  const { preset } = portPresetOf(port);
  const group = groupedShape([{ ...port, hole: true }, ...holes]);
  return group ? canonicalizeShape({ ...group, name: (preset && PORT_SCREW_HOLE_GROUP_NAMES[preset]) ?? "D-Sub 9" }) : null;
}
