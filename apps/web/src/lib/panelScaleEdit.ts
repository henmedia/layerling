import { transformMesh } from "@/lib/editorMeshCore";
import {
  DEFAULT_PANEL_SCALE_SHAFT_DIAMETER,
  DEFAULT_PANEL_SCALE_SLOT_WIDTH,
  PANEL_SCALE_KEYS,
  panelScaleCompanionAnchor,
  panelScaleSettings,
  type PanelScaleFields,
} from "@/lib/panelScale";
import { panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a point in the scale's local frame stands in world space. */
function worldPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to a panel scale's settings with its box updated to fit: preserves any user stretch ratio
 * and keeps the scale's reference anchor (dial center or linear tick-baseline midpoint) stationary in
 * world space, even when rotated, tilted or mirrored.
 */
export function panelScaleSettingsPatch(shape: WorkplaneShape, change: PanelScaleFields): Partial<WorkplaneShape> {
  const before = panelScaleResolvedLayout(shape, shape.height);
  const after = panelScaleResolvedLayout({ ...shape, ...change }, shape.height);
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const sx = ratio(shapeWidth(shape), before.width);
  const sz = ratio(shapeDepth(shape), before.depth);
  const width = after.width * sx;
  const depth = after.depth * sz;
  const sized: WorkplaneShape = { ...shape, ...change, width, depth, size: resizedShapeSize(width, depth) };
  const was = worldPoint(shape, [before.anchor.x * sx, 0, before.anchor.z * sz]);
  const now = worldPoint(sized, [after.anchor.x * sx, 0, after.anchor.z * sz]);
  return {
    ...change,
    width,
    depth,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}

const PANEL_SCALE_ORIENTATION_KEYS = ["rotation", "rotationX", "rotationZ", "mirrorX", "mirrorY", "mirrorZ", "height"] as const;

/** MCP update_object patch: follows settings unless an explicit box size was also requested. */
export function panelScaleUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if ("width" in patch || "depth" in patch || "size" in patch) return { ...patch };
  const change = Object.fromEntries(
    PANEL_SCALE_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]]),
  ) as PanelScaleFields;
  const base: WorkplaneShape = { ...shape };
  for (const key of PANEL_SCALE_ORIENTATION_KEYS) {
    if (key in patch) (base as Record<string, unknown>)[key] = patch[key];
  }
  return { ...panelScaleSettingsPatch(base, change), ...patch };
}

/**
 * Builds an ordinary hole shape (cylinder for dial shaft hole, capsule/slot for linear slider slot)
 * centered on the scale's shaft or slot position, inheriting the scale's orientation so it can be
 * grouped directly with the front panel plate without any special group logic.
 */
export function panelScaleCompanionHole(
  shape: WorkplaneShape,
  measure?: number,
): Omit<WorkplaneShape, "id" | "name"> | null {
  if (shape.kind !== "panelScale") return null;
  const settings = panelScaleSettings(shape);
  const layout = panelScaleResolvedLayout(shape, shape.height);
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const sx = ratio(shapeWidth(shape), layout.width);
  const sz = ratio(shapeDepth(shape), layout.depth);
  const isDial = settings.panelScaleType === "dial";
  const holeHeight = Math.max(10, (Number.isFinite(shape.height) ? shape.height : 0.6) + 8);

  if (isDial) {
    const diameter = typeof measure === "number" && Number.isFinite(measure) && measure > 0
      ? Math.min(200, Math.max(0.5, measure))
      : DEFAULT_PANEL_SCALE_SHAFT_DIAMETER;
    const anchor = panelScaleCompanionAnchor(layout);
    const center = worldPoint(shape, [anchor.x * sx, 0, anchor.z * sz]);
    const width = diameter * sx;
    const depth = diameter * sz;
    return {
      kind: "cylinder",
      hole: true,
      color: "#d41721",
      x: center[0],
      z: center[2],
      elevation: center[1] - holeHeight / 2,
      width,
      depth,
      height: holeHeight,
      size: resizedShapeSize(width, depth),
      rotation: shape.rotation ?? 0,
      ...(shape.rotationX ? { rotationX: shape.rotationX } : {}),
      ...(shape.rotationZ ? { rotationZ: shape.rotationZ } : {}),
      ...(shape.mirrorX ? { mirrorX: true } : {}),
      ...(shape.mirrorY ? { mirrorY: true } : {}),
      ...(shape.mirrorZ ? { mirrorZ: true } : {}),
      bevel: 0,
      segments: 1,
    };
  }

  const slotWidth = typeof measure === "number" && Number.isFinite(measure) && measure > 0
    ? Math.min(50, Math.max(0.5, measure))
    : DEFAULT_PANEL_SCALE_SLOT_WIDTH;
  const anchor = panelScaleCompanionAnchor(layout, slotWidth);
  const center = worldPoint(shape, [anchor.x * sx, 0, anchor.z * sz]);
  const width = slotWidth * sx;
  const depth = settings.panelScaleLength * sz;
  return {
    kind: "slot",
    hole: true,
    color: "#d41721",
    x: center[0],
    z: center[2],
    elevation: center[1] - holeHeight / 2,
    width,
    depth,
    height: holeHeight,
    size: resizedShapeSize(width, depth),
    rotation: shape.rotation ?? 0,
    ...(shape.rotationX ? { rotationX: shape.rotationX } : {}),
    ...(shape.rotationZ ? { rotationZ: shape.rotationZ } : {}),
    ...(shape.mirrorX ? { mirrorX: true } : {}),
    ...(shape.mirrorY ? { mirrorY: true } : {}),
    ...(shape.mirrorZ ? { mirrorZ: true } : {}),
    bevel: 0,
    segments: 1,
  };
}
