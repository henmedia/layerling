import { BRICK_DEFAULTS, brickFitIsUnder, brickHasGrip, brickSettings, normalizeBrickNumber, normalizeBrickPlayUnder, type BrickSettings } from "@/lib/brick";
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
 *
 * The underside can have a fit of its own (brickPlayUnder, Discussion #1865); the button hands on both.
 */

/**
 * What the button hands on. A part left out stays as each brick has it: a gear has no fit for an underside to give, and
 * an adapter for the underside or a figure none for studs. `under: null` lets the underside follow the fit.
 */
export type BrickFit = { play?: number; under?: number | null };

/** The fit a brick has to give to the others. */
export function brickFitOf(settings: BrickSettings): BrickFit {
  if (brickFitIsUnder(settings.brickType)) return { under: settings.brickPlayUnder ?? settings.brickPlay };
  if (!brickHasGrip(settings)) return { play: settings.brickPlay };
  return { play: settings.brickPlay, under: settings.brickPlayUnder ?? null };
}


/** The fit new bricks start with, as the shape defaults keep it; the app's own when none is kept. */
export function keptBrickFit(defaults: ShapeCustomizationMap): number {
  return normalizeBrickNumber("brickPlay", defaults.brick?.brickPlay);
}

/** The shape defaults with this fit for new bricks. The app's own fit is not stored, so nothing is left behind by it. */
export function withBrickFit(defaults: ShapeCustomizationMap, fit: BrickFit): ShapeCustomizationMap {
  const entry: ShapeCustomization = { ...defaults.brick };
  if (fit.play !== undefined) {
    const play = normalizeBrickNumber("brickPlay", fit.play);
    if (play === BRICK_DEFAULTS.brickPlay) delete entry.brickPlay;
    else entry.brickPlay = play;
  }
  if (fit.under !== undefined) {
    const under = normalizeBrickPlayUnder(fit.under);
    if (under === undefined) delete entry.brickPlayUnder;
    else entry.brickPlayUnder = under;
  }
  return withShapeDefaults(defaults, "brick", Object.values(entry).some((value) => value !== undefined) ? entry : null);
}

/** Keeps the fit for the bricks of new designs too; whatever else the browser's default holds stays as it is. */
export function saveBrickFitForNewDesigns(fit: BrickFit, storage?: Storage | null): boolean {
  const kept = readWorkspaceDefault(storage)?.workspace.shapeCustomizations ?? {};
  return saveShapeDefaultsForNewDesigns("brick", withBrickFit(kept, fit).brick ?? null, storage);
}

/**
 * What a new brick made through MCP starts from: the settings asked for, and where they name no fit, the one kept for
 * all bricks, as a brick from the library does. A brick asked for with a fit of its own has that fit underneath too,
 * unless it names one for there; `follows` says that the underside was asked to follow the fit (null through MCP).
 */
export function withKeptBrickFit(kind: WorkplaneShape["kind"], asked: ShapeCustomization | undefined, defaults: ShapeCustomizationMap, follows = false): ShapeCustomization | undefined {
  if (kind !== "brick" || asked?.brickPlay !== undefined) return asked;
  const under = asked?.brickPlayUnder ?? (follows ? undefined : normalizeBrickPlayUnder(defaults.brick?.brickPlayUnder));
  if (defaults.brick?.brickPlay === undefined && under === asked?.brickPlayUnder) return asked;
  return {
    ...asked,
    ...(defaults.brick?.brickPlay !== undefined ? { brickPlay: keptBrickFit(defaults) } : {}),
    ...(under !== undefined ? { brickPlayUnder: under } : {}),
  };
}

/**
 * The changes that give every brick of the design this fit; a brick that has it already is left out. A locked brick, one
 * of locked shape, one in a group and one that is a fixed body by now (its edges rounded, for one) keep theirs.
 */
export function brickFitChanges(shapes: readonly WorkplaneShape[], fit: BrickFit): { id: string; patch: Partial<WorkplaneShape> }[] {
  const change = {
    ...(fit.play !== undefined ? { brickPlay: normalizeBrickNumber("brickPlay", fit.play) } : {}),
    ...(fit.under !== undefined ? { brickPlayUnder: normalizeBrickPlayUnder(fit.under) } : {}),
  };
  return shapes.flatMap((shape) => {
    // A brick turned into place keeps the settings it is built from beside its mesh, as the panel reads it.
    const brick = shapeWithParametricSource(shape);
    if (brick.kind !== "brick" || shape.locked || holdsShapeLock(shape)) return [];
    if (shape.cadBrep || shape.groupedShapes?.length || (shape.importedMesh && !shape.parametricSource)) return [];
    const before = brickSettings(brick);
    const after = brickSettings({ ...brick, ...change });
    if (before.brickPlay === after.brickPlay && before.brickPlayUnder === after.brickPlayUnder) return [];
    return [{ id: shape.id, patch: brickSettingsPatch(brick, change) }];
  });
}

/** What the button says when it is done, its numbers written as the language writes them (0,15 mm in German). */
export function brickFitMessage(fit: BrickFit): string {
  const written = (value: number) => (normalizeBrickNumber("brickPlay", value) || 0).toLocaleString(numberLocale(), { maximumFractionDigits: 2 });
  if (typeof fit.under !== "number") return t("brick.playForAllStatus", { value: written(fit.play ?? 0) });
  if (fit.play === undefined) return t("brick.playUnderForAllStatus", { value: written(fit.under) });
  return t("brick.playBothForAllStatus", { value: written(fit.play), under: written(fit.under) });
}
