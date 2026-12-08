import { plateCenterX, plateCenterZ, plateCount, plateOfShapes, type PlateWorkspace } from "@/lib/buildPlates";
import { placementWorkplaneIsBase, type PlacementPoint, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The middle of a build plate as the origin on the plain plate (Discussion #456, Antigravity round 27): with several
 * plates the base workplane's origin is the middle of the first one only, so a body on plate 2 measured its way back
 * across the gap and could not snap to the middle of its own plate. A workplane set on a face or by hand keeps its origin.
 */

/** Where the distances to the origin are measured from: on the plain plate the middle of the bodies' own plate. */
export function originDimensionOrigin(workspace: PlateWorkspace, workplane: PlacementWorkplane, shapes: readonly WorkplaneShape[]): PlacementPoint {
  if (!placementWorkplaneIsBase(workplane) || plateCount(workspace) <= 1) return workplane.origin;
  const plate = plateOfShapes(workspace, shapes);
  return { x: plateCenterX(workspace, plate), y: workplane.origin.y, z: plateCenterZ(workspace, plate) };
}

/** The points a moved body snaps its middle to besides other bodies: the workplane's origin, and on the plain plate the middle of every plate. */
export function workplaneSnapCenters(workspace: PlateWorkspace, workplane: PlacementWorkplane): Array<{ x: number; z: number }> {
  const centers = [{ x: workplane.origin.x, z: workplane.origin.z }];
  if (!placementWorkplaneIsBase(workplane)) return centers;
  for (let plate = 1; plate < plateCount(workspace); plate += 1) {
    centers.push({ x: plateCenterX(workspace, plate), z: plateCenterZ(workspace, plate) });
  }
  return centers;
}
