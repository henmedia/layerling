// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JigsawPanel, type JigsawPreviewFacts, type JigsawToolSettings } from "@/components/workplane/JigsawPanel";
import { jigsawPreviewSegments } from "@/components/workplane/JigsawPreviewOverlay";
import { setLanguage } from "@/lib/i18n";
import { MAX_JIGSAW_PIECES } from "@/lib/jigsawLayout";
import { automaticJigsawCounts, JIGSAW_DEFAULTS, jigsawLayoutMessage, MAX_JIGSAW_SEED, normalizeJigsawOptions } from "@/lib/jigsawPuzzle";
import { getPrinterPlay, printerPlayStart, setPrinterPlay } from "@/lib/printerPlay";
import { SETTING_CARD_TEXT } from "@/lib/settingHelpCard";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SETTINGS: JigsawToolSettings = { ...JIGSAW_DEFAULTS, apart: false, spread: 5 };
const FACTS: JigsawPreviewFacts = { pieces: 20, joined: 0, width: 30, height: 27.5 };

describe("the jigsaw puzzle window", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    setLanguage("en");
    localStorage.clear();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    setPrinterPlay(null);
  });

  function render(patch: Partial<Parameters<typeof JigsawPanel>[0]> = {}) {
    const props = { targetName: "Plate", settings: SETTINGS, facts: FACTS, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null, onChange: vi.fn(), onApply: vi.fn(), onCancel: vi.fn(), ...patch };
    act(() => root.render(createElement(JigsawPanel, props)));
    return props;
  }
  const button = (name: string) => [...host.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === name)!;

  it("says how many pieces there will be, how large, and that small ones are not for small children", () => {
    render();
    const summary = host.querySelector('[role="status"]')!;
    expect(summary.textContent).toBe("20 pieces, about 30 mm × 27.5 mm each.");
    expect(host.textContent).toContain("not for children under 3");
    render({ facts: { pieces: 18, joined: 6, width: 60, height: 50 } });
    expect(host.querySelector('[role="status"]')!.textContent).toContain("Too small at the edge and joined to a neighbour: 6");
    expect(host.textContent).not.toContain("not for children under 3");
    render({ facts: { pieces: 200, joined: 0, width: 60, height: 50 } });
    expect(host.querySelector('[role="status"]')!.textContent).toContain("takes a while");
  });

  it("speaks inches where the design does", () => {
    render({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal", accuracy: 3 } as typeof DEFAULT_WORKPLANE_WORKSPACE, facts: { pieces: 4, joined: 0, width: 25.4, height: 50.8 } });
    expect(host.querySelector('[role="status"]')!.textContent).toMatch(/1(\.0+)? ?(in|″|") × 2(\.0+)? ?(in|″|")/);
  });

  it("gives every option its help card and hands each change on", () => {
    const { onChange } = render({ settings: { ...SETTINGS, apart: true, tray: true } });
    const labels = [...host.querySelectorAll('.range-property-name, [role="radiogroup"] > span:first-child, label.offset-copy > span')];
    expect(labels.length).toBe(12);
    labels.forEach((label) => expect(label.getAttribute(SETTING_CARD_TEXT), label.textContent ?? "").toBeTruthy());
    act(() => button("Angular").click());
    expect(onChange).toHaveBeenLastCalledWith({ tabShape: "angular" });
    act(() => button("In place").click());
    expect(onChange).toHaveBeenLastCalledWith({ apart: false });
    act(() => (host.querySelector('input[type="checkbox"]') as HTMLInputElement).click());
    expect(onChange).toHaveBeenLastCalledWith({ numbers: true });
    act(() => button("Another layout").click());
    const { seed } = onChange.mock.lastCall![0] as { seed: number };
    expect(Number.isInteger(seed) && seed >= 1 && seed <= MAX_JIGSAW_SEED).toBe(true);
  });

  it("draws the three shapes of tabs, each another", () => {
    render();
    const drawn = [...host.querySelectorAll(".jigsaw-tab-shapes polyline")].map((line) => line.getAttribute("points"));
    expect(new Set(drawn).size).toBe(3);
    drawn.forEach((points) => expect(points).not.toContain("NaN"));
  });

  it("cannot be applied without a preview, and says what is wrong", () => {
    render({ facts: null });
    expect(button("Make puzzle").disabled).toBe(true);
    render({ facts: { problem: "The pieces would be too small." } });
    expect(button("Make puzzle").disabled).toBe(true);
    expect(host.querySelector('[role="alert"]')!.textContent).toBe("The pieces would be too small.");
    const { onApply } = render();
    act(() => button("Make puzzle").click());
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("shows the gap between the pieces and the lines in the tray only where they count", () => {
    render();
    expect(host.textContent).not.toContain("Gap between the pieces");
    expect(host.textContent).not.toContain("Cuts drawn into the tray");
    render({ settings: { ...SETTINGS, apart: true, tray: true } });
    expect(host.textContent).toContain("Gap between the pieces");
    expect(host.textContent).toContain("Cuts drawn into the tray");
  });

  it("starts from the printer's play and says so", () => {
    expect(printerPlayStart("jigsaw.play", null)).toBeNull();
    setPrinterPlay(0.15);
    expect(printerPlayStart("jigsaw.play", getPrinterPlay())).toBe(0.15);
    render({ settings: { ...SETTINGS, play: 0.15 } });
    expect(host.textContent).toContain("From your fit test");
    render({ settings: { ...SETTINGS, play: 0.3 } });
    expect(host.textContent).not.toContain("From your fit test");
  });
});

describe("the options of a jigsaw puzzle", () => {
  it("brings anything into range and keeps the bounds themselves", () => {
    expect(normalizeJigsawOptions()).toEqual(JIGSAW_DEFAULTS);
    // A printer's play below or above what a puzzle can have is held to it as well.
    expect(normalizeJigsawOptions({}, { ...JIGSAW_DEFAULTS, play: 0 }).play).toBe(0.05);
    expect(normalizeJigsawOptions(null, { ...JIGSAW_DEFAULTS, play: 3 }).play).toBe(1);
    const low = normalizeJigsawOptions({ columns: 1, rows: 1, play: 0.05, tabSize: 0.2, irregular: 0, seed: 1, spread: 0 });
    expect(low).toMatchObject({ columns: 1, rows: 1, play: 0.05, tabSize: 0.2, irregular: 0, seed: 1, spread: 0 });
    const high = normalizeJigsawOptions({ columns: 40, rows: 10, play: 1, tabSize: 0.4, irregular: 1, seed: 9999, spread: 50 });
    expect(high).toMatchObject({ columns: 40, rows: 10, play: 1, tabSize: 0.4, irregular: 1, seed: 9999, spread: 50 });
    expect(normalizeJigsawOptions({ columns: -3, rows: 0, play: -1, tabSize: 9, irregular: 7, seed: -5, spread: -2, tabShape: "heart" }))
      .toMatchObject({ columns: 1, rows: 1, play: 0.05, tabSize: 0.4, irregular: 1, seed: 1, spread: 0, tabShape: "round" });
    expect(normalizeJigsawOptions({ columns: "", rows: null, play: "x", numbers: "yes", tray: 1, tabShape: " Wide " })).toEqual({ ...JIGSAW_DEFAULTS, tabShape: "wide" });
    const many = normalizeJigsawOptions({ columns: 30, rows: 30 });
    expect(many.columns * many.rows).toBeLessThanOrEqual(MAX_JIGSAW_PIECES);
  });

  it("suggests pieces of a good size for any body, never fewer than two", () => {
    expect(automaticJigsawCounts(150, 110)).toEqual({ columns: 5, rows: 4 });
    expect(automaticJigsawCounts(110, 150)).toEqual({ columns: 4, rows: 5 });
    for (const [width, height] of [[20, 20], [16, 8], [10, 300], [1000, 600], [28, 28]]) {
      const { columns, rows } = automaticJigsawCounts(width, height);
      expect(columns * rows).toBeGreaterThanOrEqual(2);
      expect(Math.max(columns, rows)).toBeLessThanOrEqual(12);
    }
  });

  it("names the smallest piece in the units of the design", () => {
    expect(jigsawLayoutMessage("tooSmall", JIGSAW_DEFAULTS)).toContain("8 mm");
    expect(jigsawLayoutMessage("tooSmall", { ...JIGSAW_DEFAULTS, play: 1 })).not.toContain(" 8 mm");
    expect(jigsawLayoutMessage("onePiece", JIGSAW_DEFAULTS)).toBeTruthy();
  });

  it("lays the preview's lines into the scene, out of the plane of the plate", () => {
    const points = jigsawPreviewSegments({ cuts: [[[1, 2], [3, 4], [5, 4]]], frame: { u: [1, 0, 0], v: [0, 0, -1], w: [0, 1, 0] }, at: 7 });
    expect(points.map((value) => value || 0)).toEqual([1, 7, -2, 3, 7, -4, 3, 7, -4, 5, 7, -4]);
  });

  it("is reached over MCP with the same bounds", () => {
    const tools = readFileSync("scripts/layerling-mcp-tools.mjs", "utf8");
    const own = tools.slice(tools.indexOf('name: "layerling_jigsaw_puzzle"'), tools.indexOf('name: "layerling_make_lid"'));
    for (const field of ["columns", "rows", "play", "tabShape", "tabSize", "irregular", "seed", "spread", "numbers", "tray", "trayLines"]) expect(own).toContain(`${field}: {`);
    expect(own).toContain("play: { type: \"number\", minimum: 0.05, maximum: 1 }");
    expect(own).toContain("tabSize: { type: \"number\", minimum: 0.2, maximum: 0.4 }");
    expect(readFileSync("scripts/layerling-mcp-server.mjs", "utf8")).toContain('bridgeCommand("jigsaw_puzzle"');
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const handler = editor.slice(editor.indexOf('command.action === "jigsaw_puzzle"'));
    for (const field of ["columns", "rows", "play", "tabShape", "tabSize", "irregular", "seed", "spread", "numbers", "tray", "trayLines"]) expect(handler.slice(0, 1200)).toContain(`params.${field}`);
  });

  it("sets the counts by the outline of a turned body, not by its box, until someone sets them", () => {
    // A strip of 200 x 20 mm turned by 45 degrees: its box is square, and 6 x 6 pieces of it would be far too small.
    expect(automaticJigsawCounts(156, 156)).toEqual({ columns: 6, rows: 6 });
    expect(automaticJigsawCounts(200, 20)).toEqual({ columns: 7, rows: 1 });
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("const counts = automaticJigsawCounts(jigsawOutlineNow.width, jigsawOutlineNow.height);\n    setJigsawTool((current) => (current && !current.ownCounts && !current.busy ? { ...current, ...counts, ownCounts: true } : current));");
    expect(editor).toContain("ownCounts: current.ownCounts || patch.columns !== undefined || patch.rows !== undefined");
  });
});
