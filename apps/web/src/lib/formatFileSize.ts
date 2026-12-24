import { shownNumber } from "@/lib/i18n";

/** A size in bytes as people read it: "812 B", "4.5 KB" ("4,5 KB" in German), "12 KB", "1.2 MB". */
export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${shownNumber((bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0))} KB`;
  return `${shownNumber((bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0))} MB`;
}
