export type ProjectExportFormat = "stl" | "3mf" | "obj" | "step" | "svg" | "dxf" | "pdf" | "png" | "lyl" | "zip" | "mp4" | "webm" | "gif";

/** Maximum base-name length suggested to the browser's save picker (#2345): leaves room for deep Windows folder paths. */
export const MAX_PICKER_BASE_LENGTH = 64;
const PICKER_TAIL_LENGTH = 16;
const PICKER_ELLIPSIS = "…";

/** Prefix of `text` of at most `maxUnits` UTF-16 code units, never splitting a surrogate pair. */
export function sliceStartSafe(text: string, maxUnits: number): string {
  let out = "";
  for (const ch of text) {
    if (out.length + ch.length > maxUnits) break;
    out += ch;
  }
  return out;
}

/** Suffix of `text` of at most `maxUnits` UTF-16 code units, never splitting a surrogate pair. */
function sliceEndSafe(text: string, maxUnits: number): string {
  const chars = Array.from(text);
  let length = 0;
  let start = chars.length;
  while (start > 0 && length + chars[start - 1].length <= maxUnits) {
    start -= 1;
    length += chars[start].length;
  }
  return chars.slice(start).join("");
}

const WINDOWS_RESERVED_NAME = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;

function safeExportBase(base: string, maxLength: number): string {
  if (!base) return "layerling design";
  if (!WINDOWS_RESERVED_NAME.test(base)) return base;
  return sliceStartSafe(`_${base}`, maxLength).replace(/[. ]+$/g, "") || "_layerling";
}

/**
 * Shortens a suggested file name for `showSaveFilePicker` so its base name is at most 64 characters (#2345).
 * Keeps the start and the last ~16 characters so distinguishing endings like "v2" or "- Plate 2" survive.
 */
export function shortenPickerFileName(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  const rawBase = dot > 0 ? fileName.slice(0, dot) : fileName;
  const ext = dot > 0 ? fileName.slice(dot) : "";
  const cleanBase = rawBase.replace(/[. ]+$/g, "");
  // Count the Windows device-name prefix before shortening so it cannot slice off the tail (e.g. "- Plate 2").
  const safeBase = WINDOWS_RESERVED_NAME.test(cleanBase) ? `_${cleanBase}` : cleanBase;
  if (safeBase.length <= MAX_PICKER_BASE_LENGTH) {
    return `${safeExportBase(safeBase, MAX_PICKER_BASE_LENGTH)}${ext}`;
  }
  const tail = sliceEndSafe(safeBase, PICKER_TAIL_LENGTH).replace(/^ +/g, "");
  const headBudget = MAX_PICKER_BASE_LENGTH - PICKER_ELLIPSIS.length - tail.length;
  const head = sliceStartSafe(safeBase, headBudget).replace(/[. ]+$/g, "");
  const shortened = (head ? `${head}${PICKER_ELLIPSIS}${tail}` : tail).replace(/[. ]+$/g, "");
  return `${safeExportBase(shortened, MAX_PICKER_BASE_LENGTH)}${ext}`;
}

const MAX_EXPORT_BASE_LENGTH = 120;
/** Stem character limit enforced by both shared-project servers (`route.ts`, `store.php`). */
export const SERVER_EXPORT_STEM_LENGTH = 115;

function cleanExportName(name: string) {
  return name
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "");
}

export function projectExportFileName(projectName: string, format: ProjectExportFormat) {
  const safeProjectName = sliceStartSafe(cleanExportName(projectName), MAX_EXPORT_BASE_LENGTH).replace(/[. ]+$/g, "");
  return `${safeExportBase(safeProjectName, MAX_EXPORT_BASE_LENGTH)}.${format}`;
}

/**
 * A name with a suffix that must survive the length limit of `projectExportFileName`, such as " - Plate 2" of
 * "One file per plate": the name is shortened before the suffix, so that long names do not give every plate
 * the same file name in the ZIP (round 35, 20.2).
 */
