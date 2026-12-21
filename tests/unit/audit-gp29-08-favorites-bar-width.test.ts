// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RibbonButtonsSetting } from "@/components/workplane/RibbonButtonsSetting";
import { applySettingsFile } from "@/lib/applySettingsFile";
import { forgetFavoriteToolsCache, readFavoriteTools, setFavoriteTool, setFavoritesFloating } from "@/lib/favoriteTools";
import {
  forgetRibbonHiddenCache,
  readRibbonHidden,
  ribbonGroupKey,
  ribbonGroupShown,
  setRibbonEntryShown,
  setRibbonLayout,
} from "@/lib/ribbonHidden";
import { buildSettingsFile, parseSettingsFile, readBrowserSettings, settingsFileText } from "@/lib/settingsFile";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("audit gp29-08: floating favourites bar horizontal clamp and group:favorites round-trip", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    forgetRibbonHiddenCache();
    forgetFavoriteToolsCache();
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    setRibbonLayout([]);
  });

  it("clamps the floating favourites bar horizontally to the stage and lets its tools scroll so the resize grip stays reachable on narrow screens", () => {
    const css = fs.readFileSync(path.resolve("apps/web/src/app/ribbonButtons.css"), "utf8");
    const barStart = css.indexOf(".workplane-stage > .camera-controls.measure-bar.favorites-bar {");
    expect(barStart).toBeGreaterThan(-1);
    const barEnd = css.indexOf("}", barStart);
    const barRule = css.slice(barStart, barEnd);
    expect(barRule).toMatch(/max-width:\s*[^;]*100cqw/);

    const toolsStart = css.indexOf(".workplane-stage > .camera-controls.measure-bar.favorites-bar > .camera-group.favorites-tools {");
    expect(toolsStart).toBeGreaterThan(-1);
    const toolsEnd = css.indexOf("}", toolsStart);
    const toolsRule = css.slice(toolsStart, toolsEnd);
    expect(toolsRule).toMatch(/overflow(?:-x)?:\s*auto/);
  });

  it("hides group:favorites cleanly, disables floating toggle, round-trips through settings files, and restores via Show all", () => {
    setFavoriteTool("fillet", true);
    setFavoritesFloating(true);
    setRibbonLayout([
      { group: "edgesWalls", label: "Edges & walls", tools: [{ id: "fillet", label: "Fillet" }] },
    ]);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(createElement(RibbonButtonsSetting)));

    const favBoxes = () => [...container!.querySelectorAll<HTMLInputElement>(".ribbon-favorites-setting input[type='checkbox']")];
    expect(favBoxes()).toHaveLength(2);
    expect(favBoxes()[0].checked).toBe(true);
    expect(favBoxes()[1].checked).toBe(true);
    expect(favBoxes()[1].disabled).toBe(false);

    // Hide group:favorites
    act(() => favBoxes()[0].click());
    expect(ribbonGroupShown("favorites", readRibbonHidden())).toBe(false);
    expect([...readRibbonHidden()]).toEqual([ribbonGroupKey("favorites")]);
    expect(favBoxes()[1].disabled).toBe(true);

    // Settings file round-trip
    const exported = settingsFileText(buildSettingsFile(DEFAULT_WORKPLANE_WORKSPACE, DEFAULT_SNAP_GRID, readBrowserSettings(window.localStorage), new Date("2026-12-21T00:00:00Z")));
    act(() => setRibbonEntryShown(ribbonGroupKey("favorites"), true));
    expect(ribbonGroupShown("favorites", readRibbonHidden())).toBe(true);
    const parsed = parseSettingsFile(exported);
    expect(parsed?.browser.ribbonHidden).toEqual(["group:favorites"]);
    act(() => applySettingsFile(parsed!));
    expect(ribbonGroupShown("favorites", readRibbonHidden())).toBe(false);
    expect(readFavoriteTools().floating).toBe(true);

    // Show all brings group:favorites back and re-enables floating toggle
    const showAll = [...container.querySelectorAll<HTMLButtonElement>(".ribbon-buttons-head-actions button")]
      .find((btn) => btn.textContent?.trim() === "Show all")!;
    expect(showAll.disabled).toBe(false);
    act(() => showAll.click());
    expect(ribbonGroupShown("favorites", readRibbonHidden())).toBe(true);
    expect(favBoxes()[0].checked).toBe(true);
    expect(favBoxes()[1].disabled).toBe(false);
  });
});
