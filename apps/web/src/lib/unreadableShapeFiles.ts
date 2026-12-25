import { localizedThrownError } from "@/lib/userErrors";

export type UnreadableShapeFile = { name: string; error?: unknown };

/** The files that could not be read with the reason behind them, once for all files that share it: "a.lyl, b.lyl (reason); c.lyl". */
export function unreadableShapeFilesText(files: readonly UnreadableShapeFile[]): string {
  const byReason = new Map<string, string[]>();
  for (const { name, error } of files) {
    const reason = error === undefined ? "" : localizedThrownError(error).trim().replace(/[.。]$/, "");
    byReason.set(reason, [...(byReason.get(reason) ?? []), name]);
  }
  return [...byReason].map(([reason, names]) => `${names.join(", ")}${reason ? ` (${reason})` : ""}`).join("; ");
}
