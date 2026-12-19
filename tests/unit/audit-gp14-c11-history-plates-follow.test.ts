import { describe, expect, it } from "vitest";
import { workspaceAcrossHistoryFollow } from "@/lib/editorHistory";

// Undo/Redo and the view on the build plates (#2849): the view follows only when plates go away.
const workspace = (plates: string[]) => ({ width: 200, depth: 200, plates });
const step = (before: string[], after: string[]) => ({ plateChange: { before, after } });

describe("Audit gp14-c11: Undo and Redo across plate changes", () => {
  it("follows when an Undo takes a plate away", () => {
    const entries = [{}, step(["", ""], ["", "", ""])];
    const result = workspaceAcrossHistoryFollow(entries, 1, 0, workspace(["", "", ""]));
    expect(result?.workspace.plates).toHaveLength(2);
    expect(result?.viewFollows).toBe(true);
  });

  it("stays when an Undo brings a removed plate back", () => {
    const entries = [{}, step(["", "", ""], ["", ""])];
    const result = workspaceAcrossHistoryFollow(entries, 1, 0, workspace(["", ""]));
    expect(result?.workspace.plates).toHaveLength(3);
    expect(result?.viewFollows).toBe(false);
  });

  it("stays when the count is kept (a rename)", () => {
    const entries = [{}, step(["", ""], ["A", ""])];
    const result = workspaceAcrossHistoryFollow(entries, 1, 0, workspace(["A", ""]));
    expect(result).not.toBeNull();
    expect(result?.viewFollows).toBe(false);
  });

  it("gives nothing when no step on the way changed the plates", () => {
    expect(workspaceAcrossHistoryFollow([{}, {}], 1, 0, workspace(["", ""]))).toBeNull();
  });
});
