// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { memoryMeterShown } from "@/lib/historyMemoryMeter";
import { setLanguage } from "@/lib/i18n";
import { forgetViewBarsCache, readViewBars, useViewBars, VIEW_BARS_STORAGE_KEY } from "@/lib/viewBars";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The switch for the footer's memory bar in the settings (asked in the drucktipps3d.de forum, December 2026). */
let root: Root | null = null;
let host: HTMLElement | null = null;

beforeEach(() => {
  setLanguage("en");
  localStorage.removeItem(VIEW_BARS_STORAGE_KEY);
  forgetViewBarsCache();
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  localStorage.removeItem(VIEW_BARS_STORAGE_KEY);
  forgetViewBarsCache();
});

/** What the editor asks for: is the bar there, at this level? */
function Shown({ level }: { level: number }) {
  return createElement("output", null, memoryMeterShown(useViewBars().memoryBar, level) ? "shown" : "gone");
}

function openSettings(level: number) {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  const nothing = () => undefined;
  act(() => root!.render(createElement("div", null, createElement(Shown, { level }), createElement(WorkspaceSettingsModal, {
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snap: "1 mm",
    themePreference: "light",
    moveDimensionsEnabled: true,
    originDimensionsEnabled: true,
    startInPerspective: true,
    hasStartView: false,
    onWorkspaceChange: nothing,
    onSnapChange: nothing,
    onMoveDimensionsEnabledChange: nothing,
    onOriginDimensionsEnabledChange: nothing,
    onStartInPerspectiveChange: nothing,
    onSaveStartView: nothing,
    onResetStartView: nothing,
    onMakeDefault: nothing,
    onClose: nothing,
  }))));
  const labels = () => [...host!.querySelectorAll<HTMLLabelElement>("label")].filter((label) => label.textContent?.includes("Memory bar in the footer"));
  for (const tab of host.querySelectorAll<HTMLButtonElement>(".workspace-settings-nav > button")) {
    if (labels().length) break;
    act(() => tab.click());
  }
  expect(labels()).toHaveLength(1);
  return labels()[0].querySelector<HTMLInputElement>("input[type=checkbox]")!;
}

describe("the memory bar's switch in the settings", () => {
  it("is on to begin with, takes the green bar away at once and brings it back, and is kept in the browser", () => {
    const box = openSettings(0.1);
    const bar = () => host!.querySelector("output")!.textContent;
    expect(box.checked).toBe(true);
    expect(bar()).toBe("shown");
    act(() => box.click());
    expect(bar()).toBe("gone");
    expect(JSON.parse(localStorage.getItem(VIEW_BARS_STORAGE_KEY)!)).toEqual({ viewBar: true, measureBar: false, memoryBar: false });
    act(() => box.click());
    expect(bar()).toBe("shown");
    expect(readViewBars().memoryBar).toBe(true);
  });

  it("does not hide a bar that is orange or red", () => {
    const box = openSettings(0.6);
    act(() => box.click());
    expect(readViewBars().memoryBar).toBe(false);
    expect(host!.querySelector("output")!.textContent).toBe("shown");
  });
});
