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
    const body = EDITOR_SOURCE.slice(start, start + 2600);
    expect(body).toContain("sketchRebuildDropsTreatments(sourceTarget)");
    expect(body).toContain('t("status.sketchUpdatedEdgesLost")');
  });

  it("scheduleRevolveShapeUpdate warns when rebuilding the revolve drops edge treatments", () => {
    const start = EDITOR_SOURCE.indexOf("const scheduleRevolveShapeUpdate = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const body = EDITOR_SOURCE.slice(start, start + 2600);
    expect(body).toContain("sketchRebuildDropsTreatments(source)");
    expect(body).toContain('t("status.sketchUpdatedEdgesLost")');
  });

  it("MCP update_object warns when sketch fill, operation, or revolve smoothness rebuild drops edge treatments", () => {
    const start = EDITOR_SOURCE.indexOf("const fillProfile = updated.sketchProfile");
    expect(start).toBeGreaterThan(-1);
    const body = EDITOR_SOURCE.slice(start, start + 4000);
    const matches = body.match(/sketchRebuildDropsTreatments\(/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(3);
    expect(body).toContain('t("status.sketchUpdatedEdgesLost")');
  });

  it("MCP ungroup_objects reports status.ungroupedEdgesTakenBack when ungrouping a treated group", () => {
    const start = EDITOR_SOURCE.indexOf('if (command.action === "ungroup_objects")');
    expect(start).toBeGreaterThan(-1);
    const body = EDITOR_SOURCE.slice(start, start + 1500);
    expect(body).toContain("tookEdgesBack");
    expect(body).toContain('t("status.ungroupedEdgesTakenBack")');
  });
});
