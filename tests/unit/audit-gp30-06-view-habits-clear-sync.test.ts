// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { syncWorkspaceDefaultWithServer } from "@/lib/serverWorkspaceDefault";
import * as viewHabits from "@/lib/viewHabits";
import {
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  saveWorkspaceDefault,
} from "@/lib/workplaneSettings";

describe("Audit gp30-06: clearing or resetting stored view habits restores app defaults in open viewports", () => {
  afterEach(() => window.localStorage.clear());

  it("resets previously stored view habits back to app defaults when cleared, while leaving never-set habits untouched", () => {
    const patchFn = (viewHabits as Record<string, unknown>).viewHabitPatch as
      | ((previous: viewHabits.ViewHabits, next: viewHabits.ViewHabits) => viewHabits.ViewHabits)
      | undefined;
    expect(typeof patchFn).toBe("function");

    // Browser had viewCubeSideLock enabled; another tab clears localStorage -> readViewHabits() is {}.
    viewHabits.storeViewHabits({ viewCubeSideLock: true, flushFaces: "calm", viewCentredOnOpenArea: false });
    const beforeClear = viewHabits.readViewHabits();
    expect(beforeClear).toEqual({ viewCubeSideLock: true, flushFaces: "calm", viewCentredOnOpenArea: false });

    window.localStorage.clear();
    const afterClear = viewHabits.readViewHabits();
    expect(afterClear).toEqual({});
    expect(patchFn!(beforeClear, afterClear)).toEqual({
      viewCubeSideLock: false,
      flushFaces: "hatch",
      viewCentredOnOpenArea: true,
    });

    // Only keys previously overridden by view habits reset; a design's own flushFaces stays untouched.
    expect(patchFn!({ viewCubeSideLock: true }, {})).toEqual({ viewCubeSideLock: false });
    expect(patchFn!({}, { viewCubeSideLock: true })).toEqual({ viewCubeSideLock: true });
    expect(patchFn!({ viewCubeSideLock: true, flushFaces: "calm" }, { flushFaces: "flicker" })).toEqual({
      flushFaces: "flicker",
      viewCubeSideLock: false,
    });
  });

  it("resets habits when saved default or server default is reset back to app defaults", async () => {
    const patchFn = (viewHabits as Record<string, unknown>).viewHabitPatch as
      | ((previous: viewHabits.ViewHabits, next: viewHabits.ViewHabits) => viewHabits.ViewHabits)
      | undefined;
    expect(typeof patchFn).toBe("function");

    // Saved default had viewCubeSideLock: true (with no VIEW_HABITS_STORAGE_KEY).
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, viewCubeSideLock: true }, DEFAULT_SNAP_GRID);
    const beforeReset = viewHabits.readViewHabits();
    expect(beforeReset).toEqual({ viewCubeSideLock: true });

    // Server default or another tab resets saved default back to DEFAULT_WORKPLANE_WORKSPACE.
    const fetchServer = (async () => new Response(JSON.stringify({
      enabled: true,
      settings: { workspace: { ...DEFAULT_WORKPLANE_WORKSPACE }, snap: DEFAULT_SNAP_GRID },
    }))) as typeof fetch;
    expect(await syncWorkspaceDefaultWithServer(window.localStorage, fetchServer)).toBe("pulled");

    const afterReset = viewHabits.readViewHabits();
    expect(afterReset).toEqual({});
    expect(patchFn!(beforeReset, afterReset)).toEqual({ viewCubeSideLock: false });
  });

  it("wires viewHabitPatch into WorkplaneViewport's storage and VIEW_HABITS_CHANGED_EVENT sync", () => {
    const source = readFileSync(
      path.resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"),
      "utf8",
    );
    const first = source.indexOf("VIEW_HABITS_STORAGE_KEY");
    const effectPos = source.indexOf("VIEW_HABITS_STORAGE_KEY", first + 1);
    expect(effectPos).toBeGreaterThan(-1);
    const block = source.slice(Math.max(0, effectPos - 500), effectPos + 450);
    expect(block).toContain("viewHabitPatch(");
    expect(block).toContain("VIEW_HABITS_CHANGED_EVENT");
    expect(block).toContain("WORKSPACE_DEFAULT_STORAGE_KEY");
  });
});
