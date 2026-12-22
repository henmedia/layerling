import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { viewModeSpace } from "@/lib/viewMode";

/*
 * Discussion #2954: preview and presentation in an open sketch, as in the 3D editor (#2858).
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8").replace(/\r\n/g, "\n");

describe("preview and presentation in the sketch (Discussion #2954)", () => {
  it("come in the 3D view and in an open sketch, and tell the two apart", () => {
    expect(viewModeSpace(true, "geometry", false)).toBe("3d");
    expect(viewModeSpace(true, "sketch", true)).toBe("sketch");
    // Behind the start page, and in the sketch tab before a sketch is open, there is nothing to show.
    expect(viewModeSpace(false, "geometry", false)).toBeNull();
    expect(viewModeSpace(false, "sketch", true)).toBeNull();
    expect(viewModeSpace(true, "sketch", false)).toBeNull();
  });

  it("the preview leaves Esc to the sketch until nothing is left to put down", () => {
    const editor = read("apps/web/src/components/LayerlingEditor.tsx");
    expect(editor).toContain('if (sketchActiveRef.current && viewModeRef.current === "preview") return;');
    expect(editor).toContain('} else if (!sketchSelection && viewModeRef.current === "preview") {');
  });

  it("the presentation takes every press for moving the sheet, before any tool sees it", () => {
    const sketch = read("apps/web/src/components/SketchWorkspace.tsx");
    const capture = sketch.slice(sketch.indexOf("const handlePanPointerDownCapture"));
    const gate = capture.indexOf("if (presentation) {\n      beginPan(event);");
    expect(gate).toBeGreaterThan(0);
    for (const later of ["const notePoint", "if (cruisePrimitive", "beginFreehand(event)"]) expect(gate).toBeLessThan(capture.indexOf(later));
  });

  // Antigravity's review: each of these still reached the sketch, or undid the key, during the presentation.
  it("a drag under way is dropped, the wheel zooms, Alt offers no bend and a taken key is not sent again", () => {
    const sketch = read("apps/web/src/components/SketchWorkspace.tsx");
    const drop = sketch.slice(sketch.indexOf("if (!presentation) return;"), sketch.indexOf("}, [presentation]);"));
    for (const part of ["freehandRef.current = null;", "rightPressRef.current = null;", "setPointerAction(null);"]) expect(drop).toContain(part);
    expect(sketch).toMatch(/const turnWheelNudge = [^\n]*\n\s*if \(presentation\) return false;/);
    expect(sketch).toContain('const canHoverBend = !presentation && tool === "select"');
    const resend = sketch.slice(sketch.indexOf("      handOverNow();\n      // A key the editor"));
    expect(resend.indexOf("if (event.defaultPrevented) return;")).toBeLessThan(resend.indexOf("dispatchEvent(again)"));
  });

  it("the presentation draws the lines and the areas alone", () => {
    const css = read("apps/web/src/app/focusMode.css");
    expect(css).toContain(".sketch-plate > :not(.sketch-profile-fills, .sketch-stroke-preview, .sketch-segments)");
    expect(css).toContain(".sketch-segments path.construction");
  });
});
