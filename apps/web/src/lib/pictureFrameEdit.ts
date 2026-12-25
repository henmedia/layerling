import { transformMesh } from "@/lib/editorMeshCore";
import { normalizePictureFrameSettings, type NormalizedPictureFrameSettings, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to a picture frame's settings (Discussion #2448) with its box made to fit: the new settings, the frame's new
 * own size stretched as much as the old box stretched the old frame (a frame drawn twice as high stays twice as high),
 * and moved so that the middle of its back stays where it was, also when it is turned.
 */
export function pictureFrameSettingsPatch(shape: WorkplaneShape, change: PictureFrameSettings): Partial<WorkplaneShape> {
  return fittedPatch(shape, change, false);
}

/**
 * A picture frame changed from portrait to landscape or back (Discussion #2980): the picture's width and height trade
 * places, everything else stays. The hangers and an arch stay at the picture's top, so on a landscape picture they are on
 * the long side. A stretch of the frame trades its directions too, so swapping twice gives back the frame as it was.
 */
export function pictureFrameSwapPatch(shape: WorkplaneShape): Partial<WorkplaneShape> {
  const { artWidth, artHeight } = normalizePictureFrameSettings(shape.pictureFrame);
  return fittedPatch(shape, { artWidth: artHeight, artHeight: artWidth }, true);
}

/** These settings with a change laid over them. A hingeFlat that is neither true nor false is no choice, so what was there stays. */
function changedSettings(settings: PictureFrameSettings | undefined, change: PictureFrameSettings): NormalizedPictureFrameSettings {
  const before = normalizePictureFrameSettings(settings);
  return normalizePictureFrameSettings({ ...before, ...change, hingeFlat: typeof change.hingeFlat === "boolean" ? change.hingeFlat : before.hingeFlat });
}

/** The changed settings with the box fitted to them; with `swapStretch` the stretch across becomes the one along and the other way round. */
function fittedPatch(shape: WorkplaneShape, change: PictureFrameSettings, swapStretch: boolean): Partial<WorkplaneShape> {
  const before = pictureFrameNaturalSize(shape.pictureFrame);
  const pictureFrame = changedSettings(shape.pictureFrame, change);
  const after = pictureFrameNaturalSize(pictureFrame);
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const across = ratio(shapeWidth(shape), before.width);
  const along = ratio(shapeDepth(shape), before.depth);
  const width = after.width * (swapStretch ? along : across);
  const height = after.height * ratio(shape.height, before.height);
  const depth = after.depth * (swapStretch ? across : along);
  const sized = { ...shape, pictureFrame, width, height, depth, size: resizedShapeSize(width, depth) };
  const was = placedPoint(shape, [0, 0, 0]);
  const now = placedPoint(sized, [0, 0, 0]);
  return {
    pictureFrame,
    width,
    height,
    depth,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}

/**
 * The settings of a new frame: what is asked for, laid over the defaults. Only a frame from a file can lack a setting that
 * came later, so a new hinge closes flat unless it is asked not to.
 */
export function newPictureFrameSettings(requested: PictureFrameSettings): NormalizedPictureFrameSettings {
  return changedSettings(undefined, requested);
}

/**
 * The frame settings of an MCP request: an object (or its JSON text) of the settings by their names in
 * frameSettings.ts. Null when the value is neither; unknown names are dropped and values brought within their limits
 * when the frame is built.
 */
export function mcpPictureFrameSettings(value: unknown): PictureFrameSettings | null {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return parsed as PictureFrameSettings;
}
