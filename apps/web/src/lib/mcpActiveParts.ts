import type { CookieCutterOptions } from "@/lib/cookieCutter";
import type { HolePatternSettings } from "@/lib/holePattern";
import { LID_HINGE_TYPES, lidClickBumpsFit, lidFlipTopFits, lidGasketFits, lidGripFits, lidHandleFits, lidHingeHasDots, lidHingeStyle, lidIsBayonet, lidLabelsFit, lidLatchesFit, lidSlides, lidTakesMagnets, lidTopEdgeFits, type LidOptions } from "@/lib/lidTool";
import { MOLD_CAST_MATERIAL_DATA, type MoldAxis, type MoldOptions } from "@/lib/moldTool";

/*
 * The numbers a tool worked with, for the note that says which were brought to a limit (mcpLimits.ts). A number of a part
 * that is switched off was brought to the limit too, but changed nothing: it is left out here, as the panels hide it.
 */

type Used = Record<string, number | null>;

/** The numbers of `options` under `keys`. */
function pick<T extends object>(options: T, ...keys: readonly (keyof T & string)[]): Used {
  return Object.fromEntries(keys.map((key) => [key, options[key]])) as Used;
}

/** The bridges and the imprint belong to the inner walls; a plate holds these in the bridges' place, a separate stamp replaces them. */
export function mcpCookieCutterUsed(options: CookieCutterOptions): Used {
  if (options.stamp) {
    return {
      ...pick(options, "wall", "height", "rim", "rimHeight", "edge", "fillet", "stampClearance", "stampThickness", "stampRelief"),
      ...(options.stampHandle ? pick(options, "stampPocketFit") : {}),
    };
  }
  return {
    ...pick(options, "wall", "height", "rim", "rimHeight", "edge", "plate", "fillet"),
    ...(options.inner ? pick(options, "imprint") : {}),
    ...(options.inner && !options.plate ? pick(options, "bridgeCount", "bridge", "bridgeHeight") : {}),
  };
}

/** `axis` is the way the mold opens as it was made: a mold that opens upwards is not poured through the seam. */
export function mcpMoldUsed(options: MoldOptions, axis?: MoldAxis): Used {
  const { kind } = options;
  if (kind === "die") {
    return {
      ...pick(options, "material", "base"),
      ...(options.dieMode !== "relief" ? pick(options, "depth") : {}),
      ...(options.dieMode === "form" ? pick(options, "rounding") : {}),
      ...(options.pins ? pick(options, "pinDiameter", "pinFit") : {}),
    };
  }
  const two = kind === "twoPart";
  const four = two && options.pieces === "four";
  const seam = two && !four && options.pour === "seam" && (axis === undefined || axis === "x" || axis === "y");
  const own = two && options.ownOpenings && !four && !seam;
  const sprue = kind === "skin" || own || ((two || kind === "halves") && options.sprue);
  const rigid = MOLD_CAST_MATERIAL_DATA[kind === "halves" ? options.moldMaterial : options.castMaterial].rigid;
  return {
    ...pick(options, "allowance", "mixA", "mixB", "price"),
    ...(kind !== "slip" || options.slipMake === "cases" ? pick(options, "wall") : {}),
    ...(kind === "box" || kind === "skin" || kind === "halves" || kind === "slip" ? pick(options, "gap") : {}),
    ...(kind !== "twoPart" && kind !== "slip" ? pick(options, "floor") : {}),
    ...(kind === "box" ? pick(options, "above") : {}),
    ...(two || kind === "core" || kind === "halves" || kind === "slip" ? pick(options, "shrinkage") : {}),
    ...(two || kind === "core" || kind === "tray" ? pick(options, "density") : {}),
    ...(options.keys && (two || kind === "core" || kind === "halves" || kind === "slip") ? pick(options, "keySize", "keyFit") : {}),
    ...((two || kind === "halves") && !four && !options.autoParting ? pick(options, "parting") : {}),
    ...((two || kind === "halves") && !four && rigid ? pick(options, "draftLimit") : {}),
    ...(two && options.direction === "free" ? pick(options, "openTilt", "openTurn") : {}),
    ...(sprue ? pick(options, "sprueDiameter") : {}),
    ...(own || (options.vents && (kind === "skin" || (two && options.sprue))) ? pick(options, "ventDiameter") : {}),
    ...(two && options.sprue && !own && !four && !seam ? pick(options, "sprueShiftX", "sprueShiftY") : {}),
    ...(two && sprue && options.wick ? pick(options, "wickDiameter") : {}),
    ...(two && !four && options.ears ? pick(options, "boltDiameter") : {}),
    ...((two && !four && options.screws) || (kind === "skin" && options.shellSplit) ? pick(options, "screwDiameter") : {}),
    ...(kind === "core" && options.drain ? pick(options, "drainDiameter") : {}),
  };
}

