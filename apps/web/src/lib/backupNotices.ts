import { t, tPlural } from "@/lib/i18n";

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
  return parts.length ? parts.join(" ") : t("notice.backupEmpty");
}

/** What became of the custom shapes of a backup brought back, "" when it held none. One sentence: both count the added ones. */
export function restoredShapesNotice(shapes: { added: number; skipped: number; unreadable: readonly string[] }) {
  if (shapes.unreadable.length > 0) return `${tPlural(shapes.added, "status.myShapesLoadFailed", "status.myShapesLoadFailed", { names: shapes.unreadable.join(", ") })}.`;
  return shapes.added > 0 || shapes.skipped > 0 ? t("notice.backupShapesRestored", { count: shapes.added, skipped: shapes.skipped }) : "";
}
