import { withArchPartRegions } from "@/lib/archPartWall";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { t } from "@/lib/i18n";
import type { SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { looseBricksBundle, surfacePatternColor, surfacePatternPartOf, surfaceTextureInputAsync } from "@/lib/surfaceTextureShape";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/** A brick cut along a gable or a window's round top, as the exact body a sketch of its outline makes. */
async function extrudedBrick(outline: [number, number][][], height: number) {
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
  const positions = await surfaceTextureInputAsync(source);
  const { bricks, curved, tooMany } = looseBricks(await getManifoldRuntime(), positions, withArchPartRegions(settings, previous, shapes, positions));
  const color = settings.patternColor || surfacePatternPartOf(previous)?.color || surfacePatternColor(settings, source.color);
  const made = await looseBricksBundle(source, bricks, settings, { color, name: t("surfaceTexture.brickPart") }, extrudedBrick);
  return { made, count: bricks.length, curved, tooMany };
}