export function projectNameWithSuffix(projectName: string, suffix: string, maxLength = MAX_EXPORT_BASE_LENGTH) {
  const cleanedSuffix = cleanExportName(suffix);
  const tail = cleanedSuffix ? `${/^\s/.test(suffix) ? " " : ""}${cleanedSuffix}` : "";
  if (tail.length >= maxLength) {
    const safeTail = WINDOWS_RESERVED_NAME.test(cleanedSuffix) ? `_${cleanedSuffix}` : cleanedSuffix;
    if (safeTail.length <= maxLength) return safeTail;
    const end = sliceEndSafe(safeTail, PICKER_TAIL_LENGTH).replace(/^ +/g, "");
    const startBudget = maxLength - PICKER_ELLIPSIS.length - end.length;
    const start = sliceStartSafe(safeTail, startBudget).replace(/[. ]+$/g, "");
    const shortened = (start ? `${start}${PICKER_ELLIPSIS}${end}` : end).replace(/[. ]+$/g, "");
    return safeExportBase(shortened, maxLength);
  }
  const room = maxLength - tail.length;
  const base = cleanExportName(projectName);
  // Check after truncation too: cutting the name before a dot-prefixed suffix can expose CON/NUL/COM1.
  let head = sliceStartSafe(base, room).replace(/[. ]+$/g, "");
  if (head && WINDOWS_RESERVED_NAME.test(`${head}${tail}`)) {
    head = sliceStartSafe(`_${base}`, room).replace(/[. ]+$/g, "");
  }
  const fallback = sliceStartSafe("layerling design", room).replace(/[. ]+$/g, "");
  return `${head || fallback}${tail}`;
}

/**
 * The file name both servers (`route.ts` and `store.php`) write an export under: strips path separators, leading dots
 * and whitespace, truncates the stem to 115 Unicode characters, and neutralizes page/script endings.
 */
export function serverExportFileName(requestedName: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(requestedName);
  if (!match) return requestedName;
  const extension = match[1].toLowerCase();
  const rawStem = requestedName.slice(0, -(extension.length + 1));
  const base = rawStem.slice(Math.max(rawStem.lastIndexOf("/"), rawStem.lastIndexOf("\\")) + 1);
  const cleaned = base
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+/, "")
    .trim();
  const cut = Array.from(cleaned).slice(0, SERVER_EXPORT_STEM_LENGTH).join("").trimEnd();
  const stem = cut.replace(/\.(?=(?:s?html?|ph(?:p[0-9]*|ps|tml?|t|ar))(?:\.|$))/gi, "_") || "Untitled export";
  return `${stem}.${extension}`;
}

/**
 * Plate base name for "One file per plate" sent to the server (Audit gp35-49): stays within the 115-character stem
 * limit shared by `route.ts` and `store.php` before appending the plate suffix, and disambiguates if two plates would
 * otherwise normalize to the same server file name.
 */
export function distinctServerPlateBaseName(
  baseName: string,
  plateLabel: string,
  format: ProjectExportFormat,
  taken: Set<string>,
): string {
  const pick = (suffix: string) => {
    const base = projectNameWithSuffix(baseName, suffix, SERVER_EXPORT_STEM_LENGTH);
    const key = serverExportFileName(projectExportFileName(base, format)).toLowerCase();
    return { base, key };
  };
  let candidate = pick(` - ${plateLabel}`);
  for (let n = 2; taken.has(candidate.key); n += 1) {
    candidate = pick(` - ${plateLabel} (${n})`);
  }
  taken.add(candidate.key);
  return candidate.base;
}

/**
 * A name with what the file is behind it (" drawing", " section X 10 mm"), for `projectExportFileName`: a name that
 * leaves no room for it is shortened in front of it. `endings` are what the name may end with and must keep, such as
 * " - Plate 2": two plates would get one file name else. A name with room for the addition stays as it is.
 */
