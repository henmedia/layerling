/**
 * The sizes of several selected parts of one kind, set from the panel of the selection (Discussion #2293): many screw
 * holes get a new diameter in one go. Each part gets the value through the field of its own panel, so it is changed as
 * if it were selected alone and stays where it stands. Nothing links the parts afterwards.
 */
import { POSITION_TYPED_LIMIT } from "@/lib/workplaneSettings";
import { isNonSolidShape, shapeWithParametricSource } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const TYPED_ABOVE_SLIDER_MAX_IDS: ReadonlySet<string> = new Set([
  "length", "width", "height", "diameter", "baseRadius", "topRadius", "outerDiameter", "innerDiameter", "starOuterSize", "starInnerSize",
  "crescentThickness", "honeycombCellSize", "honeycombWallThickness", "honeycombFrameWidth", "pattiesGap", "pattiesFrame", "pattiesChamfer",
  "pattiesFanTop", "pattiesFanBottom", "pattiesFanSide", "bentTubeSize", "bentTubeBendRadius", "coveRadius", "eggHeight", "shapedEdge",
]);

/**
 * Whether a typed value may go beyond the slider's end. A cylinder's diameter and a cone's radii too (drucktipps3d
 * forum: a cylinder of 198 mm was cut to 160); such a value stops at POSITION_TYPED_LIMIT, any other at the slider's max.
 */
export function allowsTypedAboveSliderMax(id: string) {
  return TYPED_ABOVE_SLIDER_MAX_IDS.has(id) || id.endsWith("Length") || id.endsWith("Width");
}

/** The highest value a field takes when typed, the same rule for one part and for a share of several (Antigravity, round 31). */
export function typedSizeCeiling(id: string, sliderMax: number) {
  return allowsTypedAboveSliderMax(id) ? Math.max(sliderMax, POSITION_TYPED_LIMIT) : sliderMax;
}

/**
 * The fields that are sizes, by the ids the panel of a single part gives them ("thickness" is the wall of a tube or
 * ring). Everything else a kind offers is set on one part at a time.
 */
export const SELECTION_SIZE_IDS: ReadonlySet<string> = new Set([
  "diameter", "outerDiameter", "innerDiameter", "length", "width", "height", "baseRadius", "topRadius", "thickness",
  "screwHoleSize", "screwHoleShaft", "screwHoleHeadDepth", "screwHoleAngle", "threadSize", "threadLength", "washerSize", "eggWidth", "eggHeight", "letterSize", "turningKnobDiameter", "turningKnobLength", "turningKnobHexSize",
  "shelfConnectorBoardThickness", "shelfConnectorClearance", "shelfConnectorArmLength", "shelfConnectorGripDepth", "shelfConnectorWall", "shelfConnectorBase", "shelfConnectorBrace", "shelfConnectorBraceSize", "shelfConnectorScrewHole", "shelfConnectorScrewHead",
  "pipeFittingBendRadius", "pipeFittingMiddleLength", "pipeFittingWall", "pipeFittingClearance", "pipeFittingEndADiameter", "pipeFittingEndALength", "pipeFittingEndACentre", "pipeFittingEndBDiameter", "pipeFittingEndBLength", "pipeFittingEndBCentre", "pipeFittingEndCDiameter", "pipeFittingEndCLength", "pipeFittingEndDDiameter", "pipeFittingEndDLength",
  "bellEnd", "bellDepth", "bellClearance", "channelDovetail", "channelDovetailGap", "channelBranch", "channelBranchLength",
]);

type SizeProperty =
  | { type?: "range"; id: string; label: string; value: number; min: number; /** The least a typed value may be, below the slider's start. */ typedMin?: number; max: number; /** The most a typed value may be, past the slider's end. */ typedMax?: number; step?: number; stepFixed?: boolean; gap?: { from: number; to: number; typedUp?: boolean }; disabled?: boolean; onChange: (value: number) => void }
  | { type: "select"; id: string; label: string; value: string; options: Array<{ value: string; label: string; group?: string }>; disabled?: boolean; onChange: (value: string) => void };

