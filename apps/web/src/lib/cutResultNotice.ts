import { withClosedHolesNote, type buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { t, tPlural } from "@/lib/i18n";

/** What a cut says about itself beside the body it made. */
export type CutResultNews = Partial<Pick<Awaited<ReturnType<typeof buildGroupedShapeFromSelection>>, "openGapEdges" | "mergeWarning" | "closedHoles">> & {
  group: unknown;
  loosePiecesRemoved?: number;
  loosePiecesLeft?: number;
  looseRemovalAttempted?: boolean;
};

/** What is wrong with the body a cut made, in the words Group has for it, or undefined when nothing is. */
export function cutResultWarning({ group, openGapEdges, mergeWarning }: CutResultNews) {
  if (!group) return undefined;
  return openGapEdges ? tPlural(openGapEdges, "status.cutLeftOpenOne", "status.cutLeftOpen") : mergeWarning;
}

/** Two bodies cut in one step, as one result: gaps and closed holes counted together, the first one's warning before the second's. */
export function joinedCutNews(first: CutResultNews, second: CutResultNews | null): CutResultNews {
  if (!second) return first;
  return {
    group: first.group,
    openGapEdges: (first.openGapEdges ?? 0) + (second.openGapEdges ?? 0),
    mergeWarning: first.mergeWarning ?? second.mergeWarning,
    closedHoles: (first.closedHoles ?? 0) + (second.closedHoles ?? 0),
    loosePiecesRemoved: (first.loosePiecesRemoved ?? 0) + (second.loosePiecesRemoved ?? 0),
    loosePiecesLeft: (first.loosePiecesLeft ?? 0) + (second.loosePiecesLeft ?? 0),
    looseRemovalAttempted: Boolean(first.looseRemovalAttempted || second.looseRemovalAttempted),
  };
}

/**
 * The status message of a tool that cuts holes into a body (Cut out, Punch, a cable channel, magnet pockets, thread
 * inserts). `done` is what it says when the cut is clean. These tools said just that too when the cut left the body
 * open, and when nothing was left of the body and it was gone from the design; Group told both (GP34-80).
 */
export function cutResultNotice(done: string, result: CutResultNews) {
  if (!result.group) return t("status.groupedHoleConsumed");
  const warning = cutResultWarning(result);
  if (warning) return warning;
  const base = withClosedHolesNote(done, result.closedHoles);
  const joinSentence = (head: string, tail: string) => `${/[.!?。]$/.test(head) ? head : `${head}.`} ${tail}`;
  let out = base;
  if (result.loosePiecesRemoved && result.loosePiecesRemoved > 0) {
    out = joinSentence(out, tPlural(result.loosePiecesRemoved, "status.cutLooseRemovedOne", "status.cutLooseRemovedMany"));
  }
  if (result.loosePiecesLeft && result.loosePiecesLeft > 0) {
    const attempted = Boolean(result.looseRemovalAttempted || (result.loosePiecesRemoved && result.loosePiecesRemoved > 0));
    out = joinSentence(
      out,
      attempted
        ? tPlural(result.loosePiecesLeft, "status.cutLooseCouldNotRemoveOne", "status.cutLooseCouldNotRemoveMany")
        : tPlural(result.loosePiecesLeft, "status.cutLooseLeftOne", "status.cutLooseLeftMany"),
    );
  }
  return out;
}

/** The same for an answer over the AI bridge: what is wrong with the body, and how many small holes were closed. */
export function cutResultAnswer(result: CutResultNews): { warning?: string; closedHoles?: number } {
  const warning = cutResultWarning(result);
  return { ...(warning ? { warning } : {}), ...(result.closedHoles ? { closedHoles: result.closedHoles } : {}) };
}