export function exportNameWithAddition(name: string, addition: string, endings: readonly string[] = []) {
  const whole = `${name}${addition}`;
  const cleaned = cleanExportName(whole);
  if (cleaned.length + (WINDOWS_RESERVED_NAME.test(cleaned) ? 1 : 0) <= MAX_EXPORT_BASE_LENGTH) return whole;
  const kept = endings.find((ending) => name.endsWith(ending)) ?? "";
  return projectNameWithSuffix(name.slice(0, name.length - kept.length), `${kept}${addition}`);
}

/** What `plateExportName` puts behind the design's name, for `exportNameWithAddition`: nothing for a plate with a name of its own. */
export function plateNameEndings(plateLabel: string, plateName: string) {
  return plateName.trim() ? [] : [` - ${plateLabel}`];
}

/** Whether a design's name is still one the start page gave it: "Untitled design {number}" in the language shown. */
export function isUntitledName(projectName: string, pattern: string) {
  const [before, after = ""] = pattern.split("{number}");
  const name = projectName.trim();
  return name.startsWith(before) && name.endsWith(after) && /^\d+$/.test(name.slice(before.length, name.length - after.length));
}

/**
 * The name the export window suggests while one build plate is chosen (Discussion #1860): the plate's own
 * name, so the files of two plates do not start out under the same name; a plate without a name is the
 * design's name with "Plate 2" behind it, as "One file per plate" calls its files.
 */
export function plateExportName(projectName: string, plateLabel: string, plateName: string) {
  const own = plateName.trim();
  if (own) return own;
  const design = projectName.trim();
  if (!design) return plateLabel;
  const suffix = ` - ${plateLabel}`;
  const name = design + suffix;
  // Leave room for the plate number even when Windows needs a leading underscore.
  const length = name.length + (WINDOWS_RESERVED_NAME.test(name) ? 1 : 0);
  return length > MAX_EXPORT_BASE_LENGTH ? projectNameWithSuffix(design, suffix) : name;
}

/**
 * The name the export window starts with: a chosen build plate's own name first, then the own name of the one
 * body that is exported, then the chosen plate without a name as "Design - Plate 2", else the design's name.
 * A body that is all there is in the design (`wholeDesign`) goes under the design's name, so a renamed design
 * is exported under its new name (Discussion #2001); while the design has no name yet, the body's name stays.
 */
export function suggestedExportName(
  projectName: string,
  ownObjectName: string | null,
  plate: { label: string; name: string } | null,
  wholeDesign: { untitled: boolean } | null = null,
) {
  if (plate?.name.trim()) return plateExportName(projectName, plate.label, plate.name);
  if (ownObjectName && !(wholeDesign && !wholeDesign.untitled && projectName.trim())) return ownObjectName;
  return plate ? plateExportName(projectName, plate.label, "") : projectName;
}

/** A name typed with its ending ("Bracket.stl") without it, so the file does not end up as "Bracket.stl.stl". */
export function exportNameWithoutEnding(name: string, format: "stl" | "3mf") {
  return name.trim().replace(new RegExp(`\\.${format}$`, "i"), "");
}

/**
 * Whether the name typed in the export window asks for a file of its own although the design is
 * linked to an STL or 3MF file already. Without this the name field did nothing once the first STL had
 * been saved: every later export went into the linked file, whatever was typed (a model and its
 * liner exported one after the other ended up in the same file - reported by mail, 15.10.2026). The name the window starts
 * with, the project name (while the link was made for the project), and the name of the linked file itself keep writing into the link.
 * When the save picker shortened the suggested name (#2345) and the user kept that suggestion,
 * `linkedRequestedName` lets the unshortened name still match the link without overriding a custom dialog rename.
 */
