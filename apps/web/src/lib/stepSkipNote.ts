import { t } from "@/lib/i18n";
import { displayShapeName } from "@/lib/shapeCatalog";
import type { SkippedShape } from "@/lib/stepExport";
import type { WorkplaneShape } from "@/types/layerling";

/** What stayed out of a STEP file and why, as the end of the export's message (#184); empty when nothing did. */
export function stepSkipNote(skipped: readonly SkippedShape[], shapes: readonly WorkplaneShape[]): string {
  if (skipped.length === 0) return "";
  const named = skipped.slice(0, 3).map((entry) => {
    const matched = shapes.find((shape) => shape.name === entry.name && shape.kind === entry.kind);
    const name = matched ? displayShapeName(matched) : displayShapeName({ name: entry.name, kind: entry.kind });
    // Of a text only some letters: "Sign: M", as the rest of it is in the file.
    return t("status.exportStepSkippedItem", { name: entry.letters ? `${name}: ${entry.letters}` : name, reason: t(`status.exportStepSkip.${entry.code}`) });
  });
  const more = skipped.length > 3 ? t("status.exportStepSkippedMore", { count: skipped.length - 3 }) : "";
  return t("status.exportStepSkippedList", { list: named.join(", ") + more });
}

/**
 * The message of an export that wrote nothing: that STEP cannot carry it, and of each body why. Without the reason a
 * plate read from an STL looked like a design with nothing in it. Null for any other error.
 */
export function stepNothingMessage(error: unknown, shapes: readonly WorkplaneShape[]): string | null {
  if (!(error instanceof Error) || error.name !== "StepExportEmptyError") return null;
  return t("status.exportStepNothing") + stepSkipNote((error as { skipped?: readonly SkippedShape[] }).skipped ?? [], shapes);
}
