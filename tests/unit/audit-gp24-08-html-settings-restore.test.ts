// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HtmlSettingsRestore } from "@/components/HtmlSettingsRestore";
import { PointerKind } from "@/components/PointerKind";
import { LANGUAGE_STORAGE_KEY, setLanguage } from "@/lib/i18n";
import { currentPointerType } from "@/lib/pointerReach";
import { setShapeColors } from "@/lib/shapeColors";
import { setSimpleMode } from "@/lib/simpleMode";
import { setToolbarSize } from "@/lib/toolbarSize";
import { setViewCubePosition } from "@/lib/viewCubePosition";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "en";
  delete document.documentElement.dataset.toolbarSize;
  delete document.documentElement.dataset.simpleMode;
  delete document.documentElement.dataset.simpleModeEnlarge;
  delete document.documentElement.dataset.shapeColors;
  delete document.documentElement.dataset.viewCubePosition;
  delete document.documentElement.dataset.pointer;
});

afterEach(async () => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  setToolbarSize("medium");
  setSimpleMode(false);
  setShapeColors(true);
  setViewCubePosition("top-left");
  await setLanguage("en", false);
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

describe("Audit gp24-08: HtmlSettingsRestore and PointerKind survive html attribute wipe", () => {
  it("restores toolbarSize, simpleMode, shapeColors, viewCubePosition AND html lang after React clears <html> attributes", () => {
    setToolbarSize("small");
    setSimpleMode(true);
    setShapeColors(false);
    setViewCubePosition("bottom-right");
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "de");

    // Simulate a hydration mismatch rebuild clearing every boot-script attribute on <html> back to SSR defaults.
    document.documentElement.lang = "en";
    delete document.documentElement.dataset.toolbarSize;
    delete document.documentElement.dataset.simpleMode;
    delete document.documentElement.dataset.shapeColors;
    delete document.documentElement.dataset.viewCubePosition;

    mount(createElement(HtmlSettingsRestore));

    expect(document.documentElement.dataset.toolbarSize).toBe("small");
    expect(document.documentElement.dataset.simpleMode).toBe("on");
    expect(document.documentElement.dataset.shapeColors).toBe("off");
    expect(document.documentElement.dataset.viewCubePosition).toBe("bottom-right");
    expect(document.documentElement.lang).toBe("de");
  });

  it("removes optional data attributes when settings are back at their defaults", () => {
    setToolbarSize("medium");
    setSimpleMode(false);
    setShapeColors(true);
    setViewCubePosition("top-left");

    document.documentElement.dataset.toolbarSize = "large";
    document.documentElement.dataset.simpleMode = "on";
    document.documentElement.dataset.shapeColors = "off";
    document.documentElement.dataset.viewCubePosition = "bottom-left";

    mount(createElement(HtmlSettingsRestore));

    expect(document.documentElement.dataset.toolbarSize).toBeUndefined();
    expect(document.documentElement.dataset.simpleMode).toBeUndefined();
    expect(document.documentElement.dataset.shapeColors).toBeUndefined();
    expect(document.documentElement.dataset.viewCubePosition).toBeUndefined();
  });

  it("PointerKind restores data-pointer on <html> even after pointerReach already initialized and React wiped <html>", () => {
    const expected = currentPointerType();
    expect(expected).toBeTruthy();

    // Simulate React rebuilding <html> after module evaluation wiped data-pointer.
    delete document.documentElement.dataset.pointer;
    expect(document.documentElement.dataset.pointer).toBeUndefined();

    mount(createElement(PointerKind));

    expect(document.documentElement.dataset.pointer).toBe(expected);
  });
});
