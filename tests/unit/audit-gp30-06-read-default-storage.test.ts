// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { storeViewHabits } from "@/lib/viewHabits";
import {
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  readWorkspaceDefault,
  resetGridInSavedDefault,
  saveShapeDefaultsForNewDesigns,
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

describe("Audit gp30-06: readWorkspaceDefault reads view habits from the given storage, not window.localStorage", () => {
  afterEach(() => window.localStorage.clear());

  it("does not bleed window.localStorage view habits into a custom storage read or reset", () => {
    storeViewHabits({
      viewCubeSideLock: true,
      flushFaces: "calm",
      viewCentredOnOpenArea: false,
    });

    const other = memoryStorage();
    saveWorkspaceDefault(
      { ...DEFAULT_WORKPLANE_WORKSPACE, viewCubeSideLock: false, flushFaces: "flicker", viewCentredOnOpenArea: true, gridColor: "#112233" },
      DEFAULT_SNAP_GRID,
      other,
    );

    const read = readWorkspaceDefault(other);
    expect(read?.workspace.viewCubeSideLock).toBe(false);
    expect(read?.workspace.flushFaces).toBe("flicker");
    expect(read?.workspace.viewCentredOnOpenArea).toBe(true);

    // Older saved default (before viewCubeSideLock existed) in another storage must get app default false, not window.localStorage's true.
    other.setItem(WORKSPACE_DEFAULT_STORAGE_KEY, JSON.stringify({
      workspace: { viewCubeLocksSideView: true, gridColor: "#112233" },
      snap: DEFAULT_SNAP_GRID,
    }));
    expect(readWorkspaceDefault(other)?.workspace.viewCubeSideLock).toBe(false);

    // resetGridInSavedDefault and saveShapeDefaultsForNewDesigns on custom storage must not overwrite its view habits with window.localStorage.
    saveWorkspaceDefault(
      { ...DEFAULT_WORKPLANE_WORKSPACE, viewCubeSideLock: false, flushFaces: "flicker", viewCentredOnOpenArea: true, gridColor: "#112233" },
      DEFAULT_SNAP_GRID,
      other,
    );
    expect(resetGridInSavedDefault(other)).toBe(true);
    expect(readWorkspaceDefault(other)?.workspace).toMatchObject({
      viewCubeSideLock: false,
      flushFaces: "flicker",
      viewCentredOnOpenArea: true,
      gridColor: DEFAULT_WORKPLANE_WORKSPACE.gridColor,
    });

    expect(saveShapeDefaultsForNewDesigns("box", { width: 40 }, other)).toBe(true);
    expect(readWorkspaceDefault(other)?.workspace).toMatchObject({
      viewCubeSideLock: false,
      flushFaces: "flicker",
      viewCentredOnOpenArea: true,
      shapeCustomizations: { box: { width: 40 } },
    });

    const emptyOther = memoryStorage();
    expect(saveShapeDefaultsForNewDesigns("box", { width: 50 }, emptyOther)).toBe(true);
    expect(readWorkspaceDefault(emptyOther)?.workspace).toMatchObject({
      viewCubeSideLock: false,
      flushFaces: "hatch",
      viewCentredOnOpenArea: true,
      shapeCustomizations: { box: { width: 50 } },
    });
  });

  it("still applies window.localStorage view habits when reading the browser's own saved default", () => {
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, background: "#223344" }, DEFAULT_SNAP_GRID);
    storeViewHabits({ viewCubeSideLock: true, flushFaces: "calm" });
    const read = readWorkspaceDefault();
    expect(read?.workspace.background).toBe("#223344");
    expect(read?.workspace.viewCubeSideLock).toBe(true);
    expect(read?.workspace.flushFaces).toBe("calm");
    expect(read?.workspace.viewCentredOnOpenArea).toBe(true);
  });
});
