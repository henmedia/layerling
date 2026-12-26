import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp35-88: MCP save_project re-checks vaseBeingDragged after async thumbnail capture", () => {
  it("guards against a vase slider drag that starts during capturedDesignPicture", () => {
    const src = readFileSync(resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = src.indexOf('if (command.action === "save_project")');
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf("const bytes = await exportLylProject(", start);
    expect(end).toBeGreaterThan(start);
    const body = src.slice(start, end);
    const captureAt = body.indexOf("await capturedDesignPicture(");
    expect(captureAt).toBeGreaterThan(-1);
    const afterCapture = body.slice(captureAt);
    expect(afterCapture).toMatch(/projectInteractionActiveRef\.current\s*\|\|\s*vaseBeingDragged\(\)/);
  });
});
