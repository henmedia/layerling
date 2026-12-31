import { describe, expect, it } from "vitest";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  readWorkspaceDefault,
  saveBedOverhangWarningOffForNewDesigns,
  saveWorkspaceDefault,
} from "@/lib/workplaneSettings";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    clear: () => values.clear(),
    key: () => null,
    length: 0,
  };
}

describe("Don't warn again in the build volume warning (Discussion #3273)", () => {
  it("switches the warning off for new designs when there is no saved default", () => {
    const storage = memoryStorage();
    saveBedOverhangWarningOffForNewDesigns(storage);
    expect(readWorkspaceDefault(storage)?.workspace.warnBedOverhang).toBe(false);
  });

  it("changes only that setting of a saved default", () => {
    const storage = memoryStorage();
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 333, showGrid: false }, "0.5 mm", storage);
    saveBedOverhangWarningOffForNewDesigns(storage);
    const saved = readWorkspaceDefault(storage);
    expect(saved?.workspace).toMatchObject({ width: 333, showGrid: false, warnBedOverhang: false });
    expect(saved?.snap).toBe("0.5 mm");
  });
});
