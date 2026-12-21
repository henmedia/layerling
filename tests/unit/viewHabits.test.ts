// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { applySettingsFile } from "@/lib/applySettingsFile";
import { parseSettingsFile } from "@/lib/settingsFile";
import { readViewHabits, storeViewHabits, VIEW_HABITS_STORAGE_KEY } from "@/lib/viewHabits";
import { normalizeWorkspaceSettings, saveWorkspaceDefault, DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

// Flush faces and the view cube lock are how someone works, not part of a design (Discussion #2902).
describe("view habits", () => {
  afterEach(() => window.localStorage.clear());

  it("leaves a design its own values until the browser has chosen", () => {
    const workspace = normalizeWorkspaceSettings({ flushFaces: "calm", viewCubeLocksSideView: false });
    expect(workspace.flushFaces).toBe("calm");
    expect(workspace.viewCubeLocksSideView).toBe(false);
  });

  it("puts the chosen values over every design, old and new", () => {
    storeViewHabits({ flushFaces: "flicker" });
    storeViewHabits({ viewCubeLocksSideView: false, showShadows: true });
    for (const stored of [{}, { flushFaces: "hatch", viewCubeLocksSideView: true }, { flushHatch: true }]) {
      const workspace = normalizeWorkspaceSettings(stored);
      expect(workspace.flushFaces).toBe("flicker");
      expect(workspace.viewCubeLocksSideView).toBe(false);
    }
  });

  it("changes nothing for a patch without the two settings", () => {
    storeViewHabits({ showShadows: false });
    expect(window.localStorage.getItem(VIEW_HABITS_STORAGE_KEY)).toBeNull();
  });

  it("takes over what was chosen in a saved default, but not the values the app starts with", () => {
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE }, DEFAULT_SNAP_GRID);
    expect(readViewHabits()).toEqual({});
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "calm" }, DEFAULT_SNAP_GRID);
    expect(readViewHabits()).toEqual({ flushFaces: "calm" });
  });

  it("lets a settings file bring its values although the browser had chosen others", () => {
    storeViewHabits({ flushFaces: "flicker", viewCubeLocksSideView: true });
    const file = parseSettingsFile(JSON.stringify({
      format: "layerling-settings",
      version: 1,
      workspace: { flushFaces: "calm", viewCubeLocksSideView: false },
    }));
    expect(file.workspace.flushFaces).toBe("calm");
    applySettingsFile(file);
    // The file's workspace is read whole, so the view centring it leaves out comes with its default.
    expect(readViewHabits()).toEqual({ flushFaces: "calm", viewCubeLocksSideView: false, viewCentredOnOpenArea: true });
  });

  it("keeps the newer choice for the open page when it cannot be written", () => {
    storeViewHabits({ flushFaces: "calm" });
    const full = { getItem: (key: string) => window.localStorage.getItem(key), setItem: () => { throw new Error("quota"); } };
    storeViewHabits({ flushFaces: "flicker" }, full);
    expect(readViewHabits().flushFaces).toBe("flicker");
    storeViewHabits({ flushFaces: "hatch" });
    expect(readViewHabits().flushFaces).toBe("hatch");
  });

  it("survives broken stored text", () => {
    window.localStorage.setItem(VIEW_HABITS_STORAGE_KEY, "{broken");
    expect(readViewHabits()).toEqual({});
    expect(normalizeWorkspaceSettings({ flushFaces: "calm" }).flushFaces).toBe("calm");
  });
});