export function exportNameAsksForNewFile(
  typedName: string,
  projectName: string,
  linkedFileName: string | null | undefined,
  format: "stl" | "3mf" = "stl",
  linkedRequestedName?: string | null,
) {
  if (!linkedFileName) return false;
  const fileOf = (name: string) => projectExportFileName(exportNameWithoutEnding(name, format), format);
  const typed = fileOf(typedName).toLowerCase();
  const linkedLower = linkedFileName.toLowerCase();
  const requested = linkedRequestedName ? fileOf(linkedRequestedName) : null;
  const matchesShortenedRequest = requested !== null
    && linkedLower === shortenPickerFileName(requested).toLowerCase()
    && typed === requested.toLowerCase();
  // The project name only keeps writing into a link that was made for the project: after a single part or
  // plate went into "Pin.3mf", the whole design under its own name must not silently overwrite that file.
  const projectFile = fileOf(projectName).toLowerCase();
  const linkIsTheProjects = requested === null || requested.toLowerCase() === projectFile;
  return !(typed === projectFile && linkIsTheProjects)
    && typed !== linkedLower
    && !matchesShortenedRequest;
}

/** Browser storage key for recently exported file names offered in the export window (Discussion #2837). */
export const RECENT_EXPORT_NAMES_STORAGE_KEY = "layerling.recentExportNames";
export const MAX_RECENT_EXPORT_NAMES = 20;

function cleanRecentExportName(name: string): string {
  return sliceStartSafe(name.replace(/[\u0000-\u001f\u007f]+/g, " ").trim(), MAX_EXPORT_BASE_LENGTH).trim();
}

function normalizeRecentExportNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const cleaned = cleanRecentExportName(item);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= MAX_RECENT_EXPORT_NAMES) break;
  }
  return out;
}

/** Reads recently exported file names (newest first) from browser storage; returns [] if missing or corrupt. */
export function readRecentExportNames(storage?: Pick<Storage, "getItem"> | null): string[] {
  try {
    const target = storage === undefined
      ? (typeof window !== "undefined" ? window.localStorage : null)
      : storage;
    const raw = target?.getItem(RECENT_EXPORT_NAMES_STORAGE_KEY);
    if (!raw) return [];
    return normalizeRecentExportNames(JSON.parse(raw));
  } catch {
    return [];
  }
}

/**
 * Records a file name that was actually exported, placing it first without case-insensitive duplicates
 * and capping the list at MAX_RECENT_EXPORT_NAMES. Missing or blocked storage never throws, and falls
 * back to `fallback` so consecutive exports in the same session keep earlier names when storage fails.
 */
export function rememberExportName(
  name: string,
  storage?: Pick<Storage, "getItem" | "setItem"> | null,
  fallback?: readonly string[],
): string[] {
  const cleaned = cleanRecentExportName(name);
  let target = storage ?? null;
  if (storage === undefined && typeof window !== "undefined") {
    try {
      target = window.localStorage;
    } catch {
      // A browser that blocks storage throws on the access itself.
    }
  }
  let stored: string[] = [];
  let readable = false;
  if (target) {
    try {
      const raw = target.getItem(RECENT_EXPORT_NAMES_STORAGE_KEY);
      stored = raw ? normalizeRecentExportNames(JSON.parse(raw)) : [];
      readable = true;
    } catch {
      stored = [];
    }
  }
  const mergeWithFallback = (head: readonly string[]) => normalizeRecentExportNames([...head, ...(fallback ?? []), ...stored]);
  if (!cleaned) return readable ? stored : mergeWithFallback([]);
  const key = cleaned.toLowerCase();
  const next = [cleaned, ...stored.filter((item) => item.toLowerCase() !== key)].slice(0, MAX_RECENT_EXPORT_NAMES);
  if (!target) return mergeWithFallback([cleaned]);
  try {
    target.setItem(RECENT_EXPORT_NAMES_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    // Without writable storage the suggestions hold until the window closes.
    return mergeWithFallback([cleaned]);
  }
}
