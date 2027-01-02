import { BRICK_DEFAULTS, BRICK_WALL, brickFitIsUnder, brickHasBore, brickHasGrip, brickHasHollowWalls, brickSettings, brickTubesAndPins, normalizeBrickNumber, normalizeBrickPlayBore, normalizeBrickPlayUnder, normalizeBrickWall, type BrickSettings } from "@/lib/brick";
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
 * The underside can have a fit of its own (brickPlayUnder, Discussion #1865), its pins another (brickPlayPins), the holes
 * in its tubes a third (brickPlayBore), and the walls a thickness (brickWall); the button hands on all of them.
 */

/**
 * What the button hands on. A part left out stays as each brick has it: a gear has no fit for an underside to give, and
 * an adapter for the underside or a figure none for studs. `under: null` lets the underside follow the fit, `pins: null`
 * the pins the underside; `bore: null` is a hole as wide as a stud, and `wall: null` the usual wall.
 */
export type BrickFit = { play?: number; under?: number | null; pins?: number | null; bore?: number | null; wall?: number | null };

/** The fit a brick has to give to the others. */
export function brickFitOf(settings: BrickSettings): BrickFit {
  // A single stud has walls and no grips, a round one a socket and no walls, so each is asked for on its own.
  // Tubes and pins are handed on only where this brick has them, matching the panel (Discussion #1865).
  const grips = brickHasGrip(settings);
  const has = brickTubesAndPins(settings);
  const hasUnder = has.tubes || !has.pins;
  const underFit = brickFitIsUnder(settings.brickType);
  const own = {
    ...(has.pins ? { pins: settings.brickPlayPins ?? settings.brickPlayUnder ?? (underFit ? settings.brickPlay : null) } : {}),
    ...(brickHasBore(settings) ? { bore: settings.brickPlayBore ?? null } : {}),
    ...(brickHasHollowWalls(settings) ? { wall: settings.brickWall ?? null } : {}),
  };
  if (underFit) return { ...(hasUnder ? { under: settings.brickPlayUnder ?? settings.brickPlay } : {}), ...own };
  return { play: settings.brickPlay, ...(grips && hasUnder ? { under: settings.brickPlayUnder ?? null } : {}), ...own };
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
  if (fit.pins !== undefined) {
    // Pins following `play` while an earlier `brickPlayUnder` stays for tubes: keep them on `play` rather than that underside fit.
    const pins = fit.pins === null && fit.under === undefined && fit.play !== undefined && entry.brickPlayUnder !== undefined
      ? normalizeBrickPlayUnder(fit.play)
      : normalizeBrickPlayUnder(fit.pins);
    if (pins === undefined) delete entry.brickPlayPins;
    else entry.brickPlayPins = pins;
  }
  if (fit.bore !== undefined) {
    const bore = normalizeBrickPlayBore(fit.bore);
    if (bore === undefined) delete entry.brickPlayBore;
    else entry.brickPlayBore = bore;
  }
  if (fit.wall !== undefined) {
    const wall = normalizeBrickWall(fit.wall);
    if (wall === undefined || wall === BRICK_WALL) delete entry.brickWall;
    else entry.brickWall = wall;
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
 * unless it names one for there, and one asked for underneath holds for the pins as well. The holes in the tubes and
 * the wall thickness follow no fit and are always the kept ones unless named. `follows` names what was asked to follow, or to be as usual (null through MCP).
 */
export function withKeptBrickFit(kind: WorkplaneShape["kind"], asked: ShapeCustomization | undefined, defaults: ShapeCustomizationMap, follows: { under?: boolean; pins?: boolean; bore?: boolean; wall?: boolean } = {}): ShapeCustomization | undefined {
  if (kind !== "brick") return asked;
  const kept = defaults.brick;
  const added: ShapeCustomization = {};
  if (asked?.brickPlay === undefined) {
    if (kept?.brickPlay !== undefined) added.brickPlay = keptBrickFit(defaults);
    if (asked?.brickPlayUnder === undefined && !follows.under) {
      const under = normalizeBrickPlayUnder(kept?.brickPlayUnder);
      if (under !== undefined) added.brickPlayUnder = under;
      const pins = normalizeBrickPlayUnder(kept?.brickPlayPins);
      if (pins !== undefined && asked?.brickPlayPins === undefined && !follows.pins) added.brickPlayPins = pins;
    }
  }
  const bore = normalizeBrickPlayBore(kept?.brickPlayBore);
  if (bore !== undefined && asked?.brickPlayBore === undefined && !follows.bore) added.brickPlayBore = bore;
  const wall = normalizeBrickWall(kept?.brickWall);
  if (wall !== undefined && asked?.brickWall === undefined && !follows.wall) added.brickWall = wall;
  return Object.keys(added).length ? { ...asked, ...added } : asked;
}

const FIT_KEYS = ["brickPlay", "brickPlayUnder", "brickPlayPins", "brickPlayBore", "brickWall"] as const;

/**
 * The changes that give every brick of the design this fit; a brick that has it already is left out. A locked brick, one
 * of locked shape, one in a group and one that is a fixed body by now (its edges rounded, for one) keep theirs.
 */
export function brickFitChanges(shapes: readonly WorkplaneShape[], fit: BrickFit): { id: string; patch: Partial<WorkplaneShape> }[] {
  const change = {
    ...(fit.play !== undefined ? { brickPlay: normalizeBrickNumber("brickPlay", fit.play) } : {}),
    ...(fit.under !== undefined ? { brickPlayUnder: normalizeBrickPlayUnder(fit.under) } : {}),
    ...(fit.pins !== undefined ? { brickPlayPins: normalizeBrickPlayUnder(fit.pins) } : {}),
    ...(fit.bore !== undefined ? { brickPlayBore: normalizeBrickPlayBore(fit.bore) } : {}),
    ...(fit.wall !== undefined ? { brickWall: normalizeBrickWall(fit.wall) } : {}),
  };
  const pinsFollowPlay = fit.pins === null && fit.under === undefined && change.brickPlay !== undefined;
  return shapes.flatMap((shape) => {
    // A brick turned into place keeps the settings it is built from beside its mesh, as the panel reads it.
    const brick = shapeWithParametricSource(shape);
    if (brick.kind !== "brick" || shape.locked || holdsShapeLock(shape)) return [];
    if (shape.cadBrep || shape.groupedShapes?.length || (shape.importedMesh && !shape.parametricSource)) return [];
    const before = brickSettings(brick);
    // Where a brick keeps its own `brickPlayUnder` for tubes, pins asked to follow `play` need `play` explicitly so they do not inherit `brickPlayUnder`.
    const brickChange = pinsFollowPlay && before.brickPlayUnder !== undefined
      ? { ...change, brickPlayPins: normalizeBrickPlayUnder(change.brickPlay) }
      : change;
    const after = brickSettings({ ...brick, ...brickChange });
    if (FIT_KEYS.every((key) => before[key] === after[key])) return [];
    return [{ id: shape.id, patch: brickSettingsPatch(brick, brickChange) }];
  });
}

/**
 * What the button says when it is done, its numbers written as the language writes them (0,15 mm in German): the fit, and
 * after it the pins' own, that of the holes in the tubes and the wall thickness where they are set, under their names in the panel. The wall is named as
 * thick as it is on the brick the fit comes from, whose scale this is (brickMeasures).
 */
export function brickFitMessage(fit: BrickFit, scale = 1): string {
  const own = (label: "brick.playPins" | "brick.playBore" | "brick.wall", value: number) => `${t(label)}: ${(value || 0).toLocaleString(numberLocale(), { maximumFractionDigits: 2 })}`;
  return [
    fitMessage(fit),
    ...(typeof fit.pins === "number" && (fit.play !== undefined || typeof fit.under === "number") ? [own("brick.playPins", normalizeBrickNumber("brickPlay", fit.pins))] : []),
    ...(typeof fit.bore === "number" ? [own("brick.playBore", normalizeBrickNumber("brickPlay", fit.bore))] : []),
    ...(typeof fit.wall === "number" ? [own("brick.wall", normalizeBrickWall(fit.wall)! * scale)] : []),
  ].join(" · ");
}

function fitMessage(fit: BrickFit): string {
  const written = (value: number) => (normalizeBrickNumber("brickPlay", value) || 0).toLocaleString(numberLocale(), { maximumFractionDigits: 2 });
  if (typeof fit.under !== "number") {
    if (fit.play === undefined && typeof fit.pins === "number") return t("brick.playUnderForAllStatus", { value: written(fit.pins) });
    return t("brick.playForAllStatus", { value: written(fit.play ?? 0) });
  }
  if (fit.play === undefined) return t("brick.playUnderForAllStatus", { value: written(fit.under) });
  return t("brick.playBothForAllStatus", { value: written(fit.play), under: written(fit.under) });
}
