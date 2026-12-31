/**
 * The format last chosen in the export window (Discussion #2686). Kept in browser storage so the
 * next export starts on the same format; browser storage may be blocked or hold an unknown value,
 * in which case the window falls back to STL without overwriting what was stored.
 *
 * The list is in the order the window offers them, layerling's own design format first; the marker
 * positions of .export-format-slider in globals.css follow it.
 */
export const EXPORT_FORMATS = ["lyl", "stl", "3mf", "obj", "step", "svg", "dxf", "png", "drawing"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const DEFAULT_EXPORT_FORMAT: ExportFormat = "stl";
export const EXPORT_FORMAT_STORAGE_KEY = "layerling.exportFormat";

export function normalizeExportFormat(
  value: unknown,
  available: readonly ExportFormat[] = EXPORT_FORMATS,
): ExportFormat {
  if (
    typeof value === "string"
    && (EXPORT_FORMATS as readonly string[]).includes(value)
    && available.includes(value as ExportFormat)
  ) {
    return value as ExportFormat;
  }
  return available.includes(DEFAULT_EXPORT_FORMAT)
    ? DEFAULT_EXPORT_FORMAT
    : (available[0] ?? DEFAULT_EXPORT_FORMAT);
}

export function readExportFormat(
  storage?: Pick<Storage, "getItem"> | null,
  available: readonly ExportFormat[] = EXPORT_FORMATS,
): ExportFormat {
  try {
    const target = storage === undefined
      ? (typeof window !== "undefined" ? window.localStorage : null)
      : storage;
    return normalizeExportFormat(target?.getItem(EXPORT_FORMAT_STORAGE_KEY) ?? null, available);
  } catch {
    return normalizeExportFormat(null, available);
  }
}

export function writeExportFormat(
  format: ExportFormat,
  storage?: Pick<Storage, "setItem"> | null,
): void {
  try {
    const target = storage === undefined
      ? (typeof window !== "undefined" ? window.localStorage : null)
      : storage;
    target?.setItem(EXPORT_FORMAT_STORAGE_KEY, format);
  } catch {
    // Without storage the choice holds until the window closes.
  }
}
