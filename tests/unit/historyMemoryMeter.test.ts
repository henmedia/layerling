import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MEMORY_METER_STEPS,
  memoryMeterLevel,
  memoryMeterLitSteps,
  memoryMeterStepZone,
  memoryMeterZone,
  readBrowserStorageUse,
  sameBrowserStorageUse,
} from "@/lib/historyMemoryMeter";
import { LARGE_HISTORY_BYTES, VERY_LARGE_HISTORY_BYTES } from "@/lib/historyStepSizes";

/*
 * The memory bar beside the brand (Facebook user group, 16.12.2026): twenty steps from green to red, filled by
 * the history against the urgent note's 400 MB, or by the browser's storage for the site, whichever is fuller.
 */
const MB = 1024 * 1024;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("how full the memory bar is", () => {
  it("is the history against the urgent note's size, from empty to full", () => {
    expect(memoryMeterLevel(0)).toBe(0);
    expect(memoryMeterLevel(100 * MB)).toBeCloseTo(0.25);
    expect(memoryMeterLevel(LARGE_HISTORY_BYTES)).toBeCloseTo(0.5);
    expect(memoryMeterLevel(VERY_LARGE_HISTORY_BYTES)).toBe(1);
    expect(memoryMeterLevel(VERY_LARGE_HISTORY_BYTES * 3)).toBe(1);
  });

  it("takes no figure that is not one: negative, not a number, infinite", () => {
    expect(memoryMeterLevel(-5)).toBe(0);
    expect(memoryMeterLevel(Number.NaN)).toBe(0);
    expect(memoryMeterLevel(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("follows the browser's storage where that is fuller, the case where deleting the history frees nothing", () => {
    expect(memoryMeterLevel(10 * MB, { usage: 5.8 * 1024 * MB, quota: 6 * 1024 * MB })).toBeCloseTo(0.967, 2);
    expect(memoryMeterLevel(300 * MB, { usage: 1 * 1024 * MB, quota: 6 * 1024 * MB })).toBeCloseTo(0.75);
    expect(memoryMeterLevel(0, { usage: 7, quota: 5 })).toBe(1);
  });

  it("leaves out storage figures the browser did not really give", () => {
    expect(memoryMeterLevel(100 * MB, null)).toBeCloseTo(0.25);
    expect(memoryMeterLevel(100 * MB, { usage: 10, quota: 0 })).toBeCloseTo(0.25);
    expect(memoryMeterLevel(100 * MB, { usage: Number.NaN, quota: 100 })).toBeCloseTo(0.25);
    expect(memoryMeterLevel(100 * MB, { usage: -1, quota: 100 })).toBeCloseTo(0.25);
  });
});

describe("the memory bar's colours", () => {
  it("is green, yellow, orange and red, each from exactly its boundary on", () => {
    expect(memoryMeterZone(0)).toBe("green");
    expect(memoryMeterZone(0.3999)).toBe("green");
    expect(memoryMeterZone(0.4)).toBe("yellow");
    expect(memoryMeterZone(0.5)).toBe("yellow");
    expect(memoryMeterZone(0.6)).toBe("orange");
    expect(memoryMeterZone(0.7999)).toBe("orange");
    expect(memoryMeterZone(0.8)).toBe("red");
    expect(memoryMeterZone(1)).toBe("red");
  });

  it("is yellow at the first note's 200 MB and red well before the urgent one", () => {
    expect(memoryMeterZone(memoryMeterLevel(LARGE_HISTORY_BYTES))).toBe("yellow");
    expect(memoryMeterZone(memoryMeterLevel(320 * MB))).toBe("red");
    expect(memoryMeterZone(memoryMeterLevel(319 * MB))).toBe("orange");
  });

  it("colours each step by its place: eight green, four yellow, four orange, four red", () => {
    const zones = Array.from({ length: MEMORY_METER_STEPS }, (_, index) => memoryMeterStepZone(index));
    expect(zones.filter((zone) => zone === "green")).toHaveLength(8);
    expect(zones.filter((zone) => zone === "yellow")).toHaveLength(4);
    expect(zones.filter((zone) => zone === "orange")).toHaveLength(4);
    expect(zones.filter((zone) => zone === "red")).toHaveLength(4);
    expect(zones[7]).toBe("green");
    expect(zones[8]).toBe("yellow");
    expect(zones[19]).toBe("red");
  });
});

describe("how many steps are lit", () => {
  it("is none for nothing, one at least for anything, and all twenty when full", () => {
    expect(memoryMeterLitSteps(0)).toBe(0);
    expect(memoryMeterLitSteps(Number.NaN)).toBe(0);
    expect(memoryMeterLitSteps(0.0001)).toBe(1);
    expect(memoryMeterLitSteps(0.5)).toBe(10);
    expect(memoryMeterLitSteps(0.524)).toBe(10);
    expect(memoryMeterLitSteps(0.526)).toBe(11);
    expect(memoryMeterLitSteps(1)).toBe(20);
    expect(memoryMeterLitSteps(4)).toBe(20);
  });
});

describe("the browser's storage figures", () => {
  it("are read from the browser's estimate", async () => {
    vi.stubGlobal("navigator", { storage: { estimate: async () => ({ usage: 1234, quota: 5000 }) } });
    await expect(readBrowserStorageUse()).resolves.toEqual({ usage: 1234, quota: 5000 });
  });

  it("are none where the browser gives none, no quota, an error, or no answer in time", async () => {
    vi.stubGlobal("navigator", {});
    await expect(readBrowserStorageUse()).resolves.toBeNull();
    vi.stubGlobal("navigator", { storage: { estimate: async () => ({ usage: 10, quota: 0 }) } });
    await expect(readBrowserStorageUse()).resolves.toBeNull();
    vi.stubGlobal("navigator", { storage: { estimate: async () => { throw new Error("refused"); } } });
    await expect(readBrowserStorageUse()).resolves.toBeNull();
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { storage: { estimate: () => new Promise(() => undefined) } });
    const pending = readBrowserStorageUse();
    await vi.advanceTimersByTimeAsync(3000);
    await expect(pending).resolves.toBeNull();
  });

  it("take a missing usage as none used", async () => {
    vi.stubGlobal("navigator", { storage: { estimate: async () => ({ quota: 5000 }) } });
    await expect(readBrowserStorageUse()).resolves.toEqual({ usage: 0, quota: 5000 });
  });

  it("tell when nothing changed, so the bar need not draw again", () => {
    expect(sameBrowserStorageUse(null, null)).toBe(true);
    expect(sameBrowserStorageUse({ usage: 1, quota: 2 }, { usage: 1, quota: 2 })).toBe(true);
    expect(sameBrowserStorageUse({ usage: 1, quota: 2 }, { usage: 2, quota: 2 })).toBe(false);
    expect(sameBrowserStorageUse(null, { usage: 1, quota: 2 })).toBe(false);
  });
});

describe("the editor's memory bar", () => {
  const editor = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

  it("follows the history a second after every change, in the history view too, and the notes take its count", () => {
    const start = editor.indexOf("const countHistoryBytes = useCallback(");
    expect(start).toBeGreaterThan(0);
    // One count per history: the same entries are not counted again.
    const count = editor.slice(start, start + 500);
    expect(count).toContain("if (counted && counted.entries === entries) return counted.total;");
    expect(count).toContain("historyStepSizes(entries).total");
    // The bar's own timer: no stop while looking back, so steps deleted in the history view show at once.
    const effect = editor.slice(start, editor.indexOf("}, [countHistoryBytes, history, projectId]);", start) + 60);
    expect(effect).toContain("setHistoryBytes(countHistoryBytes());");
    expect(effect).toContain("readBrowserStorageUse()");
    expect(effect).toContain("}, 1000);");
    expect(effect).not.toContain("historyViewIndex");
    // The large-history notes keep their own timer and their stop in the history view, with the bar's count.
    const notes = editor.slice(editor.indexOf("if (historyViewIndex !== null) return;", start));
    expect(notes.slice(0, 600)).toContain("const total = countHistoryBytes();");
    expect(editor).not.toContain("const total = historyStepSizes(historyRef.current).total;");
  });

  it("hands the bar to the toolbar; a click opens the history's list of steps, but leaves an open history view where it is", () => {
    expect(editor).toMatch(/historyBytes=\{historyBytes\}\s+browserStorage=\{browserStorage\}\s+onShowHistorySteps=\{showHistorySteps\}/);
    expect(editor).toMatch(/const showHistorySteps = useCallback\(\(\) => \{\s*if \(historyViewStateRef\.current\) return;\s*openHistoryStepListRef\.current\(\);\s*\}, \[\]\);/);
  });

  it("stays in sight in focus mode, in the bar that stands in for the hidden title row", () => {
    const toolbar = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/workplane/SecondaryToolbar.tsx"), "utf8");
    const focusBar = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/workplane/FocusModeBar.tsx"), "utf8");
    expect(toolbar).toMatch(/<FocusModeBar[\s\S]*?memoryMeter=\{memoryMeter\}[\s\S]*?\/>/);
    expect(toolbar).toMatch(/toolbar-brand-tagline[\s\S]{0,200}\{memoryMeter\}/);
    expect(focusBar).toContain("{memoryMeter}");
    // The focus bar stretches its items to its height; the meter keeps its own and sits in the middle.
    const focusCss = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/focusMode.css"), "utf8");
    expect(focusCss).toMatch(/\.focus-mode-bar \.history-memory-meter \{\s*align-self: center;/);
  });

  it("has a dark face in the dark theme, and the lit steps keep their colours there", () => {
    const css = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");
    expect(css).toMatch(/html\[data-theme="dark"\] \.history-memory-meter \{\s*background: var\(--tile\);/);
    // The dark rule for the empty steps is weaker than the lit ones (two classes against three), so lit stays lit.
    expect(css).toMatch(/html\[data-theme="dark"\] \.history-memory-meter span \{/);
    expect(css).toContain(".history-memory-meter span.lit.zone-red { background: #e5392f; }");
  });
});
