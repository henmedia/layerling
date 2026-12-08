/**
 * The sizes of several selected parts of one kind, set from the panel of the selection (Discussion #2293): many screw
 * holes get a new diameter in one go. Each part gets the value through the field of its own panel, so it is changed as
 * if it were selected alone and stays where it stands. Nothing links the parts afterwards.
 */
import { isNonSolidShape, shapeWithParametricSource } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The fields that are sizes, by the ids the panel of a single part gives them ("thickness" is the wall of a tube or
 * ring). Everything else a kind offers is set on one part at a time.
 */
export const SELECTION_SIZE_IDS: ReadonlySet<string> = new Set([
  "diameter", "outerDiameter", "innerDiameter", "length", "width", "height", "baseRadius", "topRadius", "thickness",
  "screwHoleSize", "screwHoleShaft", "screwHoleHeadDepth", "screwHoleAngle", "threadSize", "threadLength",
]);

type SizeProperty =
  | { type?: "range"; id: string; label: string; value: number; min: number; max: number; step?: number; disabled?: boolean; onChange: (value: number) => void }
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
    step?: number;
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
    // A value every part takes; where their limits do not overlap, the first part's.
    const min = Math.max(...ranges.map((entry) => entry.min));
    const max = Math.min(...ranges.map((entry) => entry.max));
    fields.push({
      type: "range",
      id: own.id,
      label: own.label,
      value: own.value,
      mixed: ranges.some((entry) => Math.abs(entry.value - own.value) > 1e-6),
      min: min <= max ? min : own.min,
      max: min <= max ? max : own.max,
      step: own.step,
      apply: (value) => ranges.forEach((entry) => entry.onChange(value)),
      applyPercent: (percent) => ranges.forEach((entry) => entry.onChange(Math.max(entry.min, entry.value * (percent / 100)))),
    });
  }
  return fields;
}
