// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { applySettingsFile } from "@/lib/applySettingsFile";
import { syncWorkspaceDefaultWithServer } from "@/lib/serverWorkspaceDefault";
import { parseSettingsFile } from "@/lib/settingsFile";
import { readViewHabits, storeViewHabits, viewHabitsIn } from "@/lib/viewHabits";
import { WORKSPACE_DEFAULT_STORAGE_KEY } from "@/lib/workplaneSettings";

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

describe("audit gp26-03: legacy flushFlicker/flushHatch in viewHabitsIn", () => {
  afterEach(() => window.localStorage.clear());

  it("reads legacy flushHatch and flushFlicker with normalizeFlushFaces precedence", () => {
    expect(viewHabitsIn({ flushFlicker: true })).toEqual({ flushFaces: "flicker" });
    expect(viewHabitsIn({ flushHatch: true })).toEqual({ flushFaces: "hatch" });
    expect(viewHabitsIn({ flushHatch: true, flushFlicker: true })).toEqual({ flushFaces: "hatch" });
    expect(viewHabitsIn({ flushFaces: "calm", flushHatch: true })).toEqual({ flushFaces: "calm" });
    expect(viewHabitsIn({ flushFlicker: false, flushHatch: false })).toEqual({});
  });

  it("keeps legacy flushFlicker and flushHatch from an older settings file despite browser habits", () => {
    storeViewHabits({ flushFaces: "calm" });

    const flickerFile = parseSettingsFile(JSON.stringify({
      format: "layerling-settings",
      version: 1,
      workspace: { flushFlicker: true },
    }));
    expect(flickerFile?.workspace.flushFaces).toBe("flicker");
    applySettingsFile(flickerFile!);
    expect(readViewHabits().flushFaces).toBe("flicker");

    storeViewHabits({ flushFaces: "calm" });
    const hatchFile = parseSettingsFile(JSON.stringify({
      format: "layerling-settings",
      version: 1,
      workspace: { flushHatch: true },
    }));
    expect(hatchFile?.workspace.flushFaces).toBe("hatch");

    // A file without any flush mode still keeps the browser's current habit.
    const plainFile = parseSettingsFile(JSON.stringify({
      format: "layerling-settings",
      version: 1,
      workspace: { showShadows: false },
    }));
    expect(plainFile?.workspace.flushFaces).toBe("calm");
  });

  it("keeps legacy flushFlicker and flushHatch from a server default despite browser habits", async () => {
    storeViewHabits({ flushFaces: "calm" });
    const storage = memoryStorage();
    const fetchLegacy = (workspace: Record<string, unknown>) =>
      (async () => new Response(JSON.stringify({ enabled: true, settings: { workspace, snap: "1.0 mm" } }))) as typeof fetch;

    expect(await syncWorkspaceDefaultWithServer(storage, fetchLegacy({ flushFlicker: true }))).toBe("pulled");
    expect(JSON.parse(storage.getItem(WORKSPACE_DEFAULT_STORAGE_KEY)!).workspace.flushFaces).toBe("flicker");

    expect(await syncWorkspaceDefaultWithServer(storage, fetchLegacy({ flushHatch: true }))).toBe("pulled");
    expect(JSON.parse(storage.getItem(WORKSPACE_DEFAULT_STORAGE_KEY)!).workspace.flushFaces).toBe("hatch");
  });

  it("reads legacy flushFlicker from a saved default before viewHabits existed, while omitting default flushHatch", () => {
    window.localStorage.setItem(WORKSPACE_DEFAULT_STORAGE_KEY, JSON.stringify({ workspace: { flushFlicker: true }, snap: "1.0 mm" }));
    expect(readViewHabits()).toEqual({ flushFaces: "flicker" });

    window.localStorage.setItem(WORKSPACE_DEFAULT_STORAGE_KEY, JSON.stringify({ workspace: { flushHatch: true }, snap: "1.0 mm" }));
    expect(readViewHabits()).toEqual({});
  });
});
