// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { applySettingsFile } from "@/lib/applySettingsFile";
import { parseSettingsFile, SETTINGS_FILE_FORMAT, SETTINGS_FILE_VERSION } from "@/lib/settingsFile";
import { storeViewHabits } from "@/lib/viewHabits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { normalizeWorkspaceProfiles, readWorkspaceProfiles, withWorkspaceProfile } from "@/lib/workspaceProfiles";

afterEach(() => {
  window.localStorage.clear();
});

describe("Audit gp35-78: workspace profiles preserve their own view habits", () => {
  it("does not overwrite a profile's view habits with window.localStorage in withWorkspaceProfile or normalizeWorkspaceProfiles", () => {
    storeViewHabits({ flushFaces: "calm", viewCubeSideLock: true, viewCentredOnOpenArea: false });
    const profileWorkspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      width: 300,
      flushFaces: "flicker" as const,
      viewCubeSideLock: false,
      viewCentredOnOpenArea: true,
    };

    const saved = withWorkspaceProfile([], "PrinterA", profileWorkspace, "0.5 mm");
    expect(saved).not.toBeNull();
    expect(saved![0].workspace.flushFaces).toBe("flicker");
    expect(saved![0].workspace.viewCubeSideLock).toBe(false);
    expect(saved![0].workspace.viewCentredOnOpenArea).toBe(true);

    const normalized = normalizeWorkspaceProfiles(saved);
    expect(normalized[0].workspace.flushFaces).toBe("flicker");
    expect(normalized[0].workspace.viewCubeSideLock).toBe(false);
    expect(normalized[0].workspace.viewCentredOnOpenArea).toBe(true);
  });

  it("preserves a profile's view habits when importing a settings file whose top-level workspace has different view habits", () => {
    const raw = JSON.stringify({
      format: SETTINGS_FILE_FORMAT,
      version: SETTINGS_FILE_VERSION,
      savedAt: "2026-12-26T04:00:00.000Z",
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, flushFaces: "calm", viewCubeSideLock: true, viewCentredOnOpenArea: false },
      snap: "1.0 mm",
      browser: {
        theme: "light",
        toolbarSize: "medium",
        viewCubePosition: "top-left",
        shapeColors: true,
        printerPlays: {},
        workspaceProfiles: [
          {
            name: "Draft",
            workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 250, flushFaces: "flicker", viewCubeSideLock: false, viewCentredOnOpenArea: true },
            snap: "0.5 mm",
          },
        ],
      },
    });

    const parsed = parseSettingsFile(raw);
    expect(parsed).not.toBeNull();
    applySettingsFile(parsed!);

    const stored = readWorkspaceProfiles(window.localStorage);
    expect(stored).toHaveLength(1);
    expect(stored[0].workspace.flushFaces).toBe("flicker");
    expect(stored[0].workspace.viewCubeSideLock).toBe(false);
    expect(stored[0].workspace.viewCentredOnOpenArea).toBe(true);
  });
});