export type SelectionSizeField =
  | {
    type: "range";
    id: string;
    label: string;
    /** The first part's value; with `mixed` the field shows none. */
    value: number;
    mixed: boolean;
    min: number;
    max: number;
    typedMin?: number;
    typedMax?: number;
    step?: number;
    stepFixed?: boolean;
    gap?: { from: number; to: number; typedUp?: boolean };
    /** The same value for every part. */
    apply: (value: number) => void;
    /** "120%": every part gets that share of its own value. */
    applyPercent: (percent: number) => void;
  }
  | {
    type: "select";
    id: string;
    label: string;
    value: string;
    mixed: boolean;
    options: Array<{ value: string; label: string; group?: string }>;
    apply: (value: string) => void;
  };

/** Whether these parts have sizes to set together: two or more of one kind, none of them a group or a ruler. */
export function selectionTakesSizes(shapes: readonly WorkplaneShape[]) {
  if (shapes.length < 2) return false;
  const first = shapeWithParametricSource(shapes[0]);
  return shapes.every((shape) => {
    const built = shapeWithParametricSource(shape);
    return !shape.groupedShapes?.length
      && !isNonSolidShape(shape)
      && built.kind === first.kind
      && Boolean(built.sketchProfile) === Boolean(first.sketchProfile)
      && built.sketchOperation === first.sketchOperation;
  });
}

/**
 * The size fields every part has under the same name, in the first part's order. `lists` holds each part's own
 * properties. A measure named differently on one part - a body turned by right angles calls its measures by the way
 * they run now (#230) - means something else there and is left out.
 */
export function selectionSizeFields(lists: ReadonlyArray<ReadonlyArray<{ id: string; type?: string }>>): SelectionSizeField[] {
  const parts = lists as ReadonlyArray<ReadonlyArray<SizeProperty>>;
  if (parts.length < 2) return [];
  const fields: SelectionSizeField[] = [];
  for (const own of parts[0]) {
    if (!SELECTION_SIZE_IDS.has(own.id)) continue;
    const all = parts.map((list) => list.find((entry) => entry.id === own.id));
    if (!all.every((entry): entry is SizeProperty => Boolean(entry) && !entry?.disabled && entry?.type === own.type && entry?.label === own.label)) continue;
    if (own.type === "select") {
      const selects = all as Array<Extract<SizeProperty, { type: "select" }>>;
      fields.push({
        type: "select",
        id: own.id,
        label: own.label,
        value: own.value,
        mixed: selects.some((entry) => entry.value !== own.value),
        options: own.options.filter((option) => selects.every((entry) => entry.options.some((other) => other.value === option.value))),
        apply: (value) => selects.forEach((entry) => entry.onChange(value)),
      });
      continue;
    }
    const ranges = all as Array<Extract<SizeProperty, { type?: "range" }>>;
    // A value every part takes; where their limits do not overlap, the first part's. One part's slider that stops early
    // (the walls of a tube) stops the shared one, but does not hold back a size typed for all of them.
    const least = (entry: { min: number; typedMin?: number }) => Math.min(entry.min, entry.typedMin ?? entry.min);
    const min = Math.max(...ranges.map((entry) => entry.min));
    const typedMin = ranges.some((entry) => entry.typedMin !== undefined) ? Math.max(...ranges.map(least)) : undefined;
    const max = Math.min(...ranges.map((entry) => entry.max));
    const typedMax = ranges.every((entry) => entry.typedMax !== undefined) ? Math.min(...ranges.map((entry) => entry.typedMax!)) : undefined;
    const stepFixed = ranges.every((entry) => entry.stepFixed && entry.step === own.step) ? true : undefined;
    const gap = own.gap && ranges.every((entry) => entry.gap && entry.gap.from === own.gap!.from && entry.gap.to === own.gap!.to) ? own.gap : undefined;
    fields.push({
      type: "range",
      id: own.id,
      label: own.label,
      value: own.value,
      mixed: ranges.some((entry) => Math.abs(entry.value - own.value) > 1e-6),
      min: min <= max ? min : own.min,
      typedMin,
      max: min <= max ? max : own.max,
      typedMax,
      step: own.step,
      stepFixed,
      gap,
      apply: (value) => ranges.forEach((entry) => entry.onChange(value)),
      // Each part's share stops where a value typed into its own field would (Antigravity, round 31: 100000% had no ceiling).
      applyPercent: (percent) => ranges.forEach((entry) => entry.onChange(Math.min(entry.typedMax ?? typedSizeCeiling(own.id, entry.max), Math.max(least(entry), entry.value * (percent / 100))))),
    });
  }
  return fields;
}
