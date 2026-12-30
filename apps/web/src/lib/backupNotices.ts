import { unreadableShapeFilesText } from "@/lib/unreadableShapeFiles";
import { getLanguage, t, tPlural } from "@/lib/i18n";

/** What ends a sentence where it is not a full stop; Thai has nothing, its sentences stand apart by the space. */
const SENTENCE_END: Partial<Record<ReturnType<typeof getLanguage>, string>> = { ja: "\u3002", "zh-cn": "\u3002", "zh-tw": "\u3002", th: "" };

/** A notice that has ended: a sentence's end or a colon, also inside brackets and quotes of any language. */
const ENDED = /[.!?\u2026\u3002\uFF01\uFF1F:\uFF1A](?:\s*[)\]"'\u2019\u201C\u201D\u00BB\u203A\u300D\u300F\uFF09\u3011])*$/;

/** Notices one after the other in one message: each but the last ends as a sentence, as most of them have no full stop of their own. */
export function joinNotices(notices: readonly string[]) {
  const end = SENTENCE_END[getLanguage()] ?? ".";
  return notices.map((notice, index) => {
    if (index === notices.length - 1) return notice;
    const text = notice.trimEnd();
    return ENDED.test(text) ? text : `${text}${end}`;
  }).join(" ");
}

/** What stands for the custom shapes in `notice.backupSkipped` when their library cannot be read as a whole. */
export function unreadableLibraryName() {
  return `${t("myShapes.title")} (${t("error.libraryOpen")})`;
}

/** A backup that holds nothing: the shapes that could not be read are named, and a list the server cut short is said. */
export function emptyBackupNotice(unreadable: readonly string[], truncated = false) {
  const parts = [
    ...(unreadable.length ? [t("notice.backupSkipped", { count: unreadable.length, names: unreadable.join("; ") })] : []),
    ...(truncated ? [t("notice.backupTruncated")] : []),
  ];
  return parts.length ? joinNotices(parts) : t("notice.backupEmpty");
}

/** What became of the custom shapes of a backup brought back, "" when it held none. One sentence: both count the added ones. */
export function restoredShapesNotice(shapes: { added: number; skipped: number; unreadable: readonly string[]; unreadableErrors?: readonly unknown[] }) {
  if (shapes.unreadable.length > 0) return `${tPlural(shapes.added, "status.myShapesLoadFailedOne", "status.myShapesLoadFailed", { names: unreadableShapeFilesText(shapes.unreadable.map((name, index) => ({ name, error: shapes.unreadableErrors?.[index] }))) })}.`;
  return shapes.added > 0 || shapes.skipped > 0 ? t("notice.backupShapesRestored", { count: shapes.added, skipped: shapes.skipped }) : "";
}
