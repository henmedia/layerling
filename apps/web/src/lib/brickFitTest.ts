import { BRICK_SCALES, type BrickFixedScale, brickMeasures, brickSettings } from "@/lib/brick";
import { brickCreatePatch } from "@/lib/brickEdit";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { fitTestLabel } from "@/lib/fitTest";
import { numberLocale, t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { textLetterSizePatch } from "@/lib/nameTag";
import { libraryShapeAssets, makeShapeFromAsset, shapeAssetColor, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The fit test for building bricks (Discussion #2995): a handful of small bricks printed once, each drawn with another
 * fit (brickPlay) and with that fit raised on its front. Tried on bricks one already has, the brick that holds best
 * names the fit; "Use this fit for all bricks" (brickFit.ts) then gives it to the rest. Studs and underside can want
 * different fits (Discussion #1865), so both sides of a brick are tried and the numbers entered one by one.
 *
 * Every fit comes twice: in a brick two studs wide, with a tube underneath, and in one a single stud wide, with a thin
 * pin instead. The two grip in different ways, and a printer that draws one well may not draw the other.
 *
 * It is made of the editor's own shapes, as the fit test for the printer's play is (fitTest.ts): each brick is a group
 * of a brick and a text, and all of them lie in one bundle. As bricks in groups keep their own fit, the button for all
 * bricks never changes a test piece. The number stands on the side, so studs and underside stay as those of any brick
 * and both can be tried; it is raised, not cut in, as the wall is only 1.2 mm thick and a cut would make it springier.
 */

/** The fits tried, in mm, from the tightest: around the app's own 0, further towards loose, as most printers print a little thick. */
export const BRICK_FIT_TEST_FITS = [-0.05, 0, 0.05, 0.1, 0.15, 0.2] as const;
/** How wide the bricks are, in studs, from the back: with a tube underneath and with a pin. */
export const BRICK_FIT_TEST_WIDTHS = [2, 1] as const;
/** How many bricks stand in a row. */
export const BRICK_FIT_TEST_COLUMNS = 3;
/** The room between two bricks, in mm: enough to take them off the plate one by one, and for the number of the one behind. */
export const BRICK_FIT_TEST_GAP = 5;
/** How far the numbers stand out of the front, in mm: a line's width, so their undersides print without supports. */
export const BRICK_FIT_TEST_LABEL_HEIGHT = 0.4;
/** How far the numbers reach into the wall, in mm, so the brick and its number are one body. */
const LABEL_SINK = 0.3;
/** The numbers' capital height for each scale, in mm: as large as the front has room for beside the widest of them. */
const LABEL_SIZE: Record<BrickFixedScale, number> = { normal: 4.5, large: 9, mini: 3 };
const LABEL_FONT = "Sans";

export type BrickFitTestBrick = {
  /** The fit this brick is drawn with, in mm. */
  fit: number;
  /** How wide it is, in studs. */
  width: number;
  /** The number raised on its front, with the reader's decimal separator. */
  label: string;
};

/**
 * A fit as the test writes it: as the fit test for the printer's play does, with a plain hyphen for the minus, and
 * without the direction marks some languages put round it, which the typeface has no letter for.
 */
export function brickFitTestLabel(fit: number, locale = numberLocale()) {
  const amount = fitTestLabel(Math.abs(fit), locale);
  return fit < 0 ? `-${amount}` : amount;
}

/** The bricks of the test, the wide ones and then the narrow ones, each the tightest first: left to right, the back row before the front one. */
export function brickFitTestBricks(locale = numberLocale()): BrickFitTestBrick[] {
  return BRICK_FIT_TEST_WIDTHS.flatMap((width) => BRICK_FIT_TEST_FITS.map((fit) => ({ fit, width, label: brickFitTestLabel(fit, locale) })));
}

/** The bricks and their numbers before they are joined, the middle of them all at the origin. The text typefaces must be loaded. */
export function brickFitTestParts(scale: BrickFixedScale = "normal", locale = numberLocale()) {
  const brickAsset = libraryShapeAssets.find((entry) => entry.id === "brick");
  const textAsset = toolbarShapeAssets.find((entry) => entry.kind === "text");
  if (!brickAsset || !textAsset) throw new Error(t("fitTest.failed"));
  const color = shapeAssetColor(brickAsset);
  const brickScale = BRICK_SCALES.includes(scale) ? scale : "normal";
  const bricks = brickFitTestBricks(locale);
  const sizedBricks = bricks.map(({ fit, label, width: studs }) => {
    const start = makeShapeFromAsset(brickAsset, { x: 0, z: 0 });
    // A mini brick of two studs is 8 mm long, too short for a number that prints: it gets four.
    const settings = { ...start, brickType: "block" as const, brickStuds: "all" as const, brickHollow: true, brickScale, brickLength: brickScale === "mini" ? 4 : 2, brickWidth: studs, brickPlates: 3, brickPlay: fit };
    return { fit, label, studs, sized: { ...settings, ...brickCreatePatch(settings, {}) } };
  });
  // The rows of narrow bricks are less deep, so each row starts where the one behind it ends.
  const rowDepths = sizedBricks.filter((_, index) => index % BRICK_FIT_TEST_COLUMNS === 0).map(({ sized }) => shapeDepth(sized));
  const wholeDepth = rowDepths.reduce((sum, depth) => sum + depth, 0) + (rowDepths.length - 1) * BRICK_FIT_TEST_GAP;
  return sizedBricks.map(({ fit, label, studs, sized }, index) => {
    const width = shapeWidth(sized);
    const depth = shapeDepth(sized);
    const column = index % BRICK_FIT_TEST_COLUMNS;
    const row = Math.floor(index / BRICK_FIT_TEST_COLUMNS);
    const x = (column - (BRICK_FIT_TEST_COLUMNS - 1) / 2) * (width + BRICK_FIT_TEST_GAP);
    const behind = rowDepths.slice(0, row).reduce((sum, rowDepth) => sum + rowDepth + BRICK_FIT_TEST_GAP, 0);
    const z = behind + depth / 2 - wholeDepth / 2;
    const brick = canonicalizeShape({ ...sized, name: label, color, x, z, elevation: 0 });
    // The text lies flat, its letters' tops to the back; turned up by 90° it reads from the front, half its thickness each side of its middle.
    const words = { ...makeShapeFromAsset(textAsset, { x, z: 0 }, { text: label, font: LABEL_FONT, height: BRICK_FIT_TEST_LABEL_HEIGHT + LABEL_SINK }), name: label, color };
    const written = { ...words, ...textLetterSizePatch(words, LABEL_SIZE[brickScale]) };
    // On the middle of the body, without the studs.
    const middle = (brick.height - brickMeasures(brickSettings(brick)).studHeight) / 2;
    const text = canonicalizeShape({
      ...written,
      rotationX: 90,
      z: z + depth / 2 + (BRICK_FIT_TEST_LABEL_HEIGHT - LABEL_SINK) / 2,
      elevation: middle - written.height / 2,
    });
    return { fit, label, width: studs, brick, text };
  });
}

/**
 * The test as one new shape: a bundle of the bricks, each joined with its number, standing on the plate with their
 * middle at the origin. `scale` is the scale of the bricks it is for, as the brick it is made from has it.
 */
export async function brickFitTestShape(triangleLimit: number, scale: BrickFixedScale = "normal", locale = numberLocale()): Promise<WorkplaneShape> {
  // A brick is built by the kernel. Without it the brick is a plain box for now, and so it would go into its group when
  // the test is the first thing made in a design, through MCP for one.
  await Promise.all([loadTextFonts(), getManifoldRuntime()]);
  const bricks: WorkplaneShape[] = [];
  for (const { label, brick, text } of brickFitTestParts(scale, locale)) {
    const built = await buildGroupedShapeFromSelection([brick, text], triangleLimit);
    if (!built.group) throw new Error(built.failureNotice || t("fitTest.failed"));
    bricks.push(canonicalizeShape({ ...built.group, id: createLocalId("brick-fit-test-brick"), name: label, color: brick.color, groupOperation: "group" }));
  }
  const bundle = groupedShape(bricks);
  if (!bundle) throw new Error(t("fitTest.failed"));
  return canonicalizeShape({ ...bundle, id: createLocalId("brick-fit-test"), name: t("brickFitTest.name"), color: bricks[0].color, groupOperation: "bundle", elevation: 0 });
}
