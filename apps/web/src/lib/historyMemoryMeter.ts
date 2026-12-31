import { VERY_LARGE_HISTORY_BYTES } from "@/lib/historyStepSizes";
import type { MessageKey } from "@/lib/i18n";

/**
 * The memory bar in the editor's footer (Facebook user group, 16.12.2026). The notes at 200 and 400 MB of history come
 * once per design and are easy to miss; the bar is always there, so a design that is filling up shows it long before
 * saving fails. It fills in small steps from green through yellow and orange to red, the colours of the brand's own
 * layers, and glows once it is red.
 *
 * Two things fill it, whichever is fuller: the design's history against VERY_LARGE_HISTORY_BYTES (the urgent note), and
 * the browser's storage for the site against what the browser grants it. The second is the case where deleting the
 * history frees nothing, because the storage is full of other things (Facebook, 16.12.2026).
 */

/** How many steps the bar has. Each is a twentieth: about 20 MB of history. */
export const MEMORY_METER_STEPS = 20;

export type MemoryMeterZone = "green" | "yellow" | "orange" | "red";

/** The browser's storage for the site, as `navigator.storage.estimate()` gives it; unknown where it gives none. */
export type BrowserStorageUse = { usage: number; quota: number };

/** How full each of the two is, from 0 on. A figure that is not one, or a storage the browser did not give, counts as 0. */
function memoryMeterShares(historyBytes: number, storage?: BrowserStorageUse | null): { history: number; browser: number } {
  const history = Number.isFinite(historyBytes) && historyBytes > 0 ? historyBytes / VERY_LARGE_HISTORY_BYTES : 0;
  const browser = storage && Number.isFinite(storage.usage) && Number.isFinite(storage.quota) && storage.quota > 0 && storage.usage > 0
    ? storage.usage / storage.quota
    : 0;
  return { history, browser };
}

/** How full the bar is, 0 to 1. A storage figure the browser did not give (or gave as 0) does not count. */
export function memoryMeterLevel(historyBytes: number, storage?: BrowserStorageUse | null): number {
  const { history, browser } = memoryMeterShares(historyBytes, storage);
  return Math.min(1, Math.max(history, browser));
}

/**
 * The line under the bar, so nobody has to ask what it shows: the history's memory. Only where the browser's storage is
 * what drove the bar out of the green does it name that instead, as deleting history steps would not empty it. While
 * all is well the line stays the same, whichever of two small figures is the larger.
 */
export function memoryMeterCaption(historyBytes: number, storage?: BrowserStorageUse | null): MessageKey {
  const { history, browser } = memoryMeterShares(historyBytes, storage);
  return browser > history && memoryMeterZone(Math.min(1, browser)) !== "green" ? "memoryMeter.storageLabel" : "memoryMeter.label";
}

/**
 * Where a share of the bar lies: green up to 40 % (160 MB of history), yellow up to 60 % (the first note at 200 MB lies
 * here), orange up to 80 %, red from 80 % (320 MB) up to the urgent note at 400 MB.
 */
export function memoryMeterZone(level: number): MemoryMeterZone {
  if (level < 0.4) return "green";
  if (level < 0.6) return "yellow";
  if (level < 0.8) return "orange";
  return "red";
}

/**
 * Whether the bar is there: always, unless it is switched off in the settings (asked in the drucktipps3d.de forum). Even
 * then it comes back by itself while it is orange or red, so nobody runs into a full memory without a word.
 */
export function memoryMeterShown(switchedOn: boolean, level: number): boolean {
  const zone = memoryMeterZone(level);
  return switchedOn || zone === "orange" || zone === "red";
}

/** How many steps are lit: rounded to the nearest step, and one at least once there is anything at all. */
export function memoryMeterLitSteps(level: number): number {
  if (!(level > 0)) return 0;
  return Math.min(MEMORY_METER_STEPS, Math.max(1, Math.round(level * MEMORY_METER_STEPS)));
}

/** The colour of each step by its place in the bar, so a fuller bar shows every colour it passed. */
export function memoryMeterStepZone(index: number): MemoryMeterZone {
  return memoryMeterZone((index + 0.5) / MEMORY_METER_STEPS);
}

/** What the bar says about a zone: the key of its first line, and of the advice under the figures. */
export const MEMORY_METER_TEXTS: Record<MemoryMeterZone, { title: MessageKey; advice: MessageKey }> = {
  green: { title: "memoryMeter.green", advice: "memoryMeter.greenAdvice" },
  yellow: { title: "memoryMeter.yellow", advice: "memoryMeter.yellowAdvice" },
  orange: { title: "memoryMeter.orange", advice: "memoryMeter.orangeAdvice" },
  red: { title: "memoryMeter.red", advice: "memoryMeter.redAdvice" },
};

/** How long the bar waits for the browser's storage figures: some browsers never answer in a hidden tab. */
const STORAGE_ESTIMATE_TIMEOUT_MS = 3000;

/** The browser's storage for the site, or null where the browser does not tell it (or not in time). */
export async function readBrowserStorageUse(): Promise<BrowserStorageUse | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const storage = typeof navigator !== "undefined" ? navigator.storage : undefined;
    if (!storage?.estimate) return null;
    const estimate = await Promise.race([
      storage.estimate(),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), STORAGE_ESTIMATE_TIMEOUT_MS); }),
    ]);
    if (!estimate || !Number.isFinite(estimate.quota) || !(Number(estimate.quota) > 0)) return null;
    const usage = Number.isFinite(estimate.usage) ? Math.max(0, Number(estimate.usage)) : 0;
    return { usage, quota: Number(estimate.quota) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The same figures: the bar need not draw again. */
export function sameBrowserStorageUse(a: BrowserStorageUse | null, b: BrowserStorageUse | null): boolean {
  return a === b || (a !== null && b !== null && a.usage === b.usage && a.quota === b.quota);
}
