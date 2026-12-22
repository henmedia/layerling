// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { StartPageSettings } from "@/components/StartPageSettings";
import * as viewHabits from "@/lib/viewHabits";
import {
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  saveWorkspaceDefault,
  WORKSPACE_DEFAULT_STORAGE_KEY,
} from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  window.localStorage.clear();
});

function mountStartPageSettings() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(React.createElement(StartPageSettings, { onClose: () => undefined }));
  });
  return container;
}

function flushSelect(host: HTMLElement) {
  return Array.from(host.querySelectorAll<HTMLSelectElement>("select")).find(
    (el) => Array.from(el.options).some((opt) => opt.value === "hatch") && el.options.length === 3,
  );
}

describe("Audit gp30-08: StartPageSettings syncViewHabits resets cleared or reset view habits via viewHabitPatch", () => {
  it("resets flushFaces back to app default when storage is cleared in another tab", () => {
    viewHabits.storeViewHabits({ flushFaces: "calm" });
    const host = mountStartPageSettings();
    expect(flushSelect(host)?.value).toBe("calm");

    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(flushSelect(host)?.value).toBe("hatch");
  });

  it("resets flushFaces back to app default when saved workspace default is reset to defaults", () => {
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "calm" }, DEFAULT_SNAP_GRID);
    window.localStorage.removeItem(viewHabits.VIEW_HABITS_STORAGE_KEY);
    const host = mountStartPageSettings();
    expect(flushSelect(host)?.value).toBe("calm");

    window.localStorage.setItem(
      WORKSPACE_DEFAULT_STORAGE_KEY,
      JSON.stringify({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE }, snap: DEFAULT_SNAP_GRID }),
    );
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: WORKSPACE_DEFAULT_STORAGE_KEY }));
    });
    expect(flushSelect(host)?.value).toBe("hatch");
  });

  it("uses viewHabitPatch in StartPageSettings.tsx", () => {
    const source = readFileSync(path.resolve(process.cwd(), "apps/web/src/components/StartPageSettings.tsx"), "utf8");
    const syncAt = source.indexOf("const syncViewHabits =");
    expect(syncAt).toBeGreaterThan(-1);
    const block = source.slice(Math.max(0, syncAt - 120), syncAt + 420);
    expect(block).toContain("viewHabitPatch(");
  });
});
