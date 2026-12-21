import { describe, expect, it } from "vitest";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

describe("viewCubeSideLock workspace setting", () => {
  it("defaults to false and preserves explicit true/false through normalization", () => {
    expect(DEFAULT_WORKPLANE_WORKSPACE.viewCubeSideLock).toBe(false);
    expect(normalizeWorkspaceSettings({}).viewCubeSideLock).toBe(false);
    expect(normalizeWorkspaceSettings({ viewCubeSideLock: false }).viewCubeSideLock).toBe(false);
    expect(normalizeWorkspaceSettings({ viewCubeSideLock: true }).viewCubeSideLock).toBe(true);
  });

  it("does not take the old default, saved under the old name by every design, for a choice", () => {
    expect(normalizeWorkspaceSettings({ viewCubeLocksSideView: true }).viewCubeSideLock).toBe(false);
  });
});
