import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("PunchPanel and StencilBridgePanel mutual exclusion (Audit gp21-07)", () => {
  it("closes stencilBridgeTool when PunchPanel starts and watches punchTool in stencilBridgeTool cleanup", () => {
    const startPunch = editorSource.indexOf("const startPunchTool = useCallback(");
    const endPunch = editorSource.indexOf("const applyPunchTool = useCallback(", startPunch);
    expect(startPunch).toBeGreaterThan(-1);
    expect(endPunch).toBeGreaterThan(startPunch);
    expect(editorSource.slice(startPunch, endPunch)).toContain("setStencilBridgeTool(null)");

    const startEffect = editorSource.indexOf("if (!stencilBridgeTool) return;");
    const endEffect = editorSource.indexOf("const readDeleteFaces = useCallback(", startEffect);
    expect(startEffect).toBeGreaterThan(-1);
    expect(endEffect).toBeGreaterThan(startEffect);
    expect(editorSource.slice(startEffect, endEffect)).toContain("punchTool");
  });
});
