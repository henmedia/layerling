import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp35-16: 3D paste cannot land after entering Sketch or History view", () => {
  it("guards pasteShape, handlePaste, and the Ctrl+V fallback timer against sketchOnScreenRef and historyViewStateRef", () => {
    const src = editorSource();

    const paste = sliceBetween(src, "const pasteShape = useCallback(async (", "pasteShapeRef.current = pasteShape;");
    expect(paste).toContain("sketchOnScreenRef.current");
    expect(paste).toContain("historyViewStateRef.current");

    const listener = sliceBetween(src, "const handlePaste = (event: ClipboardEvent) => {", "document.addEventListener(\"paste\", handlePaste);");
    expect(listener).toContain("sketchOnScreenRef.current");
    expect(listener).toContain("historyViewStateRef.current");

    const ctrlV = sliceBetween(src, 'if (shortcut && !event.altKey && key === "v") {', "const textureKey = surfaceTextureClipboardKey(event);");
    expect(ctrlV).toContain("sketchOnScreenRef.current");
    expect(ctrlV).toContain("historyViewStateRef.current");
  });

  it("cancels pending 3D Ctrl+V paste when beginSketch or openHistoryView starts", () => {
    const src = editorSource();

    const sketchStart = sliceBetween(src, "const beginSketch = useCallback(", "setSketchActive(true);");
    expect(sketchStart).toContain("pasteKeyPendingRef.current = 0;");

    const historyStart = sliceBetween(src, "const openHistoryView = useCallback(", "setHistoryViewIndex(historyIndexRef.current);");
    expect(historyStart).toContain("pasteKeyPendingRef.current = 0;");
  });
});
