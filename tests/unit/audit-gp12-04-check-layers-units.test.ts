import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(
  path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

describe("Audit gp12-04: check_layers formats units from viewedWorkspace instead of live workspaceSettingsRef", () => {
  it("reads units and scale from viewedWorkspace in check_layers", () => {
    const start = editorSource.indexOf('if (command.action === "check_layers") {');
    expect(start).toBeGreaterThan(-1);
    const end = editorSource.indexOf('if (command.action === "split_bolt") {', start);
    expect(end).toBeGreaterThan(start);
    const block = editorSource.slice(start, end);

    expect(block).toContain("viewedWorkspace()");
    expect(block).not.toContain("workspaceSettingsRef.current");
  });
});
