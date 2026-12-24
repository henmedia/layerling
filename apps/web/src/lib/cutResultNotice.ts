import { withClosedHolesNote, type buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { t } from "@/lib/i18n";

/** What a cut says about itself beside the body it made. */
export type CutResultNews = Partial<Pick<Awaited<ReturnType<typeof buildGroupedShapeFromSelection>>, "openGapEdges" | "mergeWarning" | "closedHoles">> & { group: unknown };

/** What is wrong with the body a cut made, in the words Group has for it, or undefined when nothing is. */
export function cutResultWarning({ group, openGapEdges, mergeWarning }: CutResultNews) {
  if (!group) return undefined;
  return openGapEdges ? t("status.cutLeftOpen", { count: openGapEdges }) : mergeWarning;
}

/**
 * The status message of a tool that cuts holes into a body (Cut out, Punch, a cable channel, magnet pockets, thread
 * inserts). `done` is what it says when the cut is clean. These tools said just that too when the cut left the body
 * open, and when nothing was left of the body and it was gone from the design; Group told both (GP34-80).
 */
export function cutResultNotice(done: string, result: CutResultNews) {
  if (!result.group) return t("status.groupedHoleConsumed");
  return cutResultWarning(result) ?? withClosedHolesNote(done, result.closedHoles);
}
