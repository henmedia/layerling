import { t, tPlural } from "@/lib/i18n";
import type { LylRecoveredProject } from "@/lib/lylProject";

const MAX_NAMED_MISSING = 5;

/**
 * Formats the user-facing notice after opening the readable bodies from a partially damaged .lyl file:
 * names the missing bodies (when known), counts them, notes dropped history steps or attachments,
 * and reassures the user that the original file was not changed.
 */
export function recoveredLylProjectNotice(
  recovery: Pick<LylRecoveredProject, "missingBodies" | "droppedHistorySteps" | "droppedAttachments">,
): string {
  const parts: string[] = [];
  const missingCount = recovery.missingBodies.length;
  if (missingCount > 0) {
    const names = [...new Set(
      recovery.missingBodies
        .map((body) => body.name?.trim())
        .filter((name): name is string => Boolean(name)),
    )];
    if (names.length > 0) {
      const shown = names.slice(0, MAX_NAMED_MISSING).map((name) => `"${name}"`).join(", ");
      const list = names.length > MAX_NAMED_MISSING ? `${shown}, …` : shown;
      parts.push(tPlural(missingCount, "notice.recoveredMissingNamedOne", "notice.recoveredMissingNamedMany", { names: list }));
    } else {
      parts.push(tPlural(missingCount, "notice.recoveredMissingOne", "notice.recoveredMissingMany"));
    }
  } else {
    parts.push(t("notice.recoveredDesignCopy"));
  }
  if (recovery.droppedHistorySteps > 0) {
    parts.push(tPlural(recovery.droppedHistorySteps, "notice.recoveredDroppedHistoryOne", "notice.recoveredDroppedHistoryMany"));
  }
  if (recovery.droppedAttachments > 0) {
    parts.push(tPlural(recovery.droppedAttachments, "notice.recoveredDroppedAttachmentsOne", "notice.recoveredDroppedAttachmentsMany"));
  }
  return parts.join(" ");
}
