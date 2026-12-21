// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { StartPageSettings } from "@/components/StartPageSettings";
import { syncWorkspaceDefaultWithServer } from "@/lib/serverWorkspaceDefault";
import * as viewHabits from "@/lib/viewHabits";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  normalizeWorkspaceSettings,
  WORKSPACE_DEFAULT_STORAGE_KEY,
} from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("audit gp26-03: view habits under blocked/full storage and in-tab/cross-tab sync", () => {
  afterEach(() => window.localStorage.clear());

  it("keeps view habits for the open page when window.localStorage is blocked (throws SecurityError)", () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() { throw new DOMException("blocked", "SecurityError"); },
    });
    try {
      viewHabits.storeViewHabits({ flushFaces: "calm", viewCubeLocksSideView: false });
      expect(viewHabits.readViewHabits()).toEqual({ flushFaces: "calm", viewCubeLocksSideView: false });
      expect(normalizeWorkspaceSettings({})).toMatchObject({
        flushFaces: "calm",
        viewCubeLocksSideView: false,
      });
    } finally {
      if (descriptor) Object.defineProperty(window, "localStorage", descriptor);
    }
    // Once normal storage is available again, unreadable-storage unsaved state does not leak into clean storage.
    expect(viewHabits.readViewHabits()).toEqual({});
  });

  it("clears stale unsaved view habits when another tab writes or clears storage", () => {
    viewHabits.storeViewHabits({ flushFaces: "calm" });
    const full = {
      getItem: (key: string) => window.localStorage.getItem(key),
      setItem: () => { throw new Error("quota"); },
    };
    viewHabits.storeViewHabits({ flushFaces: "flicker" }, full);
    expect(viewHabits.readViewHabits().flushFaces).toBe("flicker");

    // Another tab frees quota and writes a newer habit.
    window.localStorage.setItem(viewHabits.VIEW_HABITS_STORAGE_KEY, JSON.stringify({ flushFaces: "hatch" }));
    expect(viewHabits.readViewHabits().flushFaces).toBe("hatch");

    // Failed write followed by another tab clearing storage.
    viewHabits.storeViewHabits({ flushFaces: "flicker" }, full);
    expect(viewHabits.readViewHabits().flushFaces).toBe("flicker");
    window.localStorage.clear();
    expect(viewHabits.readViewHabits()).toEqual({});
  });

  it("dispatches VIEW_HABITS_CHANGED_EVENT in-tab and syncs StartPageSettings and WorkplaneViewport", async () => {
    const eventName = (viewHabits as Record<string, unknown>).VIEW_HABITS_CHANGED_EVENT;
    expect(typeof eventName).toBe("string");

    let fired = 0;
    const onChanged = () => { fired += 1; };
    window.addEventListener(eventName as string, onChanged);
    try {
      viewHabits.storeViewHabits({ showShadows: false });
      expect(fired).toBe(0);
      viewHabits.storeViewHabits({ flushFaces: "calm" });
      expect(fired).toBe(1);

      // Pulling a server default into window.localStorage also notifies same-tab listeners.
      const fetchServer = (async () => new Response(JSON.stringify({
        enabled: true,
        settings: { workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, viewCubeLocksSideView: false }, snap: "1.0 mm" },
      }))) as typeof fetch;
      expect(await syncWorkspaceDefaultWithServer(window.localStorage, fetchServer)).toBe("pulled");
      expect(fired).toBe(2);
    } finally {
      window.removeEventListener(eventName as string, onChanged);
    }

    // StartPageSettings updates on both same-tab VIEW_HABITS_CHANGED_EVENT and cross-tab WORKSPACE_DEFAULT_STORAGE_KEY.
    window.localStorage.clear();
    const container = document.createElement("div");
    document.body.appendChild(container);
    let root: Root | null = null;
    try {
      await act(async () => {
        root = createRoot(container);
        root.render(React.createElement(StartPageSettings, { onClose: () => undefined }));
      });
      const flushSelect = () =>
        Array.from(container.querySelectorAll<HTMLSelectElement>("select"))
          .find((el) => Array.from(el.options).some((opt) => opt.value === "hatch" && el.options.length === 3));
      expect(flushSelect()?.value).toBe("hatch");

      // Cross-tab saved default update when VIEW_HABITS_STORAGE_KEY is still absent.
      window.localStorage.setItem(
        WORKSPACE_DEFAULT_STORAGE_KEY,
        JSON.stringify({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "calm" }, snap: "1.0 mm" }),
      );
      await act(async () => {
        window.dispatchEvent(new StorageEvent("storage", { key: WORKSPACE_DEFAULT_STORAGE_KEY }));
      });
      expect(flushSelect()?.value).toBe("calm");

      // Same-tab storeViewHabits update (e.g. backup restore / applySettingsFile).
      await act(async () => {
        viewHabits.storeViewHabits({ flushFaces: "flicker" });
      });
      expect(flushSelect()?.value).toBe("flicker");
    } finally {
      if (root) {
        await act(async () => {
          root!.unmount();
        });
      }
      container.remove();
    }

    // WorkplaneViewport subscribes to VIEW_HABITS_CHANGED_EVENT and WORKSPACE_DEFAULT_STORAGE_KEY storage events.
    const viewportSource = readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
      "utf8",
    );
    const anchor = viewportSource.indexOf("VIEW_HABITS_STORAGE_KEY");
    const effectStart = viewportSource.indexOf("VIEW_HABITS_STORAGE_KEY", anchor + 1);
    expect(effectStart).toBeGreaterThan(-1);
    const block = viewportSource.slice(Math.max(0, effectStart - 350), effectStart + 500);
    expect(block).toContain("VIEW_HABITS_CHANGED_EVENT");
    expect(block).toContain("WORKSPACE_DEFAULT_STORAGE_KEY");
    expect(block).toContain("removeEventListener(VIEW_HABITS_CHANGED_EVENT");
  });
});
