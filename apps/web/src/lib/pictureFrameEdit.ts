import { transformMesh } from "@/lib/editorMeshCore";
import { normalizePictureFrameSettings, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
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
  const before = pictureFrameNaturalSize(shape.pictureFrame);
  const pictureFrame = normalizePictureFrameSettings({ ...normalizePictureFrameSettings(shape.pictureFrame), ...change });
  const after = pictureFrameNaturalSize(pictureFrame);
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const height = after.height * ratio(shape.height, before.height);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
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
