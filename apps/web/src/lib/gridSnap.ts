import { plateCenterX, plateCenterZ, plateCount, plateIndexAt } from "@/lib/buildPlates";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

const MIN_VISIBLE_GRID_STEP = 1;
const MAX_VISIBLE_GRID_STEP = 200;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function cleanCoordinate(value: number) {
  const rounded = Number(value.toFixed(6));
  return Math.abs(rounded) < 1e-6 ? 0 : rounded;
}

export function visibleGridStep(workspace: WorkplaneWorkspaceSettings) {
  return clamp(workspace.gridBlockSize, MIN_VISIBLE_GRID_STEP, MAX_VISIBLE_GRID_STEP);
}

export type GridFootprintBounds = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

function nearestVisibleGridLine(value: number, step: number, origin = 0) {
  // Each plate's visible grid counts from that plate's own centre (viewportScene.ts).
  return origin + Math.round((value - origin) / step) * step;
}

export function snapShapeFootprintToVisibleGrid(
  shape: WorkplaneShape,
  bounds: GridFootprintBounds,
  workspace: WorkplaneWorkspaceSettings,
) {
  const step = visibleGridStep(workspace);
  const plate = plateCount(workspace) > 1
    ? plateIndexAt(workspace, (bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2)
    : 0;
  const originX = plate > 0 ? plateCenterX(workspace, plate) : 0;
  const originZ = plate > 0 ? plateCenterZ(workspace, plate) : 0;
  const xOffsets = [bounds.minX, bounds.maxX].map((value) => nearestVisibleGridLine(value, step, originX) - value);
  const zOffsets = [bounds.minZ, bounds.maxZ].map((value) => nearestVisibleGridLine(value, step, originZ) - value);
  const deltaX = xOffsets.reduce((best, value) => Math.abs(value) < Math.abs(best) ? value : best);
  const deltaZ = zOffsets.reduce((best, value) => Math.abs(value) < Math.abs(best) ? value : best);
  return {
    ...shape,
    x: cleanCoordinate(shape.x + deltaX),
    z: cleanCoordinate(shape.z + deltaZ),
  };
}
