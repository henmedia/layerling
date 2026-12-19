import { describe, expect, it } from "vitest";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  PAN_SPEED_SLIDER_MAX,
  WORKSPACE_DEFAULT_STORAGE_KEY,
  ZOOM_SPEED_SLIDER_MAX,
  normalizeWorkspaceSettings,
  readWorkspaceDefault,
} from "@/lib/workplaneSettings";
import { centeredWorkplaneGridCoordinates } from "@/lib/workplaneGrid";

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

describe("audit gp14-15: workspace settings normalization and defaults", () => {
  it("clamps width, depth, gridBlockSize, zoomSpeed, and panSpeed to the UI limits", () => {
    const low = normalizeWorkspaceSettings({
      width: -50,
      depth: 0,
      gridBlockPreset: "Custom",
      gridBlockSize: -10,
      zoomSpeed: -3,
      panSpeed: 0,
    });
    expect(low.width).toBe(60);
    expect(low.depth).toBe(60);
    expect(low.gridBlockSize).toBe(1);
    expect(low.zoomSpeed).toBe(1);
    expect(low.panSpeed).toBe(1);

    const high = normalizeWorkspaceSettings({
      width: 1e9,
      depth: 1e9,
      gridBlockPreset: "Custom",
      gridBlockSize: 99999,
      zoomSpeed: 999,
      panSpeed: 999,
    });
    expect(high.width).toBe(5000);
    expect(high.depth).toBe(5000);
    expect(high.gridBlockSize).toBe(200);
    expect(high.zoomSpeed).toBe(ZOOM_SPEED_SLIDER_MAX);
    expect(high.panSpeed).toBe(PAN_SPEED_SLIDER_MAX);

    // Clamped width keeps grid coordinate generation fast and bounded (no 1e9-element allocation).
    expect(centeredWorkplaneGridCoordinates(high.width, high.gridBlockSize).length).toBeLessThan(100);
  });

  it("rejects non-hex background strings and falls back like the other colour fields", () => {
    const broken = normalizeWorkspaceSettings({ background: "not-a-color" });
    expect(broken.background).toBe(DEFAULT_WORKPLANE_WORKSPACE.background);

    const valid = normalizeWorkspaceSettings({ background: "#123456" });
    expect(valid.background).toBe("#123456");
  });

  it("ignores a JSON array stored under the workspace default key", () => {
    const storage = memoryStorage();
    storage.setItem(WORKSPACE_DEFAULT_STORAGE_KEY, "[]");
    expect(readWorkspaceDefault(storage)).toBeNull();
  });
});
