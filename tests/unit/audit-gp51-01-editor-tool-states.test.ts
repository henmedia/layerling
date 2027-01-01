import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function blockFrom(marker: string, length: number) {
  const start = editorSource.indexOf(marker);
  expect(start, `marker not found: ${marker}`).toBeGreaterThan(-1);
  return editorSource.slice(start, start + length);
}

describe("GP51-01 waiting edge tool (edgeStart) and presentation preview guards", () => {
  it("clears a waiting edge tool in closeConflictingTools, openSketch, openHistoryView, and toolbar tab switches", () => {
    const closeConflicting = blockFrom("const closeConflictingTools = useCallback((", 700);
    expect(closeConflicting).toContain('if (except !== "edgeModifier") setEdgeStart(null);');

    const openSketch = blockFrom("setSplitSession(null);\n    invalidateCadModifierSession();", 260);
    expect(openSketch).toContain("setEdgeStart(null);");

    const openHistory = blockFrom("if (!invalidateCadModifierSession()) setEdgeModifier(null);", 220);
    expect(openHistory).toContain("setEdgeStart(null);");

    const tabSwitch = blockFrom('if (mode !== "geometry") {', 320);
    expect(tabSwitch).toContain("setEdgeStart(null);");
  });

  it("cancels a waiting edge tool when History View, Sketch, toolbar tab change, or Presentation/Inspect mode becomes active", () => {
    const edgeStartEffect = blockFrom("// The walls are done: the edge tool that waited for them opens", 1100);
    expect(edgeStartEffect).toContain("historyViewIndex !== null");
    expect(edgeStartEffect).toContain("sketchActive");
    expect(edgeStartEffect).toContain('toolbarMode !== "geometry"');
    expect(edgeStartEffect).toContain("viewMode.mode !== null");
  });

  it("treats a waiting edge tool like an open edge panel for check panels and History View button", () => {
    const otherPanels = blockFrom("const otherToolPanelOpen = Boolean(", 420);
    expect(otherPanels).toContain("edgeStart");

    const canHistory = blockFrom("canHistoryView={", 260);
    expect(canHistory).toContain("!edgeStart");
  });

  it("hides jigsaw, lid, and mold 3D previews while Presentation / Exploded view is active", () => {
    const viewportProps = blockFrom("moldPreview={", 320);
    expect(viewportProps).toContain("moldPreview={presentationOn ? null : moldPreview}");
    expect(viewportProps).toContain("jigsawPreview={!presentationOn && jigsawTool ? jigsawPreview?.lines ?? null : null}");
    expect(viewportProps).toContain("lidPreview={presentationOn ? null : lidTool ? lidPreview?.parts ?? null : adapterTool ? adapterPreview?.parts ?? null : null}");
  });
});
