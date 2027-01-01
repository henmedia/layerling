// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { applySettingsFile, browserSettingsFile } from "@/lib/applySettingsFile";
import { getAppThemePreference, setAppTheme } from "@/lib/appTheme";
import { getConfirmTabClose, setConfirmTabClose } from "@/lib/confirmTabClose";
import { forgetCustomShortcutsCache, readCustomShortcuts, writeCustomShortcuts } from "@/lib/customShortcuts";
import { forgetFavoriteToolsCache, readFavoriteTools, writeFavoriteTools } from "@/lib/favoriteTools";
import { getPrinterPlayFor, replacePrinterPlays, setPrinterPlayFor } from "@/lib/printerPlay";
import { forgetRibbonFoldCache, readRibbonFold, writeRibbonFold } from "@/lib/ribbonFold";
import { forgetRibbonHiddenCache, readRibbonHidden, writeRibbonHidden } from "@/lib/ribbonHidden";
import { forgetRibbonOrderCache, readRibbonOrder, writeRibbonOrder } from "@/lib/ribbonOrder";
import { forgetRibbonToolOrderCache, readRibbonToolOrder, writeRibbonToolOrder } from "@/lib/ribbonToolOrder";
import {
  parseSettingsFile,
  SETTINGS_FILE_FORMAT,
  SETTINGS_FILE_VERSION,
  settingsFileText,
} from "@/lib/settingsFile";
import { getShapeColors, setShapeColors } from "@/lib/shapeColors";
import { getToolbarSize, setToolbarSize } from "@/lib/toolbarSize";
import { forgetViewBarHiddenCache, readViewBarHidden, writeViewBarHidden } from "@/lib/viewBarHidden";
import { forgetViewBarsCache, readViewBars, writeViewBars } from "@/lib/viewBars";
import { getViewCubePosition, setViewCubePosition } from "@/lib/viewCubePosition";
import {
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  normalizeWorkspaceSettings,
  readWorkspaceDefault,
  saveWorkspaceDefault,
} from "@/lib/workplaneSettings";
import {
  normalizeWorkspaceProfiles,
  readWorkspaceProfiles,
  WORKSPACE_PROFILES_STORAGE_KEY,
  writeWorkspaceProfiles,
} from "@/lib/workspaceProfiles";

afterEach(() => {
  window.localStorage.clear();
  forgetCustomShortcutsCache();
  forgetRibbonHiddenCache();
  forgetViewBarHiddenCache();
  forgetRibbonOrderCache();
  forgetRibbonToolOrderCache();
  forgetRibbonFoldCache();
  forgetViewBarsCache();
  forgetFavoriteToolsCache();
});

