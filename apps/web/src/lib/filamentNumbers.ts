// ---------------------------------------------------------------------------
// Filament numbers of a design's colours in a 3MF (#2636).
//
// A 3MF numbers its filaments by the order of its colours: the first colour
// becomes filament 1, the second filament 2, and a painted face carries that
// number. Opened as a project of its own, the slicer makes its filaments from
// those colours. Imported into a project that is open already, Bambu Studio
// keeps the project's filaments and paints with the numbers: a pink painted
// as filament 2 comes in on whatever filament 2 of the project is. So a
// colour can be given the number of the filament it is on in the printer,
// kept with the design; the colours without one fill the numbers left free,
// in their order. A number below the highest one that no colour takes is
// written as an unused filament, so the numbers after it stay where they are.
// ---------------------------------------------------------------------------

/** The highest filament number a painted face can carry (paintColor in threemfExport.ts). */
export const MAX_FILAMENT_NUMBER = 32;

/** "#RRGGBB" to its filament number, 1 to 32, as a design keeps it. */
export type FilamentNumbers = Readonly<Record<string, number>>;

function colorKey(color: unknown) {
  return typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : null;
}

function uniqueColors(colors: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const color of colors) {
    const token = colorKey(color) ?? color;
    if (seen.has(token)) continue;
    seen.add(token);
    out.push(color);
  }
  return out;
}

/** A design's filament numbers as they are read back: only colours and whole numbers 1 to 32, each number once. */
export function normalizeFilamentNumbers(value: unknown): Record<string, number> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const result: Record<string, number> = {};
  const taken = new Set<number>();
  for (const [color, number] of Object.entries(value as Record<string, unknown>)) {
    const key = colorKey(color);
    if (!key || key in result || typeof number !== "number" || !Number.isInteger(number) || number < 1 || number > MAX_FILAMENT_NUMBER || taken.has(number)) continue;
    result[key] = number;
    taken.add(number);
  }
  return Object.keys(result).length ? result : undefined;
}

/**
 * The file's filaments in their order: each place a colour, or null for a number no colour takes. Colours with a
 * number of their own stand at it (a second colour with the same number counts as one without); the others fill the
 * free numbers from 1 up, in the order they come, past the numbers the design's other colours hold, so a plate's new
 * colour does not land on another plate's filament (Antigravity, round 2). Without numbers it is the colours as they are.
 */
export function filamentSlots(colors: readonly string[], given: FilamentNumbers | undefined): (string | null)[] {
  // Read as a design keeps them: a lower-case colour, 2.5 or -1 from a direct caller is not a place in the list.
  const numbers = normalizeFilamentNumbers(given);
  const list = uniqueColors(colors);
  const slots: (string | null)[] = [];
  const rest: string[] = [];
  const listed = new Set(list.map((color) => colorKey(color)));
  const held = new Set(Object.entries(numbers ?? {}).filter(([color]) => !listed.has(color)).map(([, number]) => number - 1));
  for (const color of list) {
    const number = numbers?.[colorKey(color) ?? ""];
    if (number && number <= MAX_FILAMENT_NUMBER && slots[number - 1] === undefined) slots[number - 1] = color;
    else rest.push(color);
  }
  for (let at = 0; rest.length; at += 1) {
    if (slots[at] === undefined && !held.has(at)) slots[at] = rest.shift()!;
  }
  return Array.from(slots, (slot) => slot ?? null);
}

/** The filament number each colour gets in the file, colour by colour. */
export function filamentNumberOf(colors: readonly string[], numbers: FilamentNumbers | undefined): Map<string, number> {
  const slots = filamentSlots(colors, numbers);
  const result = new Map<string, number>();
  slots.forEach((color, index) => {
    if (color) result.set(color, index + 1);
  });
  return result;
}

/**
 * The numbers after colour gets number: the colour that had it takes colour's old number, so no two share one, and
 * every other colour of the list keeps the number it shows now, as its own. So a file of only some of the colours, one
 * plate of several, writes each with the number the export window showed, the others as unused filaments, instead of
 * moving its colours up. Number 0 takes colour's own number away. Colours not in the list keep theirs where it is free.
 */
export function withFilamentNumber(colors: readonly string[], given: FilamentNumbers | undefined, color: string, number: number): Record<string, number> | undefined {
  const numbers = normalizeFilamentNumbers(given);
  const key = colorKey(color);
  if (!key || !Number.isFinite(number)) return normalizeFilamentNumbers(numbers);
  const list = uniqueColors(colors);
  const shown = filamentNumberOf(list, numbers);
  const next: Record<string, number> = {};
  const wanted = number >= 1 ? Math.min(Math.round(number), MAX_FILAMENT_NUMBER) : 0;
  if (wanted) next[key] = wanted;
  // The colour that shows the number now moves to colour's old one.
  const holder = wanted ? list.find((listed) => shown.get(listed) === wanted && colorKey(listed) !== key) : undefined;
  const own = shown.get(list.find((listed) => colorKey(listed) === key) ?? "");
  for (const listed of list) {
    const listedKey = colorKey(listed);
    if (!listedKey || listedKey === key) continue;
    const value = listed === holder ? own : shown.get(listed);
    if (value) next[listedKey] = value;
  }
  // Numbers of colours not in this export stay as the design had them, where no colour of the list has taken them.
  const taken = new Set(Object.values(next));
  for (const [other, value] of Object.entries(numbers ?? {})) {
    if (!(other in next) && !list.some((listed) => colorKey(listed) === other) && !taken.has(value)) next[other] = value;
  }
  return normalizeFilamentNumbers(next);
}

/** A colour for an unused filament that none of the file's colours is: the slicer still lists it. */
export function unusedFilamentColor(colors: readonly string[]) {
  const used = new Set(colors.map((color) => colorKey(color)));
  for (let grey = 0x80; grey < 0x100; grey += 1) {
    const hex = grey.toString(16).toUpperCase();
    const candidate = `#${hex}${hex}${hex}`;
    if (!used.has(candidate)) return candidate;
  }
  return "#808081";
}

/** The numbers without those of the listed colours: "Number in order" in the export window. */
export function withoutFilamentNumbers(colors: readonly string[], numbers: FilamentNumbers | undefined): Record<string, number> | undefined {
  const listed = new Set(colors.map((color) => colorKey(color)));
  return normalizeFilamentNumbers(Object.fromEntries(Object.entries(numbers ?? {}).filter(([color]) => !listed.has(colorKey(color)))));
}

/**
 * The numbers after the export window gives colour number. The export's colours are pinned first where the window
 * showed them, then every other colour of the design where it is free, so each plate's file keeps the numbers.
 */
export function withFilamentNumberInWindow(exportColors: readonly string[], designColors: readonly string[], numbers: FilamentNumbers | undefined, color: string, number: number) {
  if (!colorKey(color) || !Number.isFinite(number)) return normalizeFilamentNumbers(numbers);
  const shown: Record<string, number> = {};
  for (const [listed, slot] of filamentNumberOf(exportColors, numbers)) {
    const key = colorKey(listed);
    if (key) shown[key] = slot;
  }
  const start = { ...normalizeFilamentNumbers(numbers), ...shown };
  return withFilamentNumber(uniqueColors([...exportColors, ...designColors]), start, color, number);
}

/** The filaments the export window shows for the export's colours: as its file writes them, null for an unused one. */
export function exportFilamentRows(exportColors: readonly string[], numbers: FilamentNumbers | undefined): (string | null)[] {
  return filamentSlots(exportColors, numbers);
}
