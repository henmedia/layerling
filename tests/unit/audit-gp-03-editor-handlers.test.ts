import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

function actionBlock(action: string): string {
  const marker = `if (command.action === "${action}")`;
  const start = editorSource.indexOf(marker);
  if (start < 0) throw new Error(`Missing handler for ${action}`);
  const next = editorSource.indexOf('\n      if (command.action === "', start + marker.length);
  return editorSource.slice(start, next > 0 ? next : start + 4000);
}

describe("audit gp-03: LayerlingEditor MCP handler guards", () => {
  it("recognizes bracketed IPv6 loopback [::1] when starting the local MCP bridge", () => {
    const start = editorSource.indexOf("const localDevelopment =");
    expect(start).toBeGreaterThan(-1);
    const line = editorSource.slice(start, editorSource.indexOf("\n", start));
    // The check lives in isLocalHostname (layerlingMcpLocalRequest.ts), which knows the bracketed form.
    expect(line).toContain("isLocalHostname(window.location.hostname)");
    expect(readFileSync("apps/web/src/lib/layerlingMcpLocalRequest.ts", "utf8")).toContain('"[::1]"');
  });

  it("reads live snapGridRef in mcpSceneSnapshot instead of stale initialSnap", () => {
    const start = editorSource.indexOf("const mcpSceneSnapshot =");
    const end = editorSource.indexOf("}, []);", start);
    const body = editorSource.slice(start, end);
    expect(body).toContain("snap: snapGridRef.current ?? null");
    expect(body).not.toContain("snap: initialSnap");
  });

  it("refuses overhangAngle mutation in history view and reads viewedWorkspace", () => {
    const block = actionBlock("show_overhangs");
    expect(block).toContain("if (historyViewStateRef.current) throw new Error(");
    expect(block).toContain("viewedWorkspace().overhangAngle");
    expect(block).not.toContain("const angle = workspaceSettingsRef.current.overhangAngle");

    const checkPrint = actionBlock("check_print");
    expect(checkPrint).toContain("overhangAngle: viewedWorkspace().overhangAngle");
  });

  it("reads viewedWorkspace and viewedShapes for build_plates list response", () => {
    const block = actionBlock("build_plates");
    expect(block).toContain("const workspaceNow = viewedWorkspace();");
    expect(block).toContain("const shapesNow = viewedShapes();");
    expect(block).toContain("plateOverhangs(shapesNow, workspaceNow, bed)");
    expect(block).toContain("shapesNow.filter((shape) => plateOfShape(workspaceNow, shape) === index)");
  });

  it("guards simplify_mesh against target or project changes during async worker simplification", () => {
    const block = actionBlock("simplify_mesh");
    expect(block).toContain("const sourceProjectId = projectInfoRef.current.projectId;");
    expect(block).toContain("if (projectInfoRef.current.projectId !== sourceProjectId || findShape(target.id) !== target)");
  });
});
