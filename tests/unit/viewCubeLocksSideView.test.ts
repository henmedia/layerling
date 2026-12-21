import { describe, expect, it } from "vitest";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

describe("viewCubeLocksSideView workspace setting", () => {
  it("defaults to true and preserves explicit true/false through normalization", () => {
    expect(DEFAULT_WORKPLANE_WORKSPACE.viewCubeLocksSideView).toBe(true);
    expect(normalizeWorkspaceSettings({}).viewCubeLocksSideView).toBe(true);
    expect(normalizeWorkspaceSettings({ viewCubeLocksSideView: false }).viewCubeLocksSideView).toBe(false);
    expect(normalizeWorkspaceSettings({ viewCubeLocksSideView: true }).viewCubeLocksSideView).toBe(true);
  });
});
