import { withArchPartRegions } from "@/lib/archPartWall";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { looseBricksOffThread, wholeOnThePage } from "@/lib/geometryWorker";
import type { SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { LOOSE_BRICK_NAME, LOOSE_PLASTER_NAME } from "@/lib/surfaceTextureLooseBricks";
import { looseBrickColors, looseBricksBundle, surfacePatternColor, surfaceTextureInputAsync } from "@/lib/surfaceTextureShape";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/** A brick cut along a gable or a window's round top, as the exact body a sketch of its outline makes. */
export async function extrudedBrick(outline: [number, number][][], height: number) {
  const points: SketchProfile["points"] = [];
  const segments: SketchProfile["segments"] = [];
  outline.forEach((ring, loop) => ring.forEach(([x, z], index) => {
    points.push({ id: `brick-${loop}-${index}`, x, z });
    segments.push({ id: `brick-${loop}-s${index}`, startId: `brick-${loop}-${index}`, endId: `brick-${loop}-${(index + 1) % ring.length}`, kind: "line" });
  }));
  return cadShapeFromSketchProfile({ points, segments }, height, null);
}

/**
 * `source` with loose bricks on it (see surfaceTextureLooseBricks.ts), in the colour the settings ask for, else the one
 * the bricks of `previous` had. The building parts among `shapes` keep the bricks away from where they sit. `made` is
 * null when no face gets one, or when they would be `tooMany`.
 */
export async function bodyWithLooseBricks(source: WorkplaneShape, previous: WorkplaneShape, settings: SurfaceTextureSettings, shapes: readonly WorkplaneShape[]) {
  const positions = await wholeOnThePage(() => surfaceTextureInputAsync(source));
  const { bricks, curved, tooMany, plaster } = await looseBricksOffThread(positions, withArchPartRegions(settings, previous, shapes, positions));
  const before = looseBrickColors(previous);
  const color = settings.patternColor || before.brick || surfacePatternColor(settings, source.color);
  // The plaster starts in the wall's own colour, as the mortar.
  const coat = plaster && { positions: plaster, color: before.plaster ?? source.color, name: LOOSE_PLASTER_NAME };
  const made = await looseBricksBundle(source, bricks, settings, { color, name: LOOSE_BRICK_NAME }, coat, extrudedBrick);
  return { made, count: bricks.length, plaster: Boolean(plaster), curved, tooMany };
}
