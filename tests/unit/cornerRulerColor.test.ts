// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { syncCornerRulerWorldLines, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { applySettingsFile, browserSettingsFile } from "@/lib/applySettingsFile";
import {
  CORNER_RULER_COLOR_STORAGE_KEY,
  CORNER_RULER_THEME_COLOR,
  getCornerRulerColor,
  setCornerRulerColor,
  subscribeToCornerRulerColor,
} from "@/lib/cornerRulerColor";
import { parseSettingsFile, SETTINGS_FILE_FORMAT, SETTINGS_FILE_VERSION, settingsFileText } from "@/lib/settingsFile";

afterEach(() => {
  setCornerRulerColor("");
  window.localStorage.clear();
});

function drawnColors(theme: "light" | "dark", state = viewState()) {
  syncCornerRulerWorldLines(state, [{
    id: "r", occlude: true, lift: [0, 1, 0],
    arms: [0, 0, 0, 10, 0, 0], ticks: [1, 0, 0, 1, 0, 1], arrows: [0, 0, 0, 0, 0, 1], guides: [0, 0, 0, 0, 1, 0],
  }], theme);
  const [arrows, guides, ticks, arms] = state.cornerRulerLayer.children
    .map((child) => `#${((child as THREE.Mesh).material as LineMaterial).color.getHexString()}`);
  return { arrows, guides, ticks, arms };
}

function viewState() {
  return {
    cornerRulerLayer: new THREE.Group(),
    renderer: { domElement: { getBoundingClientRect: () => ({ width: 800, height: 600 }) } },
    needsRender: false,
  } as unknown as ThreeState;
}

describe("the framing square's own colour", () => {
  it("keeps a colour, refuses anything else and tells its listeners once per change", () => {
    const listener = vi.fn();
    const stop = subscribeToCornerRulerColor(listener);
    setCornerRulerColor("#E5342B");
    setCornerRulerColor("#e5342b");
    setCornerRulerColor("red");
    expect(getCornerRulerColor()).toBe("#e5342b");
    expect(window.localStorage.getItem(CORNER_RULER_COLOR_STORAGE_KEY)).toBe("#e5342b");
    expect(listener).toHaveBeenCalledTimes(1);
    setCornerRulerColor("");
    expect(window.localStorage.getItem(CORNER_RULER_COLOR_STORAGE_KEY)).toBeNull();
    stop();
  });

  it("draws arms and ticks in it, leaves the green measures alone, and goes back to the theme's colours", () => {
    const state = viewState();
    const plain = drawnColors("light", state);
    expect(plain.arms).toBe(CORNER_RULER_THEME_COLOR.light);
    expect(drawnColors("dark").arms).toBe(CORNER_RULER_THEME_COLOR.dark);
    setCornerRulerColor("#1f6fe5");
    expect(drawnColors("light", state)).toEqual({ ...plain, ticks: "#1f6fe5", arms: "#1f6fe5" });
    expect(drawnColors("dark").arms).toBe("#1f6fe5");
    setCornerRulerColor("");
    expect(drawnColors("light", state)).toEqual(plain);
  });

  it("keeps the same line materials however many colours are tried", () => {
    const state = viewState();
    const materials = () => state.cornerRulerLayer.children.map((child) => (child as THREE.Mesh).material);
    drawnColors("light", state);
    const first = materials();
    setCornerRulerColor("#00a6c8");
    drawnColors("light", state);
    materials().forEach((material, index) => expect(material).toBe(first[index]));
  });

  it("travels in the settings file; an older file or a wrong value leaves it", () => {
    setCornerRulerColor("#f5c400");
    const text = settingsFileText(browserSettingsFile());
    setCornerRulerColor("#1f6fe5");
    const file = (browser: object) => parseSettingsFile(JSON.stringify({ format: SETTINGS_FILE_FORMAT, version: SETTINGS_FILE_VERSION, workspace: {}, browser }))!;
    applySettingsFile(file({ theme: "light" }));
    applySettingsFile(file({ cornerRulerColor: "blue" }));
    expect(getCornerRulerColor()).toBe("#1f6fe5");
    applySettingsFile(parseSettingsFile(text)!);
    expect(getCornerRulerColor()).toBe("#f5c400");
    applySettingsFile(file({ cornerRulerColor: "" }));
    expect(getCornerRulerColor()).toBe("");
  });
});
