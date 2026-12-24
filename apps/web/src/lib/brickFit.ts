import { BRICK_DEFAULTS, normalizeBrickNumber } from "@/lib/brick";
import { brickSettingsPatch } from "@/lib/brickEdit";
import { numberLocale, t } from "@/lib/i18n";
import { withShapeDefaults } from "@/lib/shapeDefaults";
import { holdsShapeLock } from "@/lib/shapeLock";
import { readWorkspaceDefault, saveShapeDefaultsForNewDesigns } from "@/lib/workplaneSettings";
import { shapeWithParametricSource } from "@/lib/workplaneShapes";
import type { ShapeCustomization, ShapeCustomizationMap, WorkplaneShape } from "@/types/layerling";

/*
 * One fit for all building bricks (Discussion #2995). The fit ("Fit (mm)", brickPlay) belongs to the printer: once a
 * test brick holds as it should, every other brick needs the same value. The panel's button puts it on all bricks of the
 * design and keeps it as the value new bricks start with, in this design and in new ones. It is kept with the shape
 * defaults of the kind, where only the fit is touched: size, type and studs of a brick belong to its library entry, so
 * there is no "Save as default" for those.
 */

/** The fit new bricks start with, as the shape defaults keep it; the app's own when none is kept. */
export function keptBrickFit(defaults: ShapeCustomizationMap): number {
  return normalizeBrickNumber("brickPlay", defaults.brick?.brickPlay);
}

/** The shape defaults with this fit for new bricks. The app's own fit is not stored, so nothing is left behind by it. */
export function withBrickFit(defaults: ShapeCustomizationMap, fit: number): ShapeCustomizationMap {
  const play = normalizeBrickNumber("brickPlay", fit);
  const entry: ShapeCustomization = { ...defaults.brick };
  if (play === BRICK_DEFAULTS.brickPlay) delete entry.brickPlay;
  else entry.brickPlay = play;
  return withShapeDefaults(defaults, "brick", Object.values(entry).some((value) => value !== undefined) ? entry : null);
}

/** Keeps the fit for the bricks of new designs too; whatever else the browser's default holds stays as it is. */
export function saveBrickFitForNewDesigns(fit: number, storage?: Storage | null): boolean {
  const kept = readWorkspaceDefault(storage)?.workspace.shapeCustomizations ?? {};
  return saveShapeDefaultsForNewDesigns("brick", withBrickFit(kept, fit).brick ?? null, storage);
}

/**
 * What a new brick made through MCP starts from: the settings asked for, and where they name no fit, the one kept for
 * all bricks, as a brick from the library does.
 */
export function withKeptBrickFit(kind: WorkplaneShape["kind"], asked: ShapeCustomization | undefined, defaults: ShapeCustomizationMap): ShapeCustomization | undefined {
  if (kind !== "brick" || asked?.brickPlay !== undefined || defaults.brick?.brickPlay === undefined) return asked;
  return { ...asked, brickPlay: keptBrickFit(defaults) };
}

/**
 * The changes that give every brick of the design this fit; a brick that has it already is left out. A locked brick, one
 * of locked shape, one in a group and one that is a fixed body by now (its edges rounded, for one) keep theirs.
 */
export function brickFitChanges(shapes: readonly WorkplaneShape[], fit: number): { id: string; patch: Partial<WorkplaneShape> }[] {
  const play = normalizeBrickNumber("brickPlay", fit);
  return shapes.flatMap((shape) => {
    // A brick turned into place keeps the settings it is built from beside its mesh, as the panel reads it.
    const brick = shapeWithParametricSource(shape);
    if (brick.kind !== "brick" || shape.locked || holdsShapeLock(shape)) return [];
    if (shape.cadBrep || shape.groupedShapes?.length || (shape.importedMesh && !shape.parametricSource)) return [];
    if (normalizeBrickNumber("brickPlay", brick.brickPlay) === play) return [];
    return [{ id: shape.id, patch: brickSettingsPatch(brick, { brickPlay: play }) }];
  });
}

/** What the button says when it is done, its number written as the language writes one (0,15 mm in German). */
export function brickFitMessage(fit: number): string {
  return t("brick.playForAllStatus", { value: (normalizeBrickNumber("brickPlay", fit) || 0).toLocaleString(numberLocale(), { maximumFractionDigits: 2 }) });
}
