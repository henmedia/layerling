import { DEFAULT_PAPER_FORMAT, MAX_PAPER_SIDE, MIN_PAPER_SIDE, normalizePaperFormat, PAPER_FORMATS, type PaperFormat } from "@/lib/paperPhoto";
import { sliceStartSafe } from "@/lib/exportNames";
import { normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type ToolInsertSettings } from "@/lib/toolInsert";

/*
 * What the tool insert window keeps in this browser (Discussion #3249), so a second insert to go with one made weeks ago
 * does not have to be set up again: the settings of the last insert made, sets of settings saved under a name, and the
 * sheet of paper last chosen. What belongs to one picture - where the grip recesses are, the labels' texts, the sensitivity
 * that is found for each photo - is not kept; how wide and deep the recesses are and their shape is, as it suits a hand.
 */

const LAST_KEY = "layerling.toolInsert.settings";
const PRESETS_KEY = "layerling.toolInsert.presets";
const PAPER_KEY = "layerling.toolInsert.paper";

/** The most sets of settings kept, and the most characters in a name. */
export const MAX_TOOL_INSERT_PRESETS = 50;
export const MAX_TOOL_INSERT_PRESET_NAME = 40;

/** The settings that hold for any insert, whatever tools it is for. */
export type ToolInsertBasics = Omit<ToolInsertSettings, "sensitivity" | "grips" | "labels">;
export type ToolInsertPreset = { name: string; settings: ToolInsertBasics };
/** A sheet of paper as the window has it chosen; the two sides, in mm, are for a sheet of its own size. */
export type ToolInsertPaper = { format: PaperFormat; width: number; height: number };

export function toolInsertBasics(input: Partial<ToolInsertSettings> | null | undefined): ToolInsertBasics {
  const { sensitivity: _sensitivity, grips: _grips, labels: _labels, ...basics } = normalizeToolInsertSettings(input);
  return basics;
}

export function sameToolInsertBasics(a: ToolInsertBasics, b: ToolInsertBasics) {
  return (Object.keys(a) as Array<keyof ToolInsertBasics>).every((key) => a[key] === b[key]);
}

/** What is kept under a key, or null when there is nothing readable (or storage is blocked). */
function stored(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

/** Keeps a value; false when the browser does not store it. */
function store(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const recordOf = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

/** The settings a new insert starts with: those of the last one made here, the defaults when there is none. */
export function readToolInsertSettings(): ToolInsertSettings {
  const last = recordOf(stored(LAST_KEY));
  return last ? { ...TOOL_INSERT_DEFAULTS, ...toolInsertBasics(last) } : TOOL_INSERT_DEFAULTS;
}

export function writeToolInsertSettings(settings: ToolInsertSettings) {
  store(LAST_KEY, toolInsertBasics(settings));
}

export function toolInsertPresetName(name: string) {
  return sliceStartSafe(name.replace(/\s+/g, " ").trim(), MAX_TOOL_INSERT_PRESET_NAME).trim();
}

/** The saved sets of settings, by name. */
export function readToolInsertPresets(): ToolInsertPreset[] {
  const list = stored(PRESETS_KEY);
  const byName = new Map<string, ToolInsertPreset>();
  (Array.isArray(list) ? list : []).forEach((entry: unknown) => {
    const preset = recordOf(entry);
    const name = typeof preset?.name === "string" ? toolInsertPresetName(preset.name) : "";
    const settings = recordOf(preset?.settings);
    if (name && settings && byName.size < MAX_TOOL_INSERT_PRESETS) byName.set(name, { name, settings: toolInsertBasics(settings) });
  });
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Saves settings under a name, in place of those already saved under it. Read anew first, so what another tab saved
 * meanwhile stays. Gives the sets there are now, or null when nothing was saved: no name, no room, or storage is blocked.
 */
export function saveToolInsertPreset(name: string, settings: ToolInsertSettings): ToolInsertPreset[] | null {
  const clean = toolInsertPresetName(name);
  const others = readToolInsertPresets().filter((preset) => preset.name !== clean);
  if (!clean || others.length >= MAX_TOOL_INSERT_PRESETS) return null;
  return store(PRESETS_KEY, [...others, { name: clean, settings: toolInsertBasics(settings) }]) ? readToolInsertPresets() : null;
}

export function deleteToolInsertPreset(name: string): ToolInsertPreset[] {
  store(PRESETS_KEY, readToolInsertPresets().filter((preset) => preset.name !== name));
  return readToolInsertPresets();
}

/** The sheet of paper last chosen in this browser, A4 at first. */
export function readToolInsertPaper(): ToolInsertPaper {
  const paper = recordOf(stored(PAPER_KEY));
  const side = (value: unknown, fallback: number) => (typeof value === "number" && value >= MIN_PAPER_SIDE && value <= MAX_PAPER_SIDE ? value : fallback);
  return {
    format: paper ? normalizePaperFormat(paper.format) : DEFAULT_PAPER_FORMAT,
    width: side(paper?.width, PAPER_FORMATS.a4.short),
    height: side(paper?.height, PAPER_FORMATS.a4.long),
  };
}

/** Keeps the sheet chosen; a side that is no size a sheet can have leaves the one kept before. */
export function writeToolInsertPaper(format: PaperFormat, width: number, height: number) {
  const before = readToolInsertPaper();
  const side = (value: number, kept: number) => (Number.isFinite(value) && value >= MIN_PAPER_SIDE && value <= MAX_PAPER_SIDE ? value : kept);
  store(PAPER_KEY, { format, width: side(width, before.width), height: side(height, before.height) });
}