const LATCH_NUMBERS: Record<LidOptions["latchStyle"], readonly (keyof LidOptions)[]> = {
  clip: ["latchWidth", "latchGrip"], snap: ["latchWidth", "snapUndercut"], draw: ["latchWidth", "drawClamp"], turn: ["turnLength"], hook: ["hookLength"],
  bolt: ["boltDiameter", "boltPlay", "boltTravel"], slider: ["sliderWidth", "sliderPlay"],
};

/** `stops` says whether the lid got the bumps of slideStops: that depends on the box's dividers, not on the settings alone. */
export function mcpLidUsed(options: LidOptions, stops: boolean): Used {
  const { type } = options;
  const turned = type === "screw" || type === "screwIn" || lidIsBayonet(options);
  const hinged = options.hinge && LID_HINGE_TYPES.includes(type);
  const dots = lidHingeHasDots(options);
  const style = lidHingeStyle(options);
  const latches = lidLatchesFit(options) && !(hinged && style === "pivot");
  const grip = lidGripFits(options);
  return {
    ...pick(options, "thickness", "gap"),
    ...(!turned && type !== "slide" && !(type === "flat" && !options.stackTop) ? pick(options, "depth") : {}),
    ...(type !== "flat" && type !== "slide" ? pick(options, "wall") : {}),
    ...(options.magnets && lidTakesMagnets(options) ? pick(options, "magnetDiameter", "magnetHeight", "magnetGap") : {}),
    ...(hinged ? pick(options, "hingeGap", "hingePinPlay") : {}),
    ...(hinged && dots ? pick(options, "hingeDotReach") : {}),
    ...(hinged && !dots ? pick(options, "hingePin") : {}),
    ...(hinged && !dots && style !== "pivot" ? pick(options, "hingeKnuckles") : {}),
    ...(options.clickBumps && lidClickBumpsFit(options) ? pick(options, "clickBumpHeight") : {}),
    ...(stops ? pick(options, "slideStopHeight") : {}),
    ...(options.handle === "notch" && lidHandleFits(options) && !lidSlides(options) && !hinged ? pick(options, "notches") : {}),
    ...(type === "screwIn" || (type === "screw" && options.threadStandard === "own") ? pick(options, "threadPitch", "threadTurns", "threadOffset") : {}),
    ...(lidIsBayonet(options) ? pick(options, "bayonetLugs", "bayonetDepth", "bayonetAxialGap", "bayonetDetent", "bayonetTurn") : {}),
    ...(type === "slide" ? pick(options, "slideFrame") : {}),
    ...(options.flipTop && lidFlipTopFits(options) ? pick(options, "flipTopOpening") : {}),
    ...(options.topEdge !== "square" && lidTopEdgeFits(options) ? pick(options, "topEdgeSize") : {}),
    ...(grip ? pick(options, "gripNotches") : {}),
    ...(grip && options.gripNotches > 0 ? pick(options, "gripWidth", "gripDepth") : {}),
    ...(latches ? pick(options, "latches") : {}),
    ...(latches && options.latches > 0 && !options.hinge ? pick(options, "latchSides") : {}),
    ...(latches && options.latches > 0 ? pick(options, ...LATCH_NUMBERS[options.latchStyle]) : {}),
    ...(options.gasket && lidGasketFits(options) ? pick(options, "gasketWidth", "gasketDepth", "gasketRise") : {}),
    ...(options.labelSide !== "none" && lidLabelsFit(options) ? pick(options, "labelTurn", "labelSize", "labelSpacing") : {}),
  };
}

/**
 * The settings under the names the command takes them by. What is out of range was refused before; what is left gives way
 * to the other settings. `closedWall` is a round wall that goes all the way round, where a number per row sets the spacing.
 * A turn of a hole is not named: half a turn on, the hole looks the same, and it is only written differently.
 */
export function mcpHolePatternUsed(settings: HolePatternSettings, closedWall: boolean): Record<string, number | null | undefined> {
  const { arrangement } = settings;
  const rack = arrangement === "corners" && settings.rack === true;
  const rows = arrangement === "grid" || arrangement === "staggered";
  const shared = arrangement === "corners" || (arrangement === "perimeter" && settings.perimeterBy === "count") || (rows && closedWall && (settings.perRow ?? 0) > 0);
  const head = settings.form === "round" && !rack ? settings.holeType : "plain";
  return {
    ...(rack ? {} : { size: settings.size, margin: settings.margin }),
    ...(shared ? {} : { spacing: settings.spacing }),
    ...(rows ? { rowSpacing: settings.rowSpacing, perRow: settings.perRow, rows: settings.rowCount, border: settings.edgeBorder } : {}),
    ...(arrangement === "random" ? { sizeSpread: settings.randomSizeSpread, turnSpread: settings.randomTurnSpread } : {}),
    ...(settings.topLayer ? { topLayer: settings.topLayerThickness } : { depth: settings.depth }),
    ...(head === "counterbore" || head === "countersink" ? { headSize: settings.headSize } : {}),
    ...(head === "counterbore" ? { headDepth: settings.headDepth } : {}),
  };
}
