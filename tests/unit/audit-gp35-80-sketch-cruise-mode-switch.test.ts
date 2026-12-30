import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp35-80: switching from Sketch to 3D clears pending sketch primitive placement", () => {
  it("clears sketchCruisePrimitive and its notice in onToolbarModeChange when switching to geometry", () => {
    const src = editorSource();
    const start = src.indexOf("onToolbarModeChange: (mode: ToolbarMode) => {");
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf("onToggleOutliner:", start);
    expect(end).toBeGreaterThan(start);
    const block = src.slice(start, end);

    expect(block).toContain("if (sketchCruisePrimitiveRef.current) setNotice(\"\");");
    expect(block).toContain("setSketchCruisePrimitive(null);");
  });
});
