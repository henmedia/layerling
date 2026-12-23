// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { editorEditKeysHeld } from "@/lib/editorKeyTargets";

const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

afterEach(() => {
  document.documentElement.removeAttribute("data-view-mode");
});

describe("presentation mode guards in LayerlingEditor (Audit gp31-01)", () => {
  it("blocks Shift+F1 interactive help during presentation mode", () => {
    const anchor = editor.indexOf("// Shift+F1 from anywhere in the editor");
    expect(anchor).toBeGreaterThan(0);
    const block = editor.slice(anchor, anchor + 350);
    expect(block).toContain("editorEditKeysHeld()");
    expect(block).not.toContain("editorKeysHeld()");
  });

  it("hides cruise/carry/context-menu and blocks file/shape drops in presentation mode", () => {
    const vpStart = editor.indexOf("<WorkplaneViewport");
    expect(vpStart).toBeGreaterThan(0);
    const vpProps = editor.slice(vpStart, editor.indexOf("onNotice={setNotice}", vpStart));
    expect(vpProps).toContain("cruiseAsset={historyViewState || presentationOn ? null : cruiseAsset}");
    expect(vpProps).toContain("carryIds={historyViewState || presentationOn ? null : carryIds}");
    expect(vpProps).toContain("onDropMyShape={historyViewState || presentationOn ? undefined :");
    expect(vpProps).toContain("onDropFiles={historyViewState || presentationOn ? undefined :");
    expect(vpProps).toContain("onShapeContextMenu={historyViewState || presentationOn ? undefined : openShapeContextMenu}");

    const sketchStart = editor.indexOf("<SketchWorkspace");
    expect(sketchStart).toBeGreaterThan(0);
    const sketchProps = editor.slice(sketchStart, editor.indexOf("strokePreview={sketchStrokePreview}", sketchStart));
    expect(sketchProps).toContain("cruisePrimitive={presentationOn ? null : sketchCruisePrimitive}");

    const menuAnchor = editor.indexOf("<ShapeContextMenu");
    expect(menuAnchor).toBeGreaterThan(0);
    const menuGuard = editor.slice(menuAnchor - 120, menuAnchor);
    expect(menuGuard).toContain("!presentationOn");
  });

  it("turns the view with the arrow keys in the presentation before the editing keys are held (#2996)", () => {
    const start = editor.indexOf("isTurntableKey(event)) {");
    expect(start).toBeGreaterThan(0);
    const block = editor.slice(start, editor.indexOf('event.key === "Escape" && viewModeRef.current', start));
    expect(block).toContain('viewModeRef.current === "presentation" && !sketchActiveRef.current && !isTypingTarget(event.target) && handleViewArrowKey(event, false)');
    expect(block.slice(block.indexOf("handleViewArrowKey"))).toContain("event.preventDefault();");
  });

  it("already blocks handleSketchEditorKey in presentation mode via editorEditKeysHeld()", () => {
    const handlerStart = editor.indexOf("const handleKeyDown = (event: KeyboardEvent) => {");
    expect(handlerStart).toBeGreaterThan(0);
    const sketchCall = editor.indexOf("handleSketchEditorKey(event,", handlerStart);
    expect(sketchCall).toBeGreaterThan(handlerStart);
    const beforeSketch = editor.slice(handlerStart, sketchCall);
    expect(beforeSketch).toContain("if (editorEditKeysHeld()) return;");

    document.documentElement.setAttribute("data-view-mode", "presentation");
    expect(editorEditKeysHeld()).toBe(true);
    document.documentElement.setAttribute("data-view-mode", "preview");
    expect(editorEditKeysHeld()).toBe(false);
  });
});
