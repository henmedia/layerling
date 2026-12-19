// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  APP_THEME_STORAGE_KEY,
  getAppThemePreference,
  setAppTheme,
  subscribeToAppTheme,
} from "@/lib/appTheme";
import {
  CONFIRM_TAB_CLOSE_STORAGE_KEY,
  getConfirmTabClose,
  setConfirmTabClose,
  subscribeToConfirmTabClose,
} from "@/lib/confirmTabClose";
import {
  getLanguage,
  LANGUAGE_STORAGE_KEY,
  setLanguage,
  subscribeToLanguage,
} from "@/lib/i18n";
import {
  getPrinterPlayFor,
  PRINTER_PLAY_STORAGE_KEY,
  setPrinterPlayFor,
  subscribeToPrinterPlay,
} from "@/lib/printerPlay";
import {
  getShapeColors,
  setShapeColors,
  SHAPE_COLORS_STORAGE_KEY,
  subscribeToShapeColors,
} from "@/lib/shapeColors";
import {
  getSimpleMode,
  setSimpleMode,
  SIMPLE_MODE_STORAGE_KEY,
  subscribeToSimpleMode,
} from "@/lib/simpleMode";
import {
  getToolbarSize,
  setToolbarSize,
  subscribeToToolbarSize,
  TOOLBAR_SIZE_STORAGE_KEY,
} from "@/lib/toolbarSize";
import {
  getViewCubePosition,
  setViewCubePosition,
  subscribeToViewCubePosition,
  VIEW_CUBE_POSITION_STORAGE_KEY,
} from "@/lib/viewCubePosition";

describe("audit gp14-15: cross-tab storage sync for browser settings", () => {
  const unsubscribes: Array<() => void> = [];

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    while (unsubscribes.length) unsubscribes.pop()?.();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("resets confirmTabClose when another tab clears localStorage (event.key === null)", () => {
    setConfirmTabClose(true);
    expect(getConfirmTabClose()).toBe(true);
    const spy = vi.fn();
    unsubscribes.push(subscribeToConfirmTabClose(spy));

    window.localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(getConfirmTabClose()).toBeNull();
  });

  it("clears unsaved printerPlay fallback when another tab updates storage", () => {
    const spy = vi.fn();
    unsubscribes.push(subscribeToPrinterPlay(spy));

    const setSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    });
    setPrinterPlayFor("", 0.35);
    expect(getPrinterPlayFor("")).toBe(0.35);
    setSpy.mockRestore();

    // Another tab successfully writes 0.15 to storage.
    window.localStorage.setItem(PRINTER_PLAY_STORAGE_KEY, "0.15");
    window.dispatchEvent(new StorageEvent("storage", { key: PRINTER_PLAY_STORAGE_KEY, newValue: "0.15" }));
    expect(getPrinterPlayFor("")).toBe(0.15);
  });

  it("syncs appTheme, toolbarSize, viewCubePosition, shapeColors, and simpleMode across tabs", () => {
    setAppTheme("light");
    setToolbarSize("medium");
    setViewCubePosition("top-left");
    setShapeColors(true);
    setSimpleMode(false);

    const themeSpy = vi.fn();
    const toolbarSpy = vi.fn();
    const cubeSpy = vi.fn();
    const shapeColorsSpy = vi.fn();
    const simpleSpy = vi.fn();

    unsubscribes.push(
      subscribeToAppTheme(themeSpy),
      subscribeToToolbarSize(toolbarSpy),
      subscribeToViewCubePosition(cubeSpy),
      subscribeToShapeColors(shapeColorsSpy),
      subscribeToSimpleMode(simpleSpy),
    );

    window.localStorage.setItem(APP_THEME_STORAGE_KEY, "graphite");
    window.dispatchEvent(new StorageEvent("storage", { key: APP_THEME_STORAGE_KEY, newValue: "graphite" }));
    expect(getAppThemePreference()).toBe("graphite");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(themeSpy).toHaveBeenCalled();

    window.localStorage.setItem(TOOLBAR_SIZE_STORAGE_KEY, "large");
    window.dispatchEvent(new StorageEvent("storage", { key: TOOLBAR_SIZE_STORAGE_KEY, newValue: "large" }));
    expect(getToolbarSize()).toBe("large");
    expect(document.documentElement.dataset.toolbarSize).toBe("large");
    expect(toolbarSpy).toHaveBeenCalled();

    window.localStorage.setItem(VIEW_CUBE_POSITION_STORAGE_KEY, "bottom-right");
    window.dispatchEvent(new StorageEvent("storage", { key: VIEW_CUBE_POSITION_STORAGE_KEY, newValue: "bottom-right" }));
    expect(getViewCubePosition()).toBe("bottom-right");
    expect(document.documentElement.dataset.viewCubePosition).toBe("bottom-right");
    expect(cubeSpy).toHaveBeenCalled();

    window.localStorage.setItem(SHAPE_COLORS_STORAGE_KEY, "off");
    window.dispatchEvent(new StorageEvent("storage", { key: SHAPE_COLORS_STORAGE_KEY, newValue: "off" }));
    expect(getShapeColors()).toBe(false);
    expect(document.documentElement.dataset.shapeColors).toBe("off");
    expect(shapeColorsSpy).toHaveBeenCalled();

    window.localStorage.setItem(SIMPLE_MODE_STORAGE_KEY, "on");
    window.dispatchEvent(new StorageEvent("storage", { key: SIMPLE_MODE_STORAGE_KEY, newValue: "on" }));
    expect(getSimpleMode()).toBe(true);
    expect(document.documentElement.dataset.simpleMode).toBe("on");
    expect(simpleSpy).toHaveBeenCalled();
  });

  it("syncs language across tabs without rewriting localStorage", async () => {
    await setLanguage("en");
    const langSpy = vi.fn();
    unsubscribes.push(subscribeToLanguage(langSpy));

    const setSpy = vi.spyOn(Storage.prototype, "setItem");
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "de");
    setSpy.mockClear();

    window.dispatchEvent(new StorageEvent("storage", { key: LANGUAGE_STORAGE_KEY, newValue: "de" }));
    await vi.waitFor(() => expect(getLanguage()).toBe("de"));
    expect(langSpy).toHaveBeenCalled();
    expect(setSpy).not.toHaveBeenCalled();

    await setLanguage("en");
  });
});
