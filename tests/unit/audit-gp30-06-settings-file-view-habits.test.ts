// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { buildSettingsFile, parseSettingsFile, readBrowserSettings, settingsFileText } from "@/lib/settingsFile";
import { storeViewHabits } from "@/lib/viewHabits";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const NOW = new Date("2026-12-22T02:00:00Z");

describe("Audit gp30-06: buildSettingsFile preserves explicit view habits", () => {
  afterEach(() => window.localStorage.clear());

  it("keeps the workspace's own viewCubeSideLock, flushFaces and viewCentredOnOpenArea instead of overwriting them with window.localStorage", () => {
    storeViewHabits({
      viewCubeSideLock: true,
      flushFaces: "calm",
      viewCentredOnOpenArea: false,
    });

    const explicit = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      viewCubeSideLock: false,
      flushFaces: "flicker" as const,
      viewCentredOnOpenArea: true,
    };
    const built = buildSettingsFile(explicit, DEFAULT_SNAP_GRID, readBrowserSettings(null), NOW);

    expect(built.workspace.viewCubeSideLock).toBe(false);
    expect(built.workspace.flushFaces).toBe("flicker");
    expect(built.workspace.viewCentredOnOpenArea).toBe(true);

    // Round trip through JSON text and parseSettingsFile keeps the exported values even while localStorage differs.
    const parsed = parseSettingsFile(settingsFileText(built));
    expect(parsed).not.toBeNull();
    expect(parsed!.workspace.viewCubeSideLock).toBe(false);
    expect(parsed!.workspace.flushFaces).toBe("flicker");
    expect(parsed!.workspace.viewCentredOnOpenArea).toBe(true);
  });

  it("still exports matching browser habits and strips design plates as before", () => {
    storeViewHabits({ viewCubeSideLock: true, flushFaces: "calm", viewCentredOnOpenArea: false });
    const built = buildSettingsFile(
      { ...DEFAULT_WORKPLANE_WORKSPACE, viewCubeSideLock: true, flushFaces: "calm", viewCentredOnOpenArea: false, plates: ["A", "B"] },
      "2.0 mm",
      readBrowserSettings(null),
      NOW,
    );
    expect(built.workspace.viewCubeSideLock).toBe(true);
    expect(built.workspace.flushFaces).toBe("calm");
    expect(built.workspace.viewCentredOnOpenArea).toBe(false);
    expect(built.workspace.plates).toBeUndefined();
    expect(built.snap).toBe("2.0 mm");
  });
});
