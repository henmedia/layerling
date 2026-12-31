import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const EDITOR_SOURCE = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)),
  "utf8",
);

describe("audit gp9-07: dropped edge-treatment notices on sketch rebuilds and MCP ungroup", () => {
  it("scheduleSketchFillUpdate warns when rebuilding the fill drops edge treatments", () => {
    const start = EDITOR_SOURCE.indexOf("const scheduleSketchFillUpdate = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const body = EDITOR_SOURCE.slice(start, start + 3200);
    expect(body).toContain("sketchRebuildDropsTreatments(sourceTarget)");
    expect(body).toContain('t("status.sketchUpdatedEdgesLost")');
  });

  it("scheduleRevolveShapeUpdate warns when rebuilding the revolve drops edge treatments", () => {
    const start = EDITOR_SOURCE.indexOf("const scheduleRevolveShapeUpdate = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const body = EDITOR_SOURCE.slice(start, start + 3200);
    expect(body).toContain("sketchRebuildDropsTreatments(source)");
    expect(body).toContain('t("status.sketchUpdatedEdgesLost")');
  });

  it("MCP update_object warns when sketch fill, operation, or revolve smoothness rebuild drops edge treatments", () => {
    // All three end in one place since audit gp34-77 (audit-gp34-77-mcp-real-editor.test.ts asks the editor itself).
    const start = EDITOR_SOURCE.indexOf("const sketchRebuilt = (rebuilt: WorkplaneShape");
    expect(start).toBeGreaterThan(-1);
    const body = EDITOR_SOURCE.slice(start, start + 5000);
    expect(body).toContain("sketchEdgesLost ||= sketchRebuildDropsTreatments(updated) && !rebuilt.edgeTreatments?.length;");
    expect(body.match(/ sketchRebuilt\(/g)).toHaveLength(3);
    expect(body).toContain("sketchProfileDroppedEdges ||= sketchEdgesLost;");
    expect(body).toContain('t("status.sketchUpdatedEdgesLost")');
  });

  it("MCP ungroup_objects reports status.ungroupedEdgesTakenBack when ungrouping a treated group", () => {
    const start = EDITOR_SOURCE.indexOf('if (command.action === "ungroup_objects")');
    expect(start).toBeGreaterThan(-1);
    const end = EDITOR_SOURCE.indexOf('if (command.action ===', start + 10);
    const body = EDITOR_SOURCE.slice(start, end > -1 ? end : start + 2000);
    expect(body).toContain("tookEdgesBack");
    expect(body).toContain('t("status.ungroupedEdgesTakenBack")');
  });
});
