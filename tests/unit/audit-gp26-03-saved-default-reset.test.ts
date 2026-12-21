// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { readViewHabits, storeViewHabits } from "@/lib/viewHabits";
import {
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  normalizeWorkspaceSettings,
  saveWorkspaceDefault,
  WORKSPACE_DEFAULT_STORAGE_KEY,
} from "@/lib/workplaneSettings";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key); },
    setItem: (key, value) => { values.set(key, String(value)); },
  };
}

describe("audit gp26-03: saveWorkspaceDefault respects explicit view habits when updating or resetting", () => {
  afterEach(() => window.localStorage.clear());

  it("lets saveWorkspaceDefault reset SAVED_DEFAULT_KEY back to app defaults instead of keeping stale habits", () => {
    saveWorkspaceDefault(
      { ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "calm", viewCubeLocksSideView: false },
      DEFAULT_SNAP_GRID,
    );
    expect(readViewHabits()).toEqual({ flushFaces: "calm", viewCubeLocksSideView: false });

    // Resetting the saved default back to DEFAULT_WORKPLANE_WORKSPACE must not be overwritten by the old SAVED_DEFAULT_KEY.
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE }, DEFAULT_SNAP_GRID);
    const stored = JSON.parse(window.localStorage.getItem(WORKSPACE_DEFAULT_STORAGE_KEY)!);
    expect(stored.workspace.flushFaces).toBe("hatch");
    expect(stored.workspace.viewCubeLocksSideView).toBe(true);
    expect(readViewHabits()).toEqual({});
  });

  it("lets saveWorkspaceDefault change SAVED_DEFAULT_KEY to another non-default mode", () => {
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "calm" }, DEFAULT_SNAP_GRID);
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "flicker" }, DEFAULT_SNAP_GRID);
    expect(readViewHabits()).toEqual({ flushFaces: "flicker" });
  });

  it("writes the caller's view habits to a custom storage without bleeding window.localStorage habits", () => {
    storeViewHabits({ flushFaces: "calm", viewCubeLocksSideView: false });
    const other = memoryStorage();
    saveWorkspaceDefault(
      { ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "flicker", viewCubeLocksSideView: true },
      DEFAULT_SNAP_GRID,
      other,
    );
    const stored = JSON.parse(other.getItem(WORKSPACE_DEFAULT_STORAGE_KEY)!);
    expect(stored.workspace.flushFaces).toBe("flicker");
    expect(stored.workspace.viewCubeLocksSideView).toBe(true);
    // Normal browser design loading still overlays this browser's chosen view habits.
    expect(normalizeWorkspaceSettings({ flushFaces: "hatch", viewCubeLocksSideView: true })).toMatchObject({
      flushFaces: "calm",
      viewCubeLocksSideView: false,
    });
  });
});
