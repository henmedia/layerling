import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MEMORY_METER_STEPS,
  memoryMeterCaption,
  memoryMeterLevel,
  memoryMeterLitSteps,
  memoryMeterShown,
  memoryMeterStepZone,
  memoryMeterZone,
  readBrowserStorageUse,
  sameBrowserStorageUse,
} from "@/lib/historyMemoryMeter";
import { LARGE_HISTORY_BYTES, VERY_LARGE_HISTORY_BYTES } from "@/lib/historyStepSizes";
import { FOOTER_ROOM_QUERY } from "@/lib/useFooterRoom";

/*
 * The memory bar in the editor's footer (Facebook user group, 16.12.2026): twenty steps from green to red, filled by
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

describe("the line under the memory bar", () => {
  const GB = 1024 * MB;

  it("names the history, also while a small storage figure is the larger of two small ones", () => {
    expect(memoryMeterCaption(0)).toBe("memoryMeter.label");
    expect(memoryMeterCaption(390 * MB, null)).toBe("memoryMeter.label");
    expect(memoryMeterCaption(1 * MB, { usage: 1 * GB, quota: 6 * GB })).toBe("memoryMeter.label");
    expect(memoryMeterCaption(1 * MB, { usage: 399, quota: 1000 })).toBe("memoryMeter.label");
  });

  it("names the browser's storage once that is what drove the bar out of the green", () => {
    expect(memoryMeterCaption(1 * MB, { usage: 400, quota: 1000 })).toBe("memoryMeter.storageLabel");
    expect(memoryMeterCaption(300 * MB, { usage: 5.9 * GB, quota: 6 * GB })).toBe("memoryMeter.storageLabel");
    expect(memoryMeterCaption(0, { usage: 7, quota: 5 })).toBe("memoryMeter.storageLabel");
  });

  it("stays with the history where that is as full or fuller, or the storage gave no figure", () => {
    expect(memoryMeterCaption(300 * MB, { usage: 3 * GB, quota: 6 * GB })).toBe("memoryMeter.label");
    expect(memoryMeterCaption(200 * MB, { usage: 3 * GB, quota: 6 * GB })).toBe("memoryMeter.label");
    expect(memoryMeterCaption(0, { usage: Number.NaN, quota: 5 })).toBe("memoryMeter.label");
    expect(memoryMeterCaption(0, { usage: 5, quota: 0 })).toBe("memoryMeter.label");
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

describe("the memory bar switched off in the settings", () => {
  it("is there at any level while it is switched on, as it is to begin with", () => {
    for (const level of [0, 0.2, 0.5, 0.6, 0.8, 1]) expect(memoryMeterShown(true, level), String(level)).toBe(true);
  });

  it("is gone while it is green or yellow, and back by itself from orange on", () => {
    for (const level of [0, 0.2, 0.4, 0.5, 0.599]) expect(memoryMeterShown(false, level), String(level)).toBe(false);
    for (const level of [0.6, 0.7, 0.8, 1]) expect(memoryMeterShown(false, level), String(level)).toBe(true);
  });

  it("comes back for a full browser storage too, however small the history, and goes again once there is room", () => {
    expect(memoryMeterShown(false, memoryMeterLevel(1 * MB, { usage: 590, quota: 1000 }))).toBe(false);
    expect(memoryMeterShown(false, memoryMeterLevel(1 * MB, { usage: 600, quota: 1000 }))).toBe(true);
    expect(memoryMeterShown(false, memoryMeterLevel(240 * MB))).toBe(true);
    expect(memoryMeterShown(false, memoryMeterLevel(230 * MB))).toBe(false);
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
    expect(count).toContain("historyTotalBytes(entries)");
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

  it("opens the history's list of steps at a click, but leaves an open history view where it is", () => {
    expect(editor).toContain("<HistoryMemoryMeter historyBytes={historyBytes} storage={browserStorage} overView={!meterInFooter} onOpen={showHistorySteps} />");
    expect(editor).toMatch(/const showHistorySteps = useCallback\(\(\) => \{\s*if \(historyViewStateRef\.current\) return;\s*openHistoryStepListRef\.current\(\);\s*\}, \[\]\);/);
  });

  it("is left out where the settings switch it off, in the footer and over the view alike", () => {
    expect(editor).toContain("const { memoryBar: memoryBarOn } = useViewBars();");
    expect(editor).toContain("const meterShown = memoryMeterShown(memoryBarOn, memoryMeterLevel(historyBytes, browserStorage));");
    // The one bar both places take: null, so nothing keeps its room either.
    expect(editor).toMatch(/const memoryMeter = useMemo\(\s*\(\) => \(meterShown \? <HistoryMemoryMeter [^>]*(?:=>[^>]*)?\/> : null\),\s*\[meterShown,/);
  });

  it("stands in the footer, and over the view's foot only where the footer is not there or has no room", () => {
    const source = (file: string) => readFileSync(path.resolve(__dirname, "../../apps/web/src/components", file), "utf8");
    expect(editor).toContain("const meterInFooter = !focusMode.active && (simpleMode || footerRoom);");
    expect(editor).toMatch(/<AppFooter variant="editor" .*memoryMeter=\{meterInFooter \? memoryMeter : null\} \/>/);
    // The preview and the presentation leave the view to the picture alone.
    expect(editor).toContain("const viewMemoryMeter = meterInFooter || viewMode.mode ? null : memoryMeter;");
    expect(editor).toMatch(/<SketchWorkspace\s+memoryMeter=\{viewMemoryMeter\}/);
    expect(editor).toMatch(/memoryMeter=\{viewMemoryMeter\}\s+plateBar=/);
    expect(source("WorkplaneViewport.tsx")).toMatch(/^ {6}\{memoryMeter\}$/m);
    expect(source("SketchWorkspace.tsx")).toMatch(/^ {6}\{memoryMeter\}$/m);
    // Not in the title row, where it took room on a narrow notebook, and not a second time in the focus bar.
    expect(source("workplane/SecondaryToolbar.tsx")).not.toContain("emoryMeter");
    expect(source("workplane/FocusModeBar.tsx")).not.toContain("emoryMeter");
  });

  it("has a dark face over the dark view, and the lit steps keep their colours in the dark theme", () => {
    const css = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");
    expect(css).toMatch(/html\[data-theme="dark"\] \.history-memory-meter\.over-view \{[^}]*background: var\(--tile\);/);
    // The dark rule for the empty steps is weaker than the lit ones (two classes against three), so lit stays lit.
    expect(css).toMatch(/html\[data-theme="dark"\] \.history-memory-meter-steps span \{/);
    expect(css).toContain(".history-memory-meter-steps span.lit.zone-red { background: #e5392f; }");
  });
});

describe("the bar in the footer", () => {
  const css = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");
  const px = (text: string, pattern: RegExp) => Number(text.match(pattern)?.[1]);
  const rule = (selector: string) => css.split(`\n${selector} {`)[1]?.split("}")[0] ?? "";

  it("is lower than the footer, so its frame is not cut", () => {
    const footer = px(css, /--editor-footer-height: (\d+)px;/);
    expect(px(rule(".history-memory-meter"), /height: (\d+)px/)).toBeLessThan(footer - 1);
  });

  it("asks for the footer from the width on at which the links beside it are drawn closer together", () => {
    const width = px(FOOTER_ROOM_QUERY, /min-width: (\d+)px/);
    expect(css).toContain(`@media (min-width: ${width}px) and (max-width: 1300px) {\n  .dashboard-legal.editor-legal:has(> .history-memory-meter) {`);
  });

  it("stands exactly in the middle of a wide window, where both halves of the footer take the same room", () => {
    expect(css).toMatch(/@media \(min-width: 1760px\) \{\s*\.dashboard-legal\.editor-legal:has\(> \.dashboard-legal-group \+ \.history-memory-meter\) \{\s*display: grid;\s*grid-template-columns: minmax\(max-content, 1fr\) auto minmax\(max-content, 1fr\);/);
  });
});

describe("the room at the foot of the view while the bar stands there", () => {
  const css = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");
  const historyCss = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/historyView.css"), "utf8");
  const wide = css.slice(css.indexOf("\n.history-memory-meter.over-view {"), css.indexOf("In a narrow window the snap grid control takes the whole row"));
  const px = (text: string, pattern: RegExp) => Number(text.match(pattern)?.[1]);
  const rule = (selector: string, text = css) => text.split(`\n${selector} {`)[1]?.split("}")[0] ?? "";
  const top = px(rule(".history-memory-meter.over-view"), /bottom: (\d+)px/) + px(rule(".history-memory-meter.over-view"), /height: (\d+)px/);
  const room = (selector: string, name: string) => px(rule(selector, wide), new RegExp(`${name}: (\\d+)px`));

  it("is kept clear: the bar of build plates, the first hint and the History view's bar stand above the memory bar", () => {
    const memoryRoom = room("body:has(.history-memory-meter.over-view)", "--memory-bar-room");
    expect(rule(".plate-bar")).toContain("bottom: calc(14px + var(--memory-bar-room, 0px));");
    expect(14 + memoryRoom).toBeGreaterThan(top);
    expect(css).toMatch(/\.workplane-empty-hint \{[^}]*bottom: calc\(28px \+ var\(--memory-bar-room, 0px\)\);/);
    expect(historyCss).toMatch(/\.history-view-bar \{[^}]*bottom: calc\(var\(--editor-footer-height\) \+ 16px \+ var\(--memory-bar-room, 0px\)\);/);
    expect(16 + memoryRoom).toBeGreaterThan(top);
  });

  it("is told to the lines and notes over the view in plain pixels, with the bar of build plates added to it", () => {
    // The lowest of them (44px from the window's edge) stands over the 30px footer, so 14px over the view's.
    const alone = room("body:has(.history-memory-meter.over-view)", "--plate-bar-room");
    expect(44 - 30 + alone).toBeGreaterThan(top);
    const both = room("body:has(.history-memory-meter.over-view):has(.plate-bar)", "--plate-bar-room");
    expect(both).toBe(54 + room("body:has(.history-memory-meter.over-view)", "--memory-bar-room"));
    // The rule for both comes after the plate bar's own, which it has to outweigh.
    expect(css.indexOf("body:has(.history-memory-meter.over-view):has(.plate-bar) {")).toBeGreaterThan(css.indexOf("body:has(.plate-bar) {"));
  });

  it("steps up over the view's bottom scrollbar with all that stands above it", () => {
    const step = px(css, /\.sketch-workspace-stage:has\(> \.view-scrollbars\) > \.history-memory-meter\.over-view \{\s*bottom: (\d+)px/) - 6;
    expect(step).toBeGreaterThan(0);
    expect(room("body:has(.history-memory-meter.over-view):has(.view-scrollbars)", "--memory-bar-room")).toBe(30 + step);
    expect(room("body:has(.history-memory-meter.over-view):has(.view-scrollbars)", "--plate-bar-room")).toBe(30 + step);
    expect(room("body:has(.history-memory-meter.over-view):has(.plate-bar):has(.view-scrollbars)", "--plate-bar-room")).toBe(84 + step);
    // In focus mode the bottom scrollbar sits 10 px higher (14 px from bottom) and the memory bar and reserves move up by 10 px too.
    const focusStep = px(wide, /html\[data-focus-mode="on"\] \.sketch-workspace-stage:has\(> \.view-scrollbars\) > \.history-memory-meter\.over-view \{\s*bottom: (\d+)px/) - 6;
    expect(focusStep).toBe(step + 10);
    expect(room('html[data-focus-mode="on"] body:has(.history-memory-meter.over-view):has(.view-scrollbars)', "--memory-bar-room")).toBe(30 + focusStep);
    expect(room('html[data-focus-mode="on"] body:has(.history-memory-meter.over-view):has(.view-scrollbars)', "--plate-bar-room")).toBe(30 + focusStep);
    expect(room('html[data-focus-mode="on"] body:has(.history-memory-meter.over-view):has(.plate-bar):has(.view-scrollbars)', "--plate-bar-room")).toBe(84 + focusStep);
  });

  it("stands above the bar of build plates in a narrow window, where that one fills the foot", () => {
    // The plate bar is not a child of the view itself, so the rule looks for it in the whole page.
    expect(css).toMatch(/body:has\(\.plate-bar\) \.history-memory-meter\.over-view \{\s*bottom: 64px;/);
  });
});
