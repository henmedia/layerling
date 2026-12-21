import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const inspectorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");

function body(source: string, from: string, to: string) {
  const start = source.indexOf(from);
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf(to, start);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("the AI tool switching a thread's head takes the new head's standard sizes, as the panel does", () => {
  const mcp = body(editorSource, "function applyMcpThreadSettings(", "function mcpString(");

  it("compares with the head before the change, not with the shape that already holds the new one", () => {
    expect(mcp).toContain("const headChanged = before !== null && merged.head !== before.head;");
    expect(mcp).toContain("const driveChanged = before !== null && merged.drive !== before.drive;");
  });

  it("resets wing width, nut size, head diameter, drive and its sizes on another head unless they come with it", () => {
    expect(mcp).toContain("threadWingWidth: mcpOptionalNumber(params.threadWingWidth) ?? (headChanged ? undefined : shape.threadWingWidth)");
    expect(mcp).toContain("threadNutSize: mcpOptionalNumber(params.threadNutSize) ?? (headChanged ? undefined : shape.threadNutSize)");
    expect(mcp).toContain("threadHeadDiameter: mcpOptionalNumber(params.threadHeadDiameter) ?? (headChanged ? undefined : shape.threadHeadDiameter)");
    expect(mcp).toContain("threadDrive: params.threadDrive !== undefined || !headChanged ? shape.threadDrive : undefined");
    expect(mcp).toContain("threadDriveSize: mcpOptionalNumber(params.threadDriveSize) ?? (headChanged || driveChanged ? undefined : shape.threadDriveSize)");
    expect(mcp).toContain("threadDriveDepth: mcpOptionalNumber(params.threadDriveDepth) ?? (headChanged ? undefined : shape.threadDriveDepth)");
    // The knob's lobes and notch stay, in the panel as here.
    expect(mcp).toContain("threadKnobLobes: mcpOptionalNumber(params.threadKnobLobes) ?? shape.threadKnobLobes");
  });

  it("mirrors the panel's own rule", () => {
    const panel = body(inspectorSource, "const headChanged = next.head !== settings.head;", "Object.assign(next, threadDriveSettings(");
    expect(panel).toContain("threadWingWidth: patch.wingWidth ?? (headChanged ? undefined : shape.threadWingWidth)");
    expect(panel).toContain("threadNutSize: patch.nutSize ?? (headChanged ? undefined : shape.threadNutSize)");
    expect(panel).toContain("threadDriveSize: patch.driveSize ?? (headChanged || driveChanged ? undefined : shape.threadDriveSize)");
  });

  it("writes the reset values back onto the thread, explicit undefined included", () => {
    const update = body(editorSource, "const threaded = applyMcpThreadSettings({ ...target, ...patch }, shapeParams, before);", "height: threaded.height,");
    expect(update).toContain("threadWingWidth: threaded.threadWingWidth,");
    expect(update).toContain("threadNutSize: threaded.threadNutSize,");
    expect(update).toContain("threadDrive: threaded.threadDrive,");
  });
});
