import { MIN_SHAPE_DIMENSION } from "@/lib/editorMeshCore";
import { displayToMillimeters, endsInPercent, formatFractionalInches, formatMeasurementNumber, lengthDisplayUnit, parseLengthInput, resolveMeasurementInput, showsInchFractions } from "@/lib/measurementUnits";
import { POSITION_TYPED_LIMIT } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

/** Default extrusion height (in mm) for a new sketch or a body switched to extrude. */
export const DEFAULT_SKETCH_EXTRUDE_HEIGHT = 10;

/** Lower and upper bounds (in mm) matching the 3D editor's height field. */
export const MIN_SKETCH_EXTRUDE_HEIGHT = MIN_SHAPE_DIMENSION;
export const MAX_SKETCH_EXTRUDE_HEIGHT = POSITION_TYPED_LIMIT;

export type SketchExtrudeHeightWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & {
  inchFormat?: WorkplaneWorkspaceSettings["inchFormat"];
};

export function isSketchExtrudeHeight(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= MIN_SKETCH_EXTRUDE_HEIGHT && value <= MAX_SKETCH_EXTRUDE_HEIGHT;
}

/** Formats an extrusion height (in mm) for the sketch badge input in the active workspace unit. */
export function formatSketchExtrudeHeight(heightMm: number, workspace: SketchExtrudeHeightWorkspace): string {
  const unit = lengthDisplayUnit(workspace);
  const shown = heightMm / unit.millimetersPerUnit;
  if (unit.label === "in" && showsInchFractions(workspace)) return formatFractionalInches(shown);
  return formatMeasurementNumber(shown, workspace.accuracy);
}

/** Parses a typed extrusion height (number, arithmetic expression, explicit unit, fraction or trailing percent) into mm. */
export function parseSketchExtrudeHeightMm(raw: string, currentMm: number, workspace: SketchExtrudeHeightWorkspace): number {
  if (endsInPercent(raw)) return resolveMeasurementInput(raw, currentMm);
  return displayToMillimeters(parseLengthInput(raw, workspace), workspace);
}