describe("audit gp20-06: settings file round-trip and malformed-field resilience", () => {
  it("restores all promised settings across export -> reset -> import, including explicit empty/null values", () => {
    const customWorkspace = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      width: 256,
      depth: 256,
      printer: "bambu-p1s",
      background: "#102030",
      units: "Imperial",
      inchFormat: "decimal",
      showShadows: false,
      zoomSpeed: 7,
      shapeCustomizations: { box: { width: 42 } },
    });
    saveWorkspaceDefault(customWorkspace, "1/4 in");
    setAppTheme("graphite");
    setToolbarSize("large");
    setViewCubePosition("bottom-right");
    setShapeColors(false);
    replacePrinterPlays({ "bambu-p1s": 0.15 });
    setPrinterPlayFor("", 0.1);
    writeCustomShortcuts({ center: { combo: "Shift+C", label: "Center" } });
    writeRibbonHidden(["paint", "group:visibility"]);
    writeViewBarHidden(["section", "tape"]);
    writeRibbonOrder([
      "arrange",
      "combine",
      "shapes",
      "clipboard",
      "history",
      "visibility",
      "mirrorPattern",
      "splitShape",
      "edgesWalls",
      "surface",
      "print",
      "manage",
    ]);
    writeRibbonToolOrder({ combine: ["bundle", "group"] });
    writeRibbonFold({ surface: "always", arrange: "keep" });
    writeViewBars({ viewBar: false, measureBar: true, memoryBar: false });
    writeFavoriteTools({ ids: ["fillet", "shape-box"], floating: true, columns: 2, collapsed: true });
    setConfirmTabClose(true);
    writeWorkspaceProfiles(
      [{ name: "Prusa", workspace: normalizeWorkspaceSettings({ width: 250, depth: 210 }), snap: "0.5 mm" }],
      window.localStorage,
    );

    const exported = browserSettingsFile(new Date("2026-12-20T08:00:00Z"));
    const json = settingsFileText(exported);

    // Reset browser state
    window.localStorage.clear();
    setAppTheme("light");
    setToolbarSize("small");
    setViewCubePosition("top-left");
    setShapeColors(true);
    replacePrinterPlays({});
    setPrinterPlayFor("", null);
    writeCustomShortcuts({});
    writeRibbonHidden([]);
    writeViewBarHidden([]);
    writeRibbonOrder([]);
    writeRibbonToolOrder({});
    writeRibbonFold({});
    writeViewBars({ viewBar: true, measureBar: false });
    writeFavoriteTools({ ids: [], floating: false, columns: 0, collapsed: false });
    setConfirmTabClose(false);
    writeWorkspaceProfiles([], window.localStorage);

    const parsed = parseSettingsFile(json);
    expect(parsed).not.toBeNull();
    applySettingsFile(parsed!);

    expect(browserSettingsFile(new Date("2026-12-20T08:00:00Z"))).toEqual(exported);
    expect(getAppThemePreference()).toBe("graphite");
    expect(getToolbarSize()).toBe("large");
    expect(getViewCubePosition()).toBe("bottom-right");
    expect(getShapeColors()).toBe(false);
    expect(getPrinterPlayFor("bambu-p1s")).toBe(0.15);
    expect(getPrinterPlayFor("")).toBe(0.1);
    expect(readCustomShortcuts()).toEqual({ center: { combo: "Shift+C", label: "Center" } });
    expect([...readRibbonHidden()]).toEqual(["group:visibility", "paint"]);
    expect([...readViewBarHidden()]).toEqual(["section", "tape"]);
    expect(readRibbonOrder()[0]).toBe("arrange");
    expect(readRibbonToolOrder()).toEqual({ combine: ["bundle", "group"] });
    expect(readRibbonFold()).toEqual({ surface: "always", arrange: "keep" });
    expect(readViewBars()).toEqual({ viewBar: false, measureBar: true, memoryBar: false });
    expect(readFavoriteTools()).toEqual({ ids: ["fillet", "shape-box"], floating: true, columns: 2, collapsed: true });
    expect(getConfirmTabClose()).toBe(true);
    expect(readWorkspaceProfiles(window.localStorage).map((p) => p.name)).toEqual(["Prusa"]);
    expect(readWorkspaceDefault()?.workspace.background).toBe("#102030");
    expect(readWorkspaceDefault()?.snap).toBe("1/4 in");

    // Explicit valid empty containers and printerPlay: null still intentionally clear those fields.
    const clearing = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: {
          printerPlay: null,
          customShortcuts: {},
          ribbonHidden: [],
          viewBarHidden: [],
          ribbonToolOrder: {},
          ribbonFold: {},
          favoriteTools: [],
        },
      }),
    );
    expect(clearing).not.toBeNull();
    applySettingsFile(clearing!);
    expect(getPrinterPlayFor("")).toBeNull();
    expect(readCustomShortcuts()).toEqual({});
    expect([...readRibbonHidden()]).toEqual([]);
    expect([...readViewBarHidden()]).toEqual([]);
    expect(readRibbonToolOrder()).toEqual({});
    expect(readRibbonFold()).toEqual({});
    expect(readFavoriteTools().ids).toEqual([]);
  });

  it("ignores malformed or wrong-type optional browser fields so importing them never wipes existing settings", () => {
    setPrinterPlayFor("", 0.25);
    writeCustomShortcuts({ center: { combo: "Shift+C", label: "Center" } });
    writeRibbonHidden(["paint"]);
    writeViewBarHidden(["tape"]);
    writeRibbonOrder([
      "arrange",
      "combine",
      "shapes",
      "clipboard",
      "history",
      "visibility",
      "mirrorPattern",
      "splitShape",
      "edgesWalls",
      "surface",
      "print",
      "manage",
    ]);
    writeRibbonToolOrder({ combine: ["bundle", "group"] });
    writeRibbonFold({ surface: "always" });
    writeViewBars({ viewBar: false, measureBar: true, memoryBar: false });
    writeFavoriteTools({ ids: ["fillet"], floating: true, columns: 2, collapsed: false });
    setConfirmTabClose(true);
    writeWorkspaceProfiles(
      [{ name: "KeepMe", workspace: normalizeWorkspaceSettings(undefined), snap: DEFAULT_SNAP_GRID }],
      window.localStorage,
    );

    const malformed = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: { background: "#223344" },
        browser: {
          printerPlay: {},
          customShortcuts: null,
          ribbonHidden: "bad",
          viewBarHidden: 123,
          ribbonOrder: null,
          ribbonToolOrder: [],
          ribbonFold: "bad",
          viewBars: null,
          favoriteTools: null,
          workspaceProfiles: {},
          confirmTabClose: "yes",
        },
      }),
    );
    expect(malformed).not.toBeNull();
    expect(malformed!.browser.printerPlay).toBeUndefined();
    expect(malformed!.browser.customShortcuts).toBeUndefined();
    expect(malformed!.browser.ribbonHidden).toBeUndefined();
    expect(malformed!.browser.viewBarHidden).toBeUndefined();
    expect(malformed!.browser.ribbonOrder).toBeUndefined();
    expect(malformed!.browser.ribbonToolOrder).toBeUndefined();
    expect(malformed!.browser.ribbonFold).toBeUndefined();
    expect(malformed!.browser.viewBars).toBeUndefined();
    expect(malformed!.browser.favoriteTools).toBeUndefined();
    expect(malformed!.browser.workspaceProfiles).toBeUndefined();
    expect(malformed!.browser.confirmTabClose).toBeUndefined();

    applySettingsFile(malformed!);
    expect(getPrinterPlayFor("")).toBe(0.25);
    expect(readCustomShortcuts()).toEqual({ center: { combo: "Shift+C", label: "Center" } });
    expect([...readRibbonHidden()]).toEqual(["paint"]);
    expect([...readViewBarHidden()]).toEqual(["tape"]);
    expect(readRibbonOrder()[0]).toBe("arrange");
    expect(readRibbonToolOrder()).toEqual({ combine: ["bundle", "group"] });
    expect(readRibbonFold()).toEqual({ surface: "always" });
    expect(readViewBars()).toEqual({ viewBar: false, measureBar: true, memoryBar: false });
    expect(readFavoriteTools().ids).toEqual(["fillet"]);
    expect(getConfirmTabClose()).toBe(true);
    expect(readWorkspaceProfiles(window.localStorage).map((p) => p.name)).toEqual(["KeepMe"]);
  });

  it("rejects array workspaces in normalizeWorkspaceProfiles and removes storage key when all entries are invalid", () => {
    const normalized = normalizeWorkspaceProfiles([
      { name: "ArrayWs", workspace: [], snap: "1.0 mm" },
      { name: "Valid", workspace: { background: "#111111" }, snap: "2.0 mm" },
    ]);
    expect(normalized.map((p) => p.name)).toEqual(["Valid"]);
    expect(normalized[0].snap).toBe("2.0 mm");

    writeWorkspaceProfiles(
      [{ name: "   ", workspace: normalizeWorkspaceSettings(undefined), snap: DEFAULT_SNAP_GRID }],
      window.localStorage,
    );
    expect(window.localStorage.getItem(WORKSPACE_PROFILES_STORAGE_KEY)).toBeNull();
  });
});
