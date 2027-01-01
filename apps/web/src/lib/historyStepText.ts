import { getLanguage, translate, translatePlural, shownNumber, type MessageKey } from "@/lib/i18n";
import type { Language } from "@/lib/languages";
import { historyStepShapeNames, type HistoryStepDescription, type HistoryStepDetail } from "@/lib/historyStepDescription";
import { currentLengthUnitLabel, formatLengthMm } from "@/lib/measurementUnits";
import { displayShapeNameIn } from "@/lib/shapeCatalog";

/*
 * A step of the history as one line (#1023): its sentence and, where it set a measure, that measure in
 * brackets - "Rounded the edges of Box (5 mm)". The undo and redo buttons, their messages and the
 * History view all read it this way.
 */

/** A decimal without the zeros a fixed accuracy pads it with: 5.00 is 5, 2.50 is 2.5; inch fractions stay. */
function trimmed(value: string) {
  return /^-?\d+\.\d+$/.test(value) ? value.replace(/\.?0+$/, "") : value;
}

/** The measure in the workspace's unit, or in millimetres with `millimetres` (for the AI tools). */
export function historyStepDetailText(detail: HistoryStepDetail, accuracy: number, millimetres = false): string {
  const length = (mm: number) => (millimetres ? trimmed(mm.toFixed(accuracy)) : shownNumber(trimmed(formatLengthMm(mm, accuracy))));
  const unit = millimetres ? "mm" : currentLengthUnitLabel();
  if (detail.kind === "angle") {
    const degrees = trimmed(detail.degrees.toFixed(Math.min(accuracy, 2)));
    return `${millimetres ? degrees : shownNumber(degrees)}°`;
  }
  if (detail.kind === "length") return `${length(detail.mm)} ${unit}`;
  return `${detail.mm.map(length).join(" × ")} ${unit}`;
}

const COUNTED_HISTORY_STEP_KEYS = new Set<MessageKey>([
  "historyStep.copiesOf",
  "historyStep.grouped",
  "historyStep.splitOne",
]);

/** The step's values with editor-assigned shape names shown in `language`, like the object list. */
function resolvedStepValues(language: Language, step: HistoryStepDescription): Record<string, string | number> | undefined {
  const shapeNames = historyStepShapeNames(step);
  if (!shapeNames || !step.values) return step.values;
  const values: Record<string, string | number> = { ...step.values };
  for (const [key, shape] of Object.entries(shapeNames)) {
    values[key] = displayShapeNameIn(language, shape);
  }
  return values;
}

/** The step's sentence; one about several objects in the plural form the language has for their number. */
function stepSentence(language: Language, step: HistoryStepDescription): string {
  const values = resolvedStepValues(language, step);
  const count = values?.count;
  return typeof count === "number" && (step.key.endsWith("Many") || COUNTED_HISTORY_STEP_KEYS.has(step.key))
    ? translatePlural(language, count, step.key, step.key, values)
    : translate(language, step.key, values);
}

/** Wrap a left-to-right measure string in bidi isolates for Arabic and Hebrew so numbers and units stay in order. */
function isolateRtlMeasure(language: Language, text: string, detail: HistoryStepDetail): string {
  return detail.kind === "size" && (language === "ar" || language === "he") ? `\u2066${text}\u2069` : text;
}

/** The step in the interface's language, with its measure. */
export function historyStepText(step: HistoryStepDescription, accuracy: number): string {
  const language = getLanguage();
  const sentence = stepSentence(language, step);
  return step.detail ? `${sentence} (${isolateRtlMeasure(language, historyStepDetailText(step.detail, accuracy), step.detail)})` : sentence;
}

/** The step in one language with its measure in millimetres, as AI tools read it. */
export function historyStepTextIn(language: Language, step: HistoryStepDescription): string {
  const sentence = stepSentence(language, step);
  return step.detail ? `${sentence} (${isolateRtlMeasure(language, historyStepDetailText(step.detail, 2, true), step.detail)})` : sentence;
}
